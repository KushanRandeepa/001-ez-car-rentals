/**
 * Admin-protected inquiry management controllers.
 */

import { FirestoreClient } from '../services/firestore.js';
import { jsonResponse, errorResponse } from '../utils/response.js';
import { VALID_INQUIRY_STATUSES, sanitizeString } from '../utils/validation.js';

export async function listInquiries(env, corsHeaders) {
  const db = new FirestoreClient(env);
  const inquiries = await db.listCollection('inquiries');
  inquiries.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return jsonResponse({ success: true, count: inquiries.length, inquiries }, 200, corsHeaders);
}

export async function updateInquiry(id, request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }

  const db = new FirestoreClient(env);
  const existing = await db.getDocument('inquiries', id);
  if (!existing) {
    return errorResponse('Inquiry not found.', 404, null, corsHeaders);
  }

  const patch = {};
  if (body.status !== undefined) {
    const status = String(body.status).toLowerCase();
    if (!VALID_INQUIRY_STATUSES.includes(status)) {
      return errorResponse('Invalid inquiry status.', 400, null, corsHeaders);
    }
    patch.status = status;
  }
  if (body.adminNotes !== undefined) {
    patch.adminNotes = sanitizeString(body.adminNotes, 1500);
  }

  const updated = await db.patchDocument('inquiries', id, patch);
  return jsonResponse({ success: true, inquiry: updated }, 200, corsHeaders);
}

export async function deleteInquiry(id, env, corsHeaders) {
  const db = new FirestoreClient(env);
  const deleted = await db.deleteDocument('inquiries', id);
  if (!deleted) {
    return errorResponse('Inquiry not found.', 404, null, corsHeaders);
  }
  return jsonResponse({ success: true, deletedId: id }, 200, corsHeaders);
}
