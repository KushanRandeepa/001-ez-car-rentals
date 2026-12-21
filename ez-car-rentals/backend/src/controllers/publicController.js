/**
 * Public API controllers (no authentication required).
 * Never exposes sensitive admin data, private registration numbers (unless
 * opted in), or internal user records.
 */

import { FirestoreClient } from '../services/firestore.js';
import { jsonResponse, errorResponse, htmlResponse, xmlResponse } from '../utils/response.js';
import { calculateRentalEstimate } from '../utils/pricing.js';
import { validateInquiryPayload } from '../utils/validation.js';
import { buildSitemapXml, renderVehicleSeoHtml } from '../utils/seo.js';

function sanitizePublicVehicle(v) {
  if (!v) return null;
  const out = { ...v };
  if (!v.showRegistrationPublicly) {
    delete out.registrationNumber;
  }
  return out;
}

function matchesSearchAndFilters(v, params) {
  const q = (params.get('q') || '').trim().toLowerCase();
  if (q) {
    const haystack = `${v.brand || ''} ${v.model || ''} ${v.year || ''} ${v.category || ''}`.toLowerCase();
    if (!haystack.includes(q)) return false;
  }

  const brand = (params.get('brand') || '').trim().toLowerCase();
  if (brand && String(v.brand || '').toLowerCase() !== brand) return false;

  const model = (params.get('model') || '').trim().toLowerCase();
  if (model && !String(v.model || '').toLowerCase().includes(model)) return false;

  const category = (params.get('category') || '').trim().toLowerCase();
  if (category && String(v.category || '').toLowerCase() !== category) return false;

  const transmission = (params.get('transmission') || '').trim().toLowerCase();
  if (transmission && String(v.specs?.transmission || '').toLowerCase() !== transmission) return false;

  const fuelType = (params.get('fuelType') || '').trim().toLowerCase();
  if (fuelType && String(v.specs?.fuelType || '').toLowerCase() !== fuelType) return false;

  const minSeats = Number(params.get('passengers') || 0);
  if (minSeats > 0 && Number(v.specs?.passengerCapacity || 0) < minSeats) return false;

  const minYear = Number(params.get('minYear') || 0);
  if (minYear > 0 && Number(v.year || 0) < minYear) return false;

  const maxYear = Number(params.get('maxYear') || 0);
  if (maxYear > 0 && Number(v.year || 0) > maxYear) return false;

  return true;
}

export async function getVehicles(request, env, corsHeaders) {
  const db = new FirestoreClient(env);
  const url = new URL(request.url);
  const params = url.searchParams;
  const all = await db.listCollection('vehicles');

  const filtered = all
    .filter((v) => v.published !== false)
    .filter((v) => matchesSearchAndFilters(v, params))
    .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')))
    .map(sanitizePublicVehicle);

  return jsonResponse({ success: true, count: filtered.length, vehicles: filtered }, 200, corsHeaders);
}

export async function getRentals(request, env, corsHeaders) {
  const db = new FirestoreClient(env);
  const params = new URL(request.url).searchParams;
  const all = await db.listCollection('vehicles');

  const minPrice = Number(params.get('minPrice') || 0);
  const maxPrice = Number(params.get('maxPrice') || 0);
  const availability = (params.get('availability') || '').trim().toLowerCase();
  const featuredOnly = params.get('featured') === 'true';

  const rentals = all
    .filter((v) => v.published !== false)
    .filter((v) => v.classification === 'rental' || v.classification === 'both')
    .filter((v) => !featuredOnly || v.featuredRental)
    .filter((v) => !availability || String(v.availability?.rental || '').toLowerCase() === availability)
    .filter((v) => {
      const rate = Number(v.rental?.dailyRate || 0);
      if (minPrice > 0 && rate < minPrice) return false;
      if (maxPrice > 0 && rate > maxPrice) return false;
      return true;
    })
    .filter((v) => matchesSearchAndFilters(v, params))
    .sort((a, b) => Number(b.featuredRental || false) - Number(a.featuredRental || false))
    .map(sanitizePublicVehicle);

  return jsonResponse({ success: true, count: rentals.length, vehicles: rentals }, 200, corsHeaders);
}

export async function getSales(request, env, corsHeaders) {
  const db = new FirestoreClient(env);
  const params = new URL(request.url).searchParams;
  const all = await db.listCollection('vehicles');

  const minPrice = Number(params.get('minPrice') || 0);
  const maxPrice = Number(params.get('maxPrice') || 0);
  const featuredOnly = params.get('featured') === 'true';

  const sales = all
    .filter((v) => v.published !== false)
    .filter((v) => v.classification === 'sale' || v.classification === 'both')
    // Sold vehicles must no longer appear in the available-for-sale catalogue
    .filter((v) => v.availability?.sale === 'available')
    .filter((v) => !featuredOnly || v.featuredSale)
    .filter((v) => {
      const price = Number(v.sale?.price || 0);
      if (minPrice > 0 && price < minPrice) return false;
      if (maxPrice > 0 && price > maxPrice) return false;
      return true;
    })
    .filter((v) => matchesSearchAndFilters(v, params))
    .sort((a, b) => Number(b.featuredSale || false) - Number(a.featuredSale || false))
    .map(sanitizePublicVehicle);

  return jsonResponse({ success: true, count: sales.length, vehicles: sales }, 200, corsHeaders);
}

export async function getVehicleByIdOrSlug(idOrSlug, env, corsHeaders) {
  const db = new FirestoreClient(env);
  let vehicle = await db.getDocument('vehicles', idOrSlug);

  if (!vehicle) {
    const all = await db.listCollection('vehicles');
    vehicle = all.find((v) => v.slug === idOrSlug);
  }

  if (!vehicle || vehicle.published === false) {
    return errorResponse('Vehicle not found.', 404, null, corsHeaders);
  }

  return jsonResponse({ success: true, vehicle: sanitizePublicVehicle(vehicle) }, 200, corsHeaders);
}

