/**
 * Admin-protected vehicle CRUD & dashboard stats controllers.
 */

import { FirestoreClient } from '../services/firestore.js';
import { deleteImageFromR2 } from '../services/r2.js';
import { jsonResponse, errorResponse } from '../utils/response.js';
import {
  validateVehiclePayload,
  VALID_RENTAL_STATUSES,
  VALID_SALE_STATUSES,
} from '../utils/validation.js';
import { buildVehicleSlug } from '../utils/slug.js';

export async function getDashboardStats(env, corsHeaders) {
  const db = new FirestoreClient(env);
  const [vehicles, inquiries, branches] = await Promise.all([
    db.listCollection('vehicles'),
    db.listCollection('inquiries'),
    db.listCollection('branches'),
  ]);

  const rentalVehicles = vehicles.filter((v) => v.classification === 'rental' || v.classification === 'both');
  const saleVehicles = vehicles.filter((v) => v.classification === 'sale' || v.classification === 'both');

  const stats = {
    totalVehicles: vehicles.length,
    rentalVehicles: rentalVehicles.length,
    carsForSale: saleVehicles.length,
    availableRentalVehicles: rentalVehicles.filter((v) => v.availability?.rental === 'available').length,
    currentlyRentedVehicles: rentalVehicles.filter((v) => v.availability?.rental === 'rented').length,
    soldVehicles: saleVehicles.filter((v) => v.availability?.sale === 'sold').length,
    totalInquiries: inquiries.length,
    newInquiries: inquiries.filter((i) => i.status === 'new').length,
    totalBranches: branches.length,
  };

  const recentInquiries = inquiries
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 8);

  return jsonResponse({ success: true, stats, recentInquiries }, 200, corsHeaders);
}

export async function listAdminVehicles(env, corsHeaders) {
  const db = new FirestoreClient(env);
  const vehicles = await db.listCollection('vehicles');
  vehicles.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  return jsonResponse({ success: true, count: vehicles.length, vehicles }, 200, corsHeaders);
}

export async function createVehicle(request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }

  const validation = validateVehiclePayload(body, false);
  if (!validation.valid) {
    return errorResponse('Validation failed.', 400, validation.errors, corsHeaders);
  }

  const db = new FirestoreClient(env);
  const slugBase = buildVehicleSlug(validation.data);
  const existing = await db.listCollection('vehicles');
  let slug = slugBase;
  let counter = 2;
  while (existing.some((v) => v.slug === slug)) {
    slug = `${slugBase}-${counter}`;
    counter += 1;
  }

  const created = await db.createDocument('vehicles', {
    ...validation.data,
    slug,
  });

  return jsonResponse({ success: true, vehicle: created }, 201, corsHeaders);
}

export async function updateVehicle(id, request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }

  const db = new FirestoreClient(env);
  const existing = await db.getDocument('vehicles', id);
  if (!existing) {
    return errorResponse('Vehicle not found.', 404, null, corsHeaders);
  }

  const validation = validateVehiclePayload({ ...existing, ...body }, true);
  if (!validation.valid) {
    return errorResponse('Validation failed.', 400, validation.errors, corsHeaders);
  }

  const updatedData = {
    ...validation.data,
    slug: body.slug || existing.slug || buildVehicleSlug(validation.data),
    createdAt: existing.createdAt,
  };

  // Delete removed R2 images safely if key is no longer referenced
  if (Array.isArray(existing.images) && Array.isArray(updatedData.images)) {
    const newKeys = new Set(updatedData.images.map((img) => img.key).filter(Boolean));
    for (const oldImg of existing.images) {
      if (oldImg.key && !newKeys.has(oldImg.key)) {
        try {
          await deleteImageFromR2(env, oldImg.key);
        } catch (err) {
          console.error('Failed to delete old R2 image:', oldImg.key, err);
        }
      }
    }
  }

  const updated = await db.setDocument('vehicles', id, updatedData);
  return jsonResponse({ success: true, vehicle: updated }, 200, corsHeaders);
}

export async function updateVehicleAvailability(id, request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }

  const db = new FirestoreClient(env);
  const existing = await db.getDocument('vehicles', id);
  if (!existing) {
    return errorResponse('Vehicle not found.', 404, null, corsHeaders);
  }

  const availability = { ...(existing.availability || {}) };
  if (body.rental !== undefined) {
    if (!VALID_RENTAL_STATUSES.includes(body.rental)) {
      return errorResponse('Invalid rental availability status.', 400, null, corsHeaders);
    }
    availability.rental = body.rental;
  }
  if (body.sale !== undefined) {
    if (!VALID_SALE_STATUSES.includes(body.sale)) {
      return errorResponse('Invalid sale availability status.', 400, null, corsHeaders);
    }
    availability.sale = body.sale;
  }

  const updated = await db.patchDocument('vehicles', id, { availability });
  return jsonResponse({ success: true, vehicle: updated }, 200, corsHeaders);
}

export async function deleteVehicle(id, env, corsHeaders) {
  const db = new FirestoreClient(env);
  const existing = await db.getDocument('vehicles', id);
  if (!existing) {
    return errorResponse('Vehicle not found.', 404, null, corsHeaders);
  }

  // Safely clean up associated R2 images
  if (Array.isArray(existing.images)) {
    for (const img of existing.images) {
      if (img.key) {
        try {
          await deleteImageFromR2(env, img.key);
        } catch (err) {
          console.error('Failed to delete R2 image on vehicle delete:', img.key, err);
        }
      }
    }
  }

  await db.deleteDocument('vehicles', id);
  return jsonResponse({ success: true, deletedId: id }, 200, corsHeaders);
}
