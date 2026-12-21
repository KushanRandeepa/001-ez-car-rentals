/**
 * Firebase Firestore REST API client for Cloudflare Workers.
 * Uses Service Account OAuth2 JWT signed with Web Crypto RS256 (no Node SDK required).
 */

let cachedAccessToken = null;
let cachedAccessTokenExpiry = 0;

function base64UrlEncode(input) {
  const bytes = input instanceof Uint8Array ? input : new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem) {
  const normalized = String(pem)
    .replace(/\\n/g, '\n')
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\s+/g, '');
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function getAccessToken(env) {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && now < cachedAccessTokenExpiry - 60) {
    return cachedAccessToken;
  }

  const clientEmail = env.FIREBASE_CLIENT_EMAIL;
  const privateKeyPem = env.FIREBASE_PRIVATE_KEY;
  if (!clientEmail || !privateKeyPem) {
    throw new Error('Firebase service account credentials are not configured in Worker secrets.');
  }

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/datastore',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );

  const signingInput = `${header}.${claimSet}`;
  const keyBuffer = pemToArrayBuffer(privateKeyPem);
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    keyBuffer,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    new TextEncoder().encode(signingInput)
  );

  const jwt = `${signingInput}.${base64UrlEncode(new Uint8Array(signature))}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${encodeURIComponent(jwt)}`,
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text();
    throw new Error(`Failed to obtain Google OAuth2 token: ${tokenRes.status} ${errText}`);
  }

  const tokenData = await tokenRes.json();
  cachedAccessToken = tokenData.access_token;
  cachedAccessTokenExpiry = now + (tokenData.expires_in || 3600);
  return cachedAccessToken;
}

function toFirestoreValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    if (Number.isInteger(value)) return { integerValue: String(value) };
    return { doubleValue: value };
  }
  if (typeof value === 'string') return { stringValue: value };
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map(toFirestoreValue) } };
  }
  if (typeof value === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(value) };
}

function fromFirestoreValue(val) {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return val.stringValue;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue.values || []).map(fromFirestoreValue);
  }
  if ('mapValue' in val) {
    const out = {};
    const fields = val.mapValue.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = fromFirestoreValue(v);
    }
    return out;
  }
  return null;
}

function docToObject(doc) {
  if (!doc || !doc.name) return null;
  const parts = doc.name.split('/');
  const id = parts[parts.length - 1];
  const out = { id };
  const fields = doc.fields || {};
  for (const [k, v] of Object.entries(fields)) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

export class FirestoreClient {
  constructor(env) {
    this.env = env;
    this.projectId = env.FIREBASE_PROJECT_ID;
    this.baseUrl = `https://firestore.googleapis.com/v1/projects/${this.projectId}/databases/(default)/documents`;
  }

  async headers() {
    const token = await getAccessToken(this.env);
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  async listCollection(collectionName, pageSize = 200) {
    const hdrs = await this.headers();
    const docs = [];
    let pageToken = '';

    do {
      const url = new URL(`${this.baseUrl}/${collectionName}`);
      url.searchParams.set('pageSize', String(Math.min(pageSize, 300)));
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const res = await fetch(url.toString(), { headers: hdrs });
      if (res.status === 404) return [];
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Firestore list ${collectionName} failed: ${res.status} ${text}`);
      }
      const data = await res.json();
      for (const doc of data.documents || []) {
        docs.push(docToObject(doc));
      }
      pageToken = data.nextPageToken || '';
    } while (pageToken && docs.length < 1000);

    return docs;
  }

  async getDocument(collectionName, docId) {
    const hdrs = await this.headers();
    const res = await fetch(`${this.baseUrl}/${collectionName}/${encodeURIComponent(docId)}`, {
      headers: hdrs,
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firestore get ${collectionName}/${docId} failed: ${res.status} ${text}`);
    }
    return docToObject(await res.json());
  }

  async createDocument(collectionName, data, customId = null) {
    const hdrs = await this.headers();
    const now = new Date().toISOString();
    const payload = {
      ...data,
      createdAt: data.createdAt || now,
      updatedAt: now,
    };
    const fields = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }

    const url = new URL(`${this.baseUrl}/${collectionName}`);
    if (customId) url.searchParams.set('documentId', customId);

    const res = await fetch(url.toString(), {
      method: 'POST',
      headers: hdrs,
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firestore create ${collectionName} failed: ${res.status} ${text}`);
    }
    return docToObject(await res.json());
  }

  async setDocument(collectionName, docId, data) {
    const hdrs = await this.headers();
    const now = new Date().toISOString();
    const payload = { ...data, updatedAt: now };
    const fields = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }

    const res = await fetch(`${this.baseUrl}/${collectionName}/${encodeURIComponent(docId)}`, {
      method: 'PATCH',
      headers: hdrs,
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firestore set ${collectionName}/${docId} failed: ${res.status} ${text}`);
    }
    return docToObject(await res.json());
  }

  async patchDocument(collectionName, docId, partialData) {
    const hdrs = await this.headers();
    const now = new Date().toISOString();
    const payload = { ...partialData, updatedAt: now };
    const fields = {};
    const url = new URL(`${this.baseUrl}/${collectionName}/${encodeURIComponent(docId)}`);

    for (const [k, v] of Object.entries(payload)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
        url.searchParams.append('updateMask.fieldPaths', k);
      }
    }

    const res = await fetch(url.toString(), {
      method: 'PATCH',
      headers: hdrs,
      body: JSON.stringify({ fields }),
    });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firestore patch ${collectionName}/${docId} failed: ${res.status} ${text}`);
    }
    return docToObject(await res.json());
  }

  async deleteDocument(collectionName, docId) {
    const hdrs = await this.headers();
    const res = await fetch(`${this.baseUrl}/${collectionName}/${encodeURIComponent(docId)}`, {
      method: 'DELETE',
      headers: hdrs,
    });
    if (res.status === 404) return false;
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`Firestore delete ${collectionName}/${docId} failed: ${res.status} ${text}`);
    }
    return true;
  }
}
