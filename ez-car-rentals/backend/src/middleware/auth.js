/**
 * Admin authentication & role-based authorization middleware.
 * Verifies Firebase ID token AND checks admin role via:
 *   1. Firebase custom claim `admin === true` or `role === 'admin'`
 *   2. Firestore `users/{uid}` document `role === 'admin'`
 *   3. Optional `ADMIN_EMAILS` Worker secret allowlist
 */

import { verifyFirebaseIdToken } from '../services/firebaseAuth.js';
import { FirestoreClient } from '../services/firestore.js';

export async function requireAdmin(request, env) {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return { authorized: false, status: 401, error: 'Missing Authorization Bearer token.' };
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return { authorized: false, status: 401, error: 'Empty bearer token.' };
  }

  let decoded;
  try {
    decoded = await verifyFirebaseIdToken(idToken, env.FIREBASE_PROJECT_ID);
  } catch (err) {
    return { authorized: false, status: 401, error: `Invalid or expired session: ${err.message}` };
  }

  // 1. Check custom claims
  if (decoded.admin === true || decoded.role === 'admin') {
    return { authorized: true, user: decoded };
  }

  // 2. Check optional env email allowlist
  const allowlist = String(env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  if (decoded.email && allowlist.includes(decoded.email.toLowerCase())) {
    return { authorized: true, user: decoded };
  }

  // 3. Check Firestore users/{uid} role
  try {
    const db = new FirestoreClient(env);
    const userDoc = await db.getDocument('users', decoded.uid);
    if (userDoc && (userDoc.role === 'admin' || userDoc.role === 'superadmin')) {
      return { authorized: true, user: { ...decoded, role: userDoc.role } };
    }
  } catch (err) {
    console.error('Role lookup failed:', err);
  }

  return { authorized: false, status: 403, error: 'Forbidden: administrator access required.' };
}
