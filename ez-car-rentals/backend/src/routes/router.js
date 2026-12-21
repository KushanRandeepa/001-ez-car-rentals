/**
 * Central REST API & SEO route dispatcher for EZ CAR RENTALS Worker.
 */

import { getCorsHeaders, handleOptions } from '../middleware/cors.js';
import { requireAdmin } from '../middleware/auth.js';
import { checkRateLimit } from '../middleware/rateLimit.js';
import { errorResponse, jsonResponse } from '../utils/response.js';
import * as pub from '../controllers/publicController.js';
import * as adminVehicles from '../controllers/adminVehiclesController.js';
import * as adminInquiries from '../controllers/adminInquiriesController.js';
import * as adminContent from '../controllers/adminContentController.js';
import * as media from '../controllers/mediaController.js';

export async function routeRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();
  const corsHeaders = getCorsHeaders(request, env);

  if (method === 'OPTIONS') {
    return handleOptions(request, env);
  }

  // Health check
  if (method === 'GET' && (path === '/' || path === '/api/health')) {
    return jsonResponse({ status: 'ok', service: 'ez-car-rentals-api' }, 200, corsHeaders);
  }

  // Dynamic SEO endpoints
  if (method === 'GET' && path === '/sitemap.xml') {
    return pub.getDynamicSitemap(env);
  }
  const rentalSeoMatch = /^\/rent-a-car\/([a-z0-9-]+)$/i.exec(path);
  if (method === 'GET' && rentalSeoMatch) {
    return pub.getVehicleSeoPage(rentalSeoMatch[1], 'rental', env);
  }
  const saleSeoMatch = /^\/cars-for-sale\/([a-z0-9-]+)$/i.exec(path);
  if (method === 'GET' && saleSeoMatch) {
    return pub.getVehicleSeoPage(saleSeoMatch[1], 'sale', env);
  }

  // Optional R2 media proxy route
  if (method === 'GET' && path.startsWith('/api/media/')) {
    const key = path.slice('/api/media/'.length);
    return media.handleMediaServe(key, env);
  }

  // Global rate limit for API routes
  const allowed = await checkRateLimit(request, env, {
    keyPrefix: path === '/api/inquiries' && method === 'POST' ? 'inquiry' : 'api',
    limit: path === '/api/inquiries' && method === 'POST' ? 10 : 120,
    windowSec: 60,
  });
  if (!allowed) {
    return errorResponse('Too many requests. Please try again shortly.', 429, null, corsHeaders);
  }

  // --- Public API Routes ---
  if (method === 'GET' && path === '/api/vehicles') return pub.getVehicles(request, env, corsHeaders);
  if (method === 'GET' && path === '/api/rentals') return pub.getRentals(request, env, corsHeaders);
  if (method === 'GET' && path === '/api/sales') return pub.getSales(request, env, corsHeaders);
  if (method === 'GET' && path === '/api/branches') return pub.getBranches(env, corsHeaders);
  if (method === 'GET' && path === '/api/services') return pub.getServices(env, corsHeaders);
  if (method === 'GET' && path === '/api/testimonials') return pub.getTestimonials(env, corsHeaders);
  if (method === 'GET' && path === '/api/settings') return pub.getSettings(env, corsHeaders);
  if (method === 'POST' && path === '/api/calculate-price') return pub.calculatePrice(request, env, corsHeaders);
  if (method === 'POST' && path === '/api/inquiries') return pub.submitInquiry(request, env, corsHeaders);

  const vehicleDetailMatch = /^\/api\/vehicles\/([^/]+)$/.exec(path);
  if (method === 'GET' && vehicleDetailMatch) {
    return pub.getVehicleByIdOrSlug(decodeURIComponent(vehicleDetailMatch[1]), env, corsHeaders);
  }

  // --- Admin-Protected API Routes ---
  if (path.startsWith('/api/admin/')) {
    const auth = await requireAdmin(request, env);
    if (!auth.authorized) {
      return errorResponse(auth.error, auth.status, null, corsHeaders);
    }

    if (method === 'GET' && path === '/api/admin/me') {
      return jsonResponse({ success: true, user: auth.user }, 200, corsHeaders);
    }
    if (method === 'GET' && path === '/api/admin/stats') {
      return adminVehicles.getDashboardStats(env, corsHeaders);
    }

    // Vehicles CRUD
    if (method === 'GET' && path === '/api/admin/vehicles') {
      return adminVehicles.listAdminVehicles(env, corsHeaders);
    }
    if (method === 'POST' && path === '/api/admin/vehicles') {
      return adminVehicles.createVehicle(request, env, corsHeaders);
    }
    const adminVehicleAvail = /^\/api\/admin\/vehicles\/([^/]+)\/availability$/.exec(path);
    if (method === 'PATCH' && adminVehicleAvail) {
      return adminVehicles.updateVehicleAvailability(decodeURIComponent(adminVehicleAvail[1]), request, env, corsHeaders);
    }
    const adminVehicleId = /^\/api\/admin\/vehicles\/([^/]+)$/.exec(path);
    if (adminVehicleId) {
      const id = decodeURIComponent(adminVehicleId[1]);
      if (method === 'PUT' || method === 'PATCH') return adminVehicles.updateVehicle(id, request, env, corsHeaders);
      if (method === 'DELETE') return adminVehicles.deleteVehicle(id, env, corsHeaders);
    }

    // Media / R2
    if (method === 'POST' && path === '/api/admin/media/upload') {
      return media.handleImageUpload(request, env, corsHeaders);
    }
    if (method === 'DELETE' && path === '/api/admin/media') {
      return media.handleImageDelete(request, env, corsHeaders);
    }

    // Inquiries
    if (method === 'GET' && path === '/api/admin/inquiries') {
      return adminInquiries.listInquiries(env, corsHeaders);
    }
    const adminInquiryId = /^\/api\/admin\/inquiries\/([^/]+)$/.exec(path);
    if (adminInquiryId) {
      const id = decodeURIComponent(adminInquiryId[1]);
      if (method === 'PATCH' || method === 'PUT') return adminInquiries.updateInquiry(id, request, env, corsHeaders);
      if (method === 'DELETE') return adminInquiries.deleteInquiry(id, env, corsHeaders);
    }

    // Branches
    if (method === 'POST' && path === '/api/admin/branches') {
      return adminContent.createBranch(request, env, corsHeaders);
    }
    const adminBranchId = /^\/api\/admin\/branches\/([^/]+)$/.exec(path);
    if (adminBranchId) {
      const id = decodeURIComponent(adminBranchId[1]);
      if (method === 'PUT' || method === 'PATCH') return adminContent.updateBranch(id, request, env, corsHeaders);
      if (method === 'DELETE') return adminContent.deleteBranch(id, env, corsHeaders);
    }

    // Settings, Services & Testimonials
    if ((method === 'PUT' || method === 'PATCH') && path === '/api/admin/settings') {
      return adminContent.updateSettings(request, env, corsHeaders);
    }
    const adminServiceId = /^\/api\/admin\/services\/([^/]+)$/.exec(path);
    if ((method === 'PUT' || method === 'PATCH') && adminServiceId) {
      return adminContent.upsertService(decodeURIComponent(adminServiceId[1]), request, env, corsHeaders);
    }
    if (method === 'POST' && path === '/api/admin/testimonials') {
      return adminContent.createTestimonial(request, env, corsHeaders);
    }
    const adminTestimonialId = /^\/api\/admin\/testimonials\/([^/]+)$/.exec(path);
    if (method === 'DELETE' && adminTestimonialId) {
      return adminContent.deleteTestimonial(decodeURIComponent(adminTestimonialId[1]), env, corsHeaders);
    }
  }

  return errorResponse(`Route not found: ${method} ${path}`, 404, null, corsHeaders);
}
