/**
 * Car Sale Details page controller with gallery, specs, and pre-filled contact links.
 */
(async function initCarDetail() {
  const container = document.getElementById('car-detail-container');
  const esc = window.EZUtils.escapeHtml;
  const id = window.EZUtils.getQueryParam('id');

  if (!id) {
    container.innerHTML = `<div class="empty-state"><h2>No vehicle selected</h2><p><a href="./buy-a-car.html" class="btn btn-primary">Browse Cars for Sale</a></p></div>`;
    return;
  }

  const settings = await window.EZApi.getSettings();
  let vehicle;
  try {
    const data = await window.EZApi.getVehicle(id);
    vehicle = data.vehicle;
  } catch {
    container.innerHTML = `<div class="empty-state"><h2>Vehicle not found</h2><a href="./buy-a-car.html" class="btn btn-primary">Back to Cars for Sale</a></div>`;
    return;
  }

  const title = `${vehicle.brand} ${vehicle.model} ${vehicle.year}`.trim();
  document.title = `${title} for Sale | ${settings.businessName || 'EZ CAR RENTALS'}`;
  const badge = window.EZUtils.getStatusBadge(vehicle.availability?.sale, 'sale');
  const images =
    Array.isArray(vehicle.images) && vehicle.images.length
      ? vehicle.images
      : [window.EZUtils.getPrimaryImage(vehicle)];
  const primaryImg = images.find((i) => i.isPrimary) || images[0];
  const specs = vehicle.specs || {};
  const price = Number(vehicle.sale?.price || 0);

  const msg = window.EZUtils.buildSaleMessage(settings, {
    vehicleName: title,
    year: vehicle.year,
    price,
  });

  container.innerHTML = `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="./index.html">Home</a> &rsaquo;
      <a href="./buy-a-car.html">Buy a Car</a> &rsaquo;
      <span>${esc(title)}</span>
    </nav>

    <div class="vehicle-detail-grid">
      <div>
        <div class="gallery-main">
          <img id="gallery-main-img" src="${esc(primaryImg.url)}" alt="${esc(primaryImg.alt || title)}">
        </div>
        ${
          images.length > 1
            ? `<div class="gallery-thumbs">
                ${images
                  .map(
                    (img, i) => `
                    <button type="button" class="gallery-thumb ${img.url === primaryImg.url ? 'active' : ''}" data-src="${esc(img.url)}" data-alt="${esc(img.alt || title)}" aria-label="View image ${i + 1}">
                      <img src="${esc(img.url)}" alt="${esc(img.alt || title)}">
                    </button>`
                  )
                  .join('')}
              </div>`
            : ''
        }

        <div class="info-card" style="margin-top:1.5rem;">
          <h3>Description</h3>
          <p>${esc(vehicle.description || 'Contact EZ CAR RENTALS directly for full details and inspection.')}</p>
          ${vehicle.sale?.conditionNotes ? `<p><strong>Condition Notes:</strong> ${esc(vehicle.sale.conditionNotes)}</p>` : ''}
        </div>
      </div>

      <div class="info-card" style="padding:1.75rem;">
        <span class="badge ${badge.cls}">${esc(badge.label)}</span>
        <h1 style="font-size:1.75rem;margin:0.65rem 0 0.25rem;">${esc(title)}</h1>
        <div class="detail-price">
          ${window.EZUtils.formatCurrency(price)}
          ${vehicle.sale?.negotiable ? `<small style="font-size:0.9rem;color:var(--text-muted);font-weight:600;">(Negotiable)</small>` : ''}
        </div>

        <table class="specs-table">
          <tbody>
            <tr><th>Brand</th><td>${esc(vehicle.brand)}</td></tr>
            <tr><th>Model</th><td>${esc(vehicle.model)}</td></tr>
            <tr><th>Manufacturing Year</th><td>${esc(vehicle.year)}</td></tr>
            <tr><th>Category</th><td>${esc(vehicle.category || '—')}</td></tr>
            <tr><th>Mileage</th><td>${specs.mileage ? Number(specs.mileage).toLocaleString('en-LK') + ' km' : '—'}</td></tr>
            <tr><th>Engine Capacity</th><td>${esc(specs.engineCapacity || '—')}</td></tr>
            <tr><th>Transmission</th><td>${esc(specs.transmission || '—')}</td></tr>
            <tr><th>Fuel Type</th><td>${esc(specs.fuelType || '—')}</td></tr>
            <tr><th>Condition</th><td>${esc(specs.condition || 'Used')}</td></tr>
            ${specs.color ? `<tr><th>Color</th><td>${esc(specs.color)}</td></tr>` : ''}
            ${Array.isArray(specs.extras) && specs.extras.length ? `<tr><th>Features</th><td>${esc(specs.extras.join(', '))}</td></tr>` : ''}
          </tbody>
        </table>

        <div class="detail-actions">
          ${settings.phone ? `<a class="btn btn-primary btn-lg" href="tel:${window.EZUtils.cleanPhoneForTel(settings.phone)}">Call to Buy</a>` : ''}
          ${settings.whatsapp ? `<a class="btn btn-whatsapp btn-lg" target="_blank" rel="noopener" href="${window.EZUtils.buildWhatsAppUrl(settings, msg)}">WhatsApp Inquiry</a>` : ''}
          ${settings.email ? `<a class="btn btn-outline btn-lg" href="${window.EZUtils.buildMailtoUrl(settings, `Vehicle Purchase Inquiry: ${title}`, msg)}">Email About This Car</a>` : ''}
        </div>
        <p style="font-size:0.8rem;color:var(--text-muted);margin-top:1rem;">
          No online purchasing or payments. Please contact ${esc(settings.businessName || 'EZ CAR RENTALS')} directly to inspect and finalize your purchase.
        </p>
      </div>
    </div>
  `;

  document.querySelectorAll('.gallery-thumb').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.gallery-thumb').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const mainImg = document.getElementById('gallery-main-img');
      if (mainImg) {
        mainImg.src = btn.dataset.src;
        mainImg.alt = btn.dataset.alt;
      }
    });
  });
})();