export async function calculatePrice(request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }

  const { vehicleId, pickupDate, returnDate } = body || {};
  if (!vehicleId) {
    return errorResponse('Vehicle ID is required.', 400, null, corsHeaders);
  }

  const db = new FirestoreClient(env);
  let vehicle = await db.getDocument('vehicles', vehicleId);
  if (!vehicle) {
    const all = await db.listCollection('vehicles');
    vehicle = all.find((v) => v.slug === vehicleId);
  }

  if (!vehicle || vehicle.published === false) {
    return errorResponse('Selected vehicle was not found.', 404, null, corsHeaders);
  }
  if (vehicle.classification !== 'rental' && vehicle.classification !== 'both') {
    return errorResponse('Selected vehicle is not available for rent.', 400, null, corsHeaders);
  }
  if (vehicle.availability?.rental !== 'available') {
    return errorResponse(
      `This vehicle is currently marked as "${vehicle.availability?.rental || 'unavailable'}". Please contact us directly.`,
      409,
      null,
      corsHeaders
    );
  }

  const result = calculateRentalEstimate({
    dailyRate: vehicle.rental?.dailyRate,
    pickupDate,
    returnDate,
    additionalCharges: vehicle.rental?.additionalCharges || [],
  });

  if (!result.valid) {
    return errorResponse(result.error, 400, null, corsHeaders);
  }

  return jsonResponse(
    {
      success: true,
      vehicle: {
        id: vehicle.id,
        slug: vehicle.slug,
        name: `${vehicle.brand} ${vehicle.model} ${vehicle.year}`.trim(),
        dailyRate: vehicle.rental?.dailyRate,
      },
      estimate: result,
      disclaimer:
        'This calculation is an estimate only. Final rental charges, deposits, and terms must be confirmed directly with EZ CAR RENTALS.',
    },
    200,
    corsHeaders
  );
}

export async function getBranches(env, corsHeaders) {
  const db = new FirestoreClient(env);
  const branches = await db.listCollection('branches');
  return jsonResponse({ success: true, branches }, 200, corsHeaders);
}

export async function getServices(env, corsHeaders) {
  const db = new FirestoreClient(env);
  const services = await db.listCollection('services');
  return jsonResponse({ success: true, services }, 200, corsHeaders);
}

export async function getTestimonials(env, corsHeaders) {
  const db = new FirestoreClient(env);
  const testimonials = (await db.listCollection('testimonials')).filter((t) => t.published !== false);
  return jsonResponse({ success: true, testimonials }, 200, corsHeaders);
}

export async function getSettings(env, corsHeaders) {
  const db = new FirestoreClient(env);
  const settings = (await db.getDocument('websiteSettings', 'general')) || {};
  return jsonResponse({ success: true, settings }, 200, corsHeaders);
}

export async function submitInquiry(request, env, corsHeaders) {
  let body;
  try {
    body = await request.json();
  } catch {
    return errorResponse('Invalid JSON payload.', 400, null, corsHeaders);
  }

  const validation = validateInquiryPayload(body);
  if (!validation.valid) {
    return errorResponse('Please fix the validation errors.', 400, validation.errors, corsHeaders);
  }

  const db = new FirestoreClient(env);
  const inquiryData = { ...validation.data };

  // Server-side price verification if rental dates and vehicle are provided
  if (inquiryData.inquiryType === 'rental' && inquiryData.vehicleId && inquiryData.pickupDate && inquiryData.returnDate) {
    const vehicle = await db.getDocument('vehicles', inquiryData.vehicleId);
    if (vehicle && (vehicle.classification === 'rental' || vehicle.classification === 'both')) {
      const est = calculateRentalEstimate({
        dailyRate: vehicle.rental?.dailyRate,
        pickupDate: inquiryData.pickupDate,
        returnDate: inquiryData.returnDate,
        additionalCharges: vehicle.rental?.additionalCharges || [],
      });
      if (est.valid) {
        inquiryData.estimatedPrice = est.estimatedTotal;
        inquiryData.rentalDays = est.rentalDays;
        inquiryData.dailyRate = est.dailyRate;
        inquiryData.vehicleName = `${vehicle.brand} ${vehicle.model} ${vehicle.year}`.trim();
      }
    }
  }

  const created = await db.createDocument('inquiries', inquiryData);
  return jsonResponse(
    {
      success: true,
      message: 'Your inquiry has been submitted. Our team will contact you shortly.',
      inquiryId: created.id,
    },
    201,
    corsHeaders
  );
}

export async function getDynamicSitemap(env) {
  const db = new FirestoreClient(env);
  const vehicles = await db.listCollection('vehicles');
  const xml = buildSitemapXml(env.SITE_URL, vehicles);
  return xmlResponse(xml);
}

export async function getVehicleSeoPage(slug, mode, env) {
  const db = new FirestoreClient(env);
  const [vehicles, settings] = await Promise.all([
    db.listCollection('vehicles'),
    db.getDocument('websiteSettings', 'general'),
  ]);
  const vehicle = vehicles.find((v) => v.slug === slug || v.id === slug);
  if (!vehicle || vehicle.published === false) {
    return htmlResponse('<h1>Vehicle not found</h1><p><a href="/">Return to EZ CAR RENTALS</a></p>', 404);
  }
  const html = renderVehicleSeoHtml({ vehicle, mode, settings, siteUrl: env.SITE_URL });
  return htmlResponse(html);
}
