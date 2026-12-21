/**
 * Admin-protected controllers for branches, services, testimonials, and website settings.
 */

import { FirestoreClient } from '../services/firestore.js';
import { jsonResponse, errorResponse } from '../utils/response.js';
import { sanitizeString } from '../utils/validation.js';

export async function createBranch(request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }
  const name = sanitizeString(body.name, 120);
  const address = sanitizeString(body.address, 300);
  if (!name || !address) {
    return errorResponse('Branch name and address are required.', 400, null, corsHeaders);
  }

  const db = new FirestoreClient(env);
  const created = await db.createDocument('branches', {
    name,
    address,
    phone: sanitizeString(body.phone, 40),
    email: sanitizeString(body.email, 160),
    hours: sanitizeString(body.hours, 120),
    mapsUrl: sanitizeString(body.mapsUrl, 600),
    embedUrl: sanitizeString(body.embedUrl, 1000),
  });

  return jsonResponse({ success: true, branch: created }, 201, corsHeaders);
}

export async function updateBranch(id, request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }

  const db = new FirestoreClient(env);
  const existing = await db.getDocument('branches', id);
  if (!existing) return errorResponse('Branch not found.', 404, null, corsHeaders);

  const updated = await db.patchDocument('branches', id, {
    name: sanitizeString(body.name ?? existing.name, 120),
    address: sanitizeString(body.address ?? existing.address, 300),
    phone: sanitizeString(body.phone ?? existing.phone, 40),
    email: sanitizeString(body.email ?? existing.email, 160),
    hours: sanitizeString(body.hours ?? existing.hours, 120),
    mapsUrl: sanitizeString(body.mapsUrl ?? existing.mapsUrl, 600),
    embedUrl: sanitizeString(body.embedUrl ?? existing.embedUrl, 1000),
  });

  return jsonResponse({ success: true, branch: updated }, 200, corsHeaders);
}

export async function deleteBranch(id, env, corsHeaders) {
  const db = new FirestoreClient(env);
  const deleted = await db.deleteDocument('branches', id);
  if (!deleted) return errorResponse('Branch not found.', 404, null, corsHeaders);
  return jsonResponse({ success: true, deletedId: id }, 200, corsHeaders);
}

export async function updateSettings(request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }

  const db = new FirestoreClient(env);
  const existing = (await db.getDocument('websiteSettings', 'general')) || {};

  const updated = await db.setDocument('websiteSettings', 'general', {
    ...existing,
    businessName: sanitizeString(body.businessName ?? existing.businessName ?? 'EZ CAR RENTALS', 120),
    tagline: sanitizeString(body.tagline ?? existing.tagline, 240),
    phone: sanitizeString(body.phone ?? existing.phone, 40),
    secondaryPhone: sanitizeString(body.secondaryPhone ?? existing.secondaryPhone, 40),
    whatsapp: sanitizeString(body.whatsapp ?? existing.whatsapp, 40),
    email: sanitizeString(body.email ?? existing.email, 160),
    address: sanitizeString(body.address ?? existing.address, 300),
    logoUrl: sanitizeString(body.logoUrl ?? existing.logoUrl, 600),
    bannerUrl: sanitizeString(body.bannerUrl ?? existing.bannerUrl, 600),
    heroHeading: sanitizeString(body.heroHeading ?? existing.heroHeading, 160),
    heroSubheading: sanitizeString(body.heroSubheading ?? existing.heroSubheading, 300),
    aboutIntro: sanitizeString(body.aboutIntro ?? existing.aboutIntro, 3000),
    aboutMission: sanitizeString(body.aboutMission ?? existing.aboutMission, 1500),
    aboutVision: sanitizeString(body.aboutVision ?? existing.aboutVision, 1500),
    rentalServiceDescription: sanitizeString(body.rentalServiceDescription ?? existing.rentalServiceDescription, 2000),
    salesServiceDescription: sanitizeString(body.salesServiceDescription ?? existing.salesServiceDescription, 2000),
    defaultRentalTerms: sanitizeString(body.defaultRentalTerms ?? existing.defaultRentalTerms, 3000),
    social: {
      facebook: sanitizeString(body.social?.facebook ?? existing.social?.facebook, 400),
      instagram: sanitizeString(body.social?.instagram ?? existing.social?.instagram, 400),
      youtube: sanitizeString(body.social?.youtube ?? existing.social?.youtube, 400),
      tiktok: sanitizeString(body.social?.tiktok ?? existing.social?.tiktok, 400),
    },
  });

  return jsonResponse({ success: true, settings: updated }, 200, corsHeaders);
}

export async function createTestimonial(request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }
  const customerName = sanitizeString(body.customerName, 100);
  const quote = sanitizeString(body.quote, 800);
  if (!customerName || !quote) {
    return errorResponse('Customer name and quote are required.', 400, null, corsHeaders);
  }
  const db = new FirestoreClient(env);
  const created = await db.createDocument('testimonials', {
    customerName,
    service: sanitizeString(body.service || 'Car Rental', 60),
    quote,
    published: body.published !== false,
  });
  return jsonResponse({ success: true, testimonial: created }, 201, corsHeaders);
}

export async function deleteTestimonial(id, env, corsHeaders) {
  const db = new FirestoreClient(env);
  const deleted = await db.deleteDocument('testimonials', id);
  if (!deleted) return errorResponse('Testimonial not found.', 404, null, corsHeaders);
  return jsonResponse({ success: true, deletedId: id }, 200, corsHeaders);
}

export async function upsertService(id, request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }
  const title = sanitizeString(body.title, 120);
  const description = sanitizeString(body.description, 2000);
  if (!title || !description) {
    return errorResponse('Service title and description are required.', 400, null, corsHeaders);
  }
  const db = new FirestoreClient(env);
  const updated = await db.setDocument('services', id, {
    title,
    description,
    steps: Array.isArray(body.steps) ? body.steps.map((s) => sanitizeString(s, 180)).filter(Boolean).slice(0, 8) : [],
    icon: sanitizeString(body.icon, 40),
  });
  return jsonResponse({ success: true, service: updated }, 200, corsHeaders);
}
