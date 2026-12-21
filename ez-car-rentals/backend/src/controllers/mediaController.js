/**
 * Cloudflare R2 media upload, delete, and optional proxy serving controllers.
 */

import { uploadImageToR2, deleteImageFromR2, serveImageFromR2 } from '../services/r2.js';
import { jsonResponse, errorResponse } from '../utils/response.js';

export async function handleImageUpload(request, env, corsHeaders) {
  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.includes('multipart/form-data')) {
    return errorResponse('Upload request must be multipart/form-data.', 400, null, corsHeaders);
  }

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse('Failed to parse uploaded form data.', 400, null, corsHeaders);
  }

  const file = formData.get('file');
  const folder = String(formData.get('folder') || 'vehicles');

  if (!file || typeof file === 'string') {
    return errorResponse('Image file field "file" is required.', 400, null, corsHeaders);
  }

  try {
    const result = await uploadImageToR2(env, file, folder);
    return jsonResponse({ success: true, image: result }, 201, corsHeaders);
  } catch (err) {
    return errorResponse(err.message || 'Image upload failed.', 400, null, corsHeaders);
  }
}

export async function handleImageDelete(request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }

  const key = body?.key;
  if (!key || typeof key !== 'string') {
    return errorResponse('Image key is required.', 400, null, corsHeaders);
  }

  try {
    await deleteImageFromR2(env, key);
    return jsonResponse({ success: true, deletedKey: key }, 200, corsHeaders);
  } catch (err) {
    return errorResponse(err.message || 'Failed to delete image.', 500, null, corsHeaders);
  }
}

export async function handleMediaServe(key, env) {
  const res = await serveImageFromR2(env, key);
  if (!res) return new Response('Not found', { status: 404 });
  return res;
}
