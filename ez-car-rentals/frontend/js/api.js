/**
 * Backend REST API client for EZ CAR RENTALS.
 * Falls back cleanly to window.EZ_DEMO_DATA when API_BASE_URL is empty
 * so the site can be previewed immediately before connecting Cloudflare Workers.
 */
window.EZApi = (function () {
  function baseUrl() {
    return String(window.EZ_CONFIG?.API_BASE_URL || '').replace(/\/+$/, '');
  }

  function isDemoMode() {
    return !baseUrl();
  }

  async function request(path, options = {}) {
    const token = options.token || sessionStorage.getItem('ez_admin_id_token') || '';
    const headers = { ...(options.headers || {}) };
    if (options.body && !(options.body instanceof FormData) && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.auth && token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch(`${baseUrl()}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body
        ? options.body instanceof FormData
          ? options.body
          : JSON.stringify(options.body)
        : undefined,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.details = data.details;
      throw err;
    }
    return data;
  }

  function filterVehiclesLocally(list, params = {}) {
    return list.filter((v) => {
      if (params.q) {
        const hay = `${v.brand} ${v.model} ${v.year} ${v.category}`.toLowerCase();
        if (!hay.includes(params.q.toLowerCase())) return false;
      }
      if (params.brand && v.brand.toLowerCase() !== params.brand.toLowerCase()) return false;
      if (params.model && !v.model.toLowerCase().includes(params.model.toLowerCase())) return false;
      if (params.category && (v.category || '').toLowerCase() !== params.category.toLowerCase()) return false;
      if (params.transmission && (v.specs?.transmission || '').toLowerCase() !== params.transmission.toLowerCase()) return false;
      if (params.fuelType && (v.specs?.fuelType || '').toLowerCase() !== params.fuelType.toLowerCase()) return false;
      if (params.passengers && Number(v.specs?.passengerCapacity || 0) < Number(params.passengers)) return false;
      if (params.minYear && Number(v.year) < Number(params.minYear)) return false;
      if (params.maxYear && Number(v.year) > Number(params.maxYear)) return false;
      if (params.availability && (v.availability?.rental || '').toLowerCase() !== params.availability.toLowerCase()) return false;
      if (params.minPrice || params.maxPrice) {
        const price = params._mode === 'sale' ? Number(v.sale?.price || 0) : Number(v.rental?.dailyRate || 0);
        if (params.minPrice && price < Number(params.minPrice)) return false;
        if (params.maxPrice && price > Number(params.maxPrice)) return false;
      }
      return true;
    });
  }

  let cachedSettings = null;

  return {
    isDemoMode,
    request,

    async getSettings() {
      if (cachedSettings) return cachedSettings;
      if (isDemoMode()) {
        cachedSettings = window.EZ_DEMO_DATA.settings;
        return cachedSettings;
      }
      const data = await request('/api/settings');
      cachedSettings = Object.keys(data.settings || {}).length
        ? data.settings
        : window.EZ_DEMO_DATA.settings;
      return cachedSettings;
    },

    async getRentals(params = {}) {
      if (isDemoMode()) {
        let list = window.EZ_DEMO_DATA.vehicles.filter(
          (v) => v.published !== false && (v.classification === 'rental' || v.classification === 'both')
        );
        if (params.featured) list = list.filter((v) => v.featuredRental);
        list = filterVehiclesLocally(list, { ...params, _mode: 'rental' });
        return { vehicles: list };
      }
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null));
      return request(`/api/rentals${qs.toString() ? '?' + qs.toString() : ''}`);
    },

    async getSales(params = {}) {
      if (isDemoMode()) {
        let list = window.EZ_DEMO_DATA.vehicles.filter(
          (v) =>
            v.published !== false &&
            (v.classification === 'sale' || v.classification === 'both') &&
            v.availability?.sale === 'available'
        );
        if (params.featured) list = list.filter((v) => v.featuredSale);
        list = filterVehiclesLocally(list, { ...params, _mode: 'sale' });
        return { vehicles: list };
      }
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null));
      return request(`/api/sales${qs.toString() ? '?' + qs.toString() : ''}`);
    },

    async getVehicle(idOrSlug) {
      if (isDemoMode()) {
        const found = window.EZ_DEMO_DATA.vehicles.find((v) => v.slug === idOrSlug || v.id === idOrSlug);
        if (!found) throw new Error('Vehicle not found.');
        return { vehicle: found };
      }
      return request(`/api/vehicles/${encodeURIComponent(idOrSlug)}`);
    },

    async calculatePrice({ vehicleId, pickupDate, returnDate }) {
      if (isDemoMode()) {
        const v = window.EZ_DEMO_DATA.vehicles.find((item) => item.id === vehicleId || item.slug === vehicleId);
        if (!v) throw new Error('Vehicle not found.');
        const res = window.EZCalculator.compute(v.rental?.dailyRate, pickupDate, returnDate, v.rental?.additionalCharges);
        if (!res.valid) throw new Error(res.error);
        return { estimate: res, vehicle: v };
      }
      return request('/api/calculate-price', {
        method: 'POST',
        body: { vehicleId, pickupDate, returnDate },
      });
    },

    async getBranches() {
      if (isDemoMode()) return { branches: window.EZ_DEMO_DATA.branches };
      return request('/api/branches');
    },

    async getServices() {
      if (isDemoMode()) return { services: window.EZ_DEMO_DATA.services };
      return request('/api/services');
    },

    async getTestimonials() {
      if (isDemoMode()) return { testimonials: window.EZ_DEMO_DATA.testimonials };
      return request('/api/testimonials');
    },

    async submitInquiry(payload) {
      if (isDemoMode()) {
        return {
          success: true,
          message: 'Preview mode: Inquiry validated locally. Connect Cloudflare Workers API to save to Firestore.',
        };
      }
      return request('/api/inquiries', { method: 'POST', body: payload });
    },
  };
})();
