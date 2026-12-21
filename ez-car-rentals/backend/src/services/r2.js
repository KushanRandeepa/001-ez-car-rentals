/**
 * Cloudflare R2 media storage helper.
 * Handles validated image uploads, public URL construction, and safe deletion.
 */

const ALLOWED_IMAGE_TYPES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/avif', 'avif'],
]);

export function getPublicMediaUrl(env, key) {
  const base = String(env.R2_PUBLIC_BASE_URL || '').replace(/\/+$/, '');
  const cleanKey = String(key || '').replace(/^\/+/, '');
  return base ? `${base}/${cleanKey}` : `/api/media/${cleanKey}`;
}

export async function uploadImageToR2(env, file, folder = 'vehicles') {
  if (!env.VEHICLE_IMAGES) {
    throw new Error('R2 bucket binding VEHICLE_IMAGES is not configured.');
  }
  if (!file || typeof file.arrayBuffer !== 'function') {
    throw new Error('Invalid file upload.');
  }

  const ext = ALLOWED_IMAGE_TYPES.get(file.type);
  if (!ext) {
    throw new Error('Unsupported image format. Please upload JPEG, PNG, WebP, or AVIF.');
  }

  const maxBytes = Number(env.MAX_UPLOAD_SIZE_BYTES || 5 * 1024 * 1024);
  if (file.size > maxBytes) {
    throw new Error(`Image exceeds maximum allowed size (${Math.round(maxBytes / (1024 * 1024))} MB).`);
  }

  const safeFolder = String(folder || 'vehicles').replace(/[^a-z0-9/_-]/gi, '').slice(0, 60) || 'vehicles';
  const uniqueId = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
  const key = `${safeFolder}/${uniqueId}.${ext}`;

  const buffer = await file.arrayBuffer();
  await env.VEHICLE_IMAGES.put(key, buffer, {
    httpMetadata: {
      contentType: file.type,
      cacheControl: 'public, max-age=31536000, immutable',
    },
    customMetadata: {
      originalName: String(file.name || '').slice(0, 120),
      uploadedAt: new Date().toISOString(),
    },
  });

  return {
    key,
    url: getPublicMediaUrl(env, key),
    contentType: file.type,
    size: file.size,
  };
}

export async function deleteImageFromR2(env, key) {
  if (!env.VEHICLE_IMAGES || !key) return false;
  const cleanKey = String(key).replace(/^\/+/, '');
  await env.VEHICLE_IMAGES.delete(cleanKey);
  return true;
}

export async function serveImageFromR2(env, key) {
  if (!env.VEHICLE_IMAGES || !key) return null;
  const obj = await env.VEHICLE_IMAGES.get(key);
  if (!obj) return null;
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  return new Response(obj.body, { headers });
}
