/**
 * Shared DOM, formatting, escaping, and direct-contact helper utilities.
 */
window.EZUtils = {
  assetPrefix() {
    return window.location.pathname.includes('/admin/') ? '../' : './';
  },

  resolveAssetUrl(url) {
    if (!url) return '';
    if (/^(https?:)?\/\//i.test(url) || url.startsWith('data:')) return url;
    const clean = url.replace(/^(\.\.\/|\.\/|\/)+/, '');
    return this.assetPrefix() + clean;
  },

  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  formatCurrency(amount) {
    const num = Number(amount || 0);
    if (!Number.isFinite(num)) return 'Rs. 0';
    return `Rs. ${Math.round(num).toLocaleString('en-LK')}`;
  },

  getPrimaryImage(vehicle) {
    const imgs = Array.isArray(vehicle?.images) ? vehicle.images : [];
    const primary = imgs.find((i) => i.isPrimary) || imgs[0];
    if (primary && primary.url) return { ...primary, url: this.resolveAssetUrl(primary.url) };
    const cat = String(vehicle?.category || '').toLowerCase();
    if (cat.includes('suv')) return { url: this.resolveAssetUrl('assets/images/placeholders/car-suv.svg'), alt: 'SUV vehicle' };
    if (cat.includes('van')) return { url: this.resolveAssetUrl('assets/images/placeholders/car-van.svg'), alt: 'Van vehicle' };
    if (cat.includes('hatch')) return { url: this.resolveAssetUrl('assets/images/placeholders/car-hatchback.svg'), alt: 'Hatchback vehicle' };
    return { url: this.resolveAssetUrl('assets/images/placeholders/car-sedan.svg'), alt: 'Sedan vehicle' };
  },

  getStatusBadge(status, type = 'rental') {
    const s = String(status || '').toLowerCase();
    if (s === 'available') {
      return { cls: 'badge-success', label: type === 'sale' ? 'Available for Sale' : 'Available' };
    }
    if (s === 'rented') return { cls: 'badge-warning', label: 'Currently Rented' };
    if (s === 'reserved') return { cls: 'badge-warning', label: 'Reserved' };
    if (s === 'sold') return { cls: 'badge-danger', label: 'Sold' };
    return { cls: 'badge-neutral', label: 'Unavailable' };
  },

  cleanPhoneForTel(phone) {
    return String(phone || '').replace(/[^+\d]/g, '');
  },

  cleanPhoneForWhatsApp(phone) {
    return String(phone || '').replace(/\D/g, '');
  },

  buildWhatsAppUrl(settings, message) {
    const raw = settings?.whatsapp || settings?.phone || '';
    const digits = this.cleanPhoneForWhatsApp(raw);
    if (!digits) return '#';
    return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  },

  buildMailtoUrl(settings, subject, body) {
    const email = settings?.email || '';
    if (!email) return '#';
    return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  },

  buildRentalMessage(settings, { vehicleName, pickupDate, returnDate, rentalDays, dailyRate, estimatedTotal }) {
    const biz = settings?.businessName || 'EZ CAR RENTALS';
    const lines = [
      `Hello ${biz},`,
      `I would like to inquire about renting the following vehicle:`,
      `• Vehicle: ${vehicleName}`,
    ];
    if (pickupDate && returnDate) {
      lines.push(`• Pickup Date: ${pickupDate}`);
      lines.push(`• Return Date: ${returnDate}`);
      lines.push(`• Duration: ${rentalDays} Day${rentalDays === 1 ? '' : 's'}`);
    }
    if (dailyRate) lines.push(`• Daily Rate: ${this.formatCurrency(dailyRate)}`);
    if (estimatedTotal) lines.push(`• Estimated Total: ${this.formatCurrency(estimatedTotal)} (estimate)`);
    lines.push('Please confirm availability and final rental terms.');
    return lines.join('\n');
  },

  buildSaleMessage(settings, { vehicleName, year, price }) {
    const biz = settings?.businessName || 'EZ CAR RENTALS';
    return [
      `Hello ${biz},`,
      `I am interested in buying the following vehicle:`,
      `• Vehicle: ${vehicleName}`,
      year ? `• Manufacturing Year: ${year}` : null,
      price ? `• Listed Price: ${this.formatCurrency(price)}` : null,
      `Please share availability and inspection details.`,
    ]
      .filter(Boolean)
      .join('\n');
  },

  todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  },

  addDaysIso(isoDate, days) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + days));
    return dt.toISOString().slice(0, 10);
  },

  getQueryParam(name) {
    return new URLSearchParams(window.location.search).get(name);
  },

  renderVehicleCard(vehicle, mode = 'rental') {
    const isSale = mode === 'sale';
    const img = this.getPrimaryImage(vehicle);
    const name = `${vehicle.brand} ${vehicle.model}`.trim();
    const status = isSale ? vehicle.availability?.sale : vehicle.availability?.rental;
    const badge = this.getStatusBadge(status, mode);
    const detailUrl = isSale
      ? `./car-details.html?id=${encodeURIComponent(vehicle.slug || vehicle.id)}`
      : `./vehicle-details.html?id=${encodeURIComponent(vehicle.slug || vehicle.id)}`;
    const priceText = isSale
      ? `${this.formatCurrency(vehicle.sale?.price)}<small>${vehicle.sale?.negotiable ? 'Negotiable' : 'Fixed price'}</small>`
      : `${this.formatCurrency(vehicle.rental?.dailyRate)}<small>per day</small>`;

    const specs = vehicle.specs || {};
    return `
      <article class="vehicle-card">
        <div class="vehicle-card-media">
          <img src="${this.escapeHtml(img.url)}" alt="${this.escapeHtml(img.alt || name)}" loading="lazy">
          <span class="badge ${badge.cls} vehicle-card-badge">${this.escapeHtml(badge.label)}</span>
        </div>
        <div class="vehicle-card-body">
          <h3 class="vehicle-card-title">${this.escapeHtml(name)}</h3>
          <div class="vehicle-card-meta">${this.escapeHtml(vehicle.year)} &bull; ${this.escapeHtml(vehicle.category || 'Vehicle')}</div>
          <div class="vehicle-specs-row">
            <span>Trans: <strong>${this.escapeHtml(specs.transmission || '—')}</strong></span>
            <span>Fuel: <strong>${this.escapeHtml(specs.fuelType || '—')}</strong></span>
            ${
              isSale
                ? `<span>Mileage: <strong>${specs.mileage ? Number(specs.mileage).toLocaleString('en-LK') + ' km' : '—'}</strong></span>
                   <span>Engine: <strong>${this.escapeHtml(specs.engineCapacity || '—')}</strong></span>`
                : `<span>Seats: <strong>${this.escapeHtml(specs.passengerCapacity || '—')}</strong></span>
                   <span>A/C: <strong>${specs.airConditioning === false ? 'No' : 'Yes'}</strong></span>`
            }
          </div>
          <div class="vehicle-card-footer">
            <div class="vehicle-price">${priceText}</div>
            <a href="${detailUrl}" class="btn btn-primary btn-sm">View Details</a>
          </div>
        </div>
      </article>
    `;
  },
};
