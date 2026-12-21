/**
 * Shared Admin Dashboard shell, sidebar navigation, auth guard, and helpers.
 * Includes full localStorage preview handlers when running without a live API.
 */
window.EZAdmin = (function () {
  const DEMO_KEY = 'ez_demo_store_v1';

  function loadDemoStore() {
    try {
      const raw = localStorage.getItem(DEMO_KEY);
      if (raw) return JSON.parse(raw);
    } catch { /* ignore */ }
    const seed = window.EZ_DEMO_DATA || {
      settings: { businessName: 'EZ CAR RENTALS', phone: '077 4134143', social: { facebook: 'https://www.facebook.com/' } },
      vehicles: [],
      branches: [],
      testimonials: [],
    };
    const store = {
      settings: JSON.parse(JSON.stringify(seed.settings || {})),
      vehicles: JSON.parse(JSON.stringify(seed.vehicles || [])),
      branches: JSON.parse(JSON.stringify(seed.branches || [])),
      testimonials: JSON.parse(JSON.stringify(seed.testimonials || [])),
      inquiries: [],
    };
    localStorage.setItem(DEMO_KEY, JSON.stringify(store));
    return store;
  }

  function saveDemoStore(store) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(store));
  }

  function requireSession() {
    const token = sessionStorage.getItem('ez_admin_id_token');
    if (!token) {
      window.location.href = './index.html';
      return false;
    }
    return true;
  }

  function logout() {
    sessionStorage.removeItem('ez_admin_id_token');
    sessionStorage.removeItem('ez_admin_demo_mode');
    sessionStorage.removeItem('ez_admin_email');
    window.location.href = './index.html';
  }

  function showNotice(elId, message, type = 'info') {
    const el = document.getElementById(elId);
    if (!el) return;
    el.className = `notice notice-${type}`;
    el.textContent = message;
    el.hidden = false;
  }

  function mountShell(activePage) {
    if (!requireSession()) return false;
    const sidebar = document.getElementById('admin-sidebar');
    const email = sessionStorage.getItem('ez_admin_email') || 'Admin';

    const items = [
      { id: 'dashboard', href: './dashboard.html', label: 'Dashboard' },
      { id: 'vehicles', href: './vehicles.html', label: 'Vehicles' },
      { id: 'vehicle-form', href: './vehicle-form.html', label: '+ Add Vehicle' },
      { id: 'inquiries', href: './inquiries.html', label: 'Inquiries' },
      { id: 'branches', href: './branches.html', label: 'Branches' },
      { id: 'content', href: './content.html', label: 'Content & Testimonials' },
      { id: 'settings', href: './settings.html', label: 'Business Settings' },
    ];

    if (sidebar) {
      sidebar.innerHTML = `
        <div class="sidebar-brand">
          <span class="sidebar-brand-dot"></span>
          <strong>EZ CAR ADMIN</strong>
        </div>
        <ul class="sidebar-nav">
          ${items
            .map(
              (item) =>
                `<li><a href="${item.href}" class="${activePage === item.id ? 'active' : ''}">${item.label}</a></li>`
            )
            .join('')}
          <li style="margin-top:0.85rem;"><a href="../index.html" target="_blank" rel="noopener">View Live Site &nearr;</a></li>
        </ul>
        <div class="sidebar-footer">
          <div class="sidebar-user">${window.EZUtils.escapeHtml(email)}</div>
          <button type="button" id="admin-logout-btn" class="btn btn-outline btn-sm" style="width:100%;">Logout</button>
        </div>
      `;
      document.getElementById('admin-logout-btn')?.addEventListener('click', logout);
    }
    return true;
  }

  async function handleDemoRequest(path, options = {}) {
    const method = (options.method || 'GET').toUpperCase();
    const store = loadDemoStore();

    if (path === '/api/admin/stats') {
      const rentals = store.vehicles.filter((v) => v.classification === 'rental' || v.classification === 'both');
      const sales = store.vehicles.filter((v) => v.classification === 'sale' || v.classification === 'both');
      return {
        stats: {
          totalVehicles: store.vehicles.length,
          rentalVehicles: rentals.length,
          carsForSale: sales.length,
          availableRentalVehicles: rentals.filter((v) => v.availability?.rental === 'available').length,
          currentlyRentedVehicles: rentals.filter((v) => v.availability?.rental === 'rented').length,
          soldVehicles: sales.filter((v) => v.availability?.sale === 'sold').length,
          totalInquiries: store.inquiries.length,
          newInquiries: store.inquiries.filter((i) => i.status === 'new').length,
        },
        recentInquiries: store.inquiries.slice(0, 8),
      };
    }

    if (path === '/api/admin/vehicles' && method === 'GET') {
      return { vehicles: store.vehicles };
    }
    if (path === '/api/admin/vehicles' && method === 'POST') {
      const id = `veh-${Date.now()}`;
      const vehicle = { ...options.body, id, slug: id, createdAt: new Date().toISOString() };
      store.vehicles.unshift(vehicle);
      saveDemoStore(store);
      return { success: true, vehicle };
    }
    const availMatch = /^\/api\/admin\/vehicles\/([^/]+)\/availability$/.exec(path);
    if (availMatch && method === 'PATCH') {
      const v = store.vehicles.find((x) => x.id === decodeURIComponent(availMatch[1]));
      if (v) {
        v.availability = { ...(v.availability || {}), ...options.body };
        saveDemoStore(store);
      }
      return { success: true, vehicle: v };
    }
    const vehMatch = /^\/api\/admin\/vehicles\/([^/]+)$/.exec(path);
    if (vehMatch) {
      const id = decodeURIComponent(vehMatch[1]);
      if (method === 'DELETE') {
        store.vehicles = store.vehicles.filter((x) => x.id !== id);
        saveDemoStore(store);
        return { success: true };
      }
      const idx = store.vehicles.findIndex((x) => x.id === id);
      if (idx >= 0) {
        store.vehicles[idx] = { ...store.vehicles[idx], ...options.body, id };
        saveDemoStore(store);
      }
      return { success: true, vehicle: store.vehicles[idx] };
    }

    if (path.startsWith('/api/vehicles/')) {
      const id = decodeURIComponent(path.slice('/api/vehicles/'.length));
      const v = store.vehicles.find((x) => x.id === id || x.slug === id);
      return { vehicle: v };
    }

    if (path === '/api/admin/inquiries' && method === 'GET') {
      return { inquiries: store.inquiries };
    }
    if (path === '/api/admin/settings' && method === 'PUT') {
      store.settings = { ...store.settings, ...options.body };
      saveDemoStore(store);
      return { success: true, settings: store.settings };
    }
    if (path === '/api/admin/branches' && method === 'POST') {
      const br = { ...options.body, id: `br-${Date.now()}` };
      store.branches.push(br);
      saveDemoStore(store);
      return { success: true, branch: br };
    }
    const brMatch = /^\/api\/admin\/branches\/([^/]+)$/.exec(path);
    if (brMatch && method === 'DELETE') {
      store.branches = store.branches.filter((b) => b.id !== decodeURIComponent(brMatch[1]));
      saveDemoStore(store);
      return { success: true };
    }
    if (path === '/api/admin/testimonials' && method === 'POST') {
      const t = { ...options.body, id: `t-${Date.now()}` };
      store.testimonials.push(t);
      saveDemoStore(store);
      return { success: true, testimonial: t };
    }
    const tMatch = /^\/api\/admin\/testimonials\/([^/]+)$/.exec(path);
    if (tMatch && method === 'DELETE') {
      store.testimonials = store.testimonials.filter((t) => t.id !== decodeURIComponent(tMatch[1]));
      saveDemoStore(store);
      return { success: true };
    }

    if (path === '/api/admin/media/upload') {
      throw new Error('Image uploads require connecting your Cloudflare R2 bucket via Cloudflare Workers (see README.md).');
    }

    return { success: true };
  }

  async function api(path, options = {}) {
    if (sessionStorage.getItem('ez_admin_demo_mode') === 'true' || window.EZApi.isDemoMode()) {
      return handleDemoRequest(path, options);
    }
    try {
      return await window.EZApi.request(path, { ...options, auth: true });
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        logout();
      }
      throw err;
    }
  }

  return { mountShell, showNotice, logout, api };
})();
