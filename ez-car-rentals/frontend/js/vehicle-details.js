/**
 * Individual Rental Vehicle Details page controller:
 *  - Multi-image gallery
 *  - Full vehicle specifications & rental conditions
 *  - Synchronized rental price calculator (identical rules to homepage)
 *  - Direct Call / WhatsApp / Email buttons populated with vehicle & estimate
 */
(async function initRentalDetail() {
  const container = document.getElementById('vehicle-detail-container');
  const esc = window.EZUtils.escapeHtml;
  const id = window.EZUtils.getQueryParam('id');

  if (!id) {
    container.innerHTML = `<div class="empty-state"><h2>No vehicle selected</h2><p><a href="./rent-a-car.html" class="btn btn-primary">Browse Rental Vehicles</a></p></div>`;
    return;
  }

  const settings = await window.EZApi.getSettings();
  let vehicle;
  try {
    const data = await window.EZApi.getVehicle(id);
    vehicle = data.vehicle;
  } catch {
    container.innerHTML = `<div class="empty-state"><h2>Vehicle not found</h2><p>This listing may have been removed.</p><a href="./rent-a-car.html" class="btn btn-primary">Back to Rental Vehicles</a></div>`;
    return;
  }

  const title = `${vehicle.brand} ${vehicle.model} ${vehicle.year}`.trim();
  document.title = `Rent ${title} | ${settings.businessName || 'EZ CAR RENTALS'}`;
  const isAvailable = vehicle.availability?.rental === 'available';
  const badge = window.EZUtils.getStatusBadge(vehicle.availability?.rental, 'rental');
  const images =
    Array.isArray(vehicle.images) && vehicle.images.length
      ? vehicle.images
      : [window.EZUtils.getPrimaryImage(vehicle)];
  const primaryImg = images.find((i) => i.isPrimary) || images[0];
  const specs = vehicle.specs || {};
  const dailyRate = Number(vehicle.rental?.dailyRate || 0);

  const today = window.EZUtils.todayIso();
  const initialPickup = window.EZUtils.getQueryParam('pickup') || window.EZUtils.addDaysIso(today, 1);
  const initialReturn = window.EZUtils.getQueryParam('return') || window.EZUtils.addDaysIso(initialPickup, 3);

  container.innerHTML = `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <a href="./index.html">Home</a> &rsaquo;
      <a href="./rent-a-car.html">Rent a Car</a> &rsaquo;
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
          <h3>Vehicle Specifications</h3>
          <table class="specs-table">
            <tbody>
              <tr><th>Brand &amp; Model</th><td>${esc(vehicle.brand)} ${esc(vehicle.model)}</td></tr>
              <tr><th>Manufacturing Year</th><td>${esc(vehicle.year)}</td></tr>
              <tr><th>Category</th><td>${esc(vehicle.category || '—')}</td></tr>
              ${vehicle.showRegistrationPublicly && vehicle.registrationNumber ? `<tr><th>Registration No.</th><td>${esc(vehicle.registrationNumber)}</td></tr>` : ''}
              <tr><th>Transmission</th><td>${esc(specs.transmission || '—')}</td></tr>
              <tr><th>Fuel Type</th><td>${esc(specs.fuelType || '—')}</td></tr>
              <tr><th>Engine Capacity</th><td>${esc(specs.engineCapacity || '—')}</td></tr>
              <tr><th>Passenger Capacity</th><td>${esc(specs.passengerCapacity || '—')}</td></tr>
              <tr><th>Air Conditioning</th><td>${specs.airConditioning === false ? 'No' : 'Yes'}</td></tr>
              ${specs.color ? `<tr><th>Color</th><td>${esc(specs.color)}</td></tr>` : ''}
              ${Array.isArray(specs.extras) && specs.extras.length ? `<tr><th>Features</th><td>${esc(specs.extras.join(', '))}</td></tr>` : ''}
            </tbody>
          </table>
          ${vehicle.description ? `<p style="margin-top:1rem;">${esc(vehicle.description)}</p>` : ''}
        </div>

        <div class="info-card" style="margin-top:1.25rem;">
          <h3>Rental Terms &amp; Conditions</h3>
          <p>${esc(vehicle.rental?.terms || settings.defaultRentalTerms || 'Contact us to confirm full rental conditions.')}</p>
          ${vehicle.rental?.deposit ? `<p><strong>Refundable Security Deposit:</strong> ${window.EZUtils.formatCurrency(vehicle.rental.deposit)}</p>` : ''}
          ${vehicle.rental?.mileageLimitPerDay ? `<p><strong>Daily Mileage Allowance:</strong> ${esc(vehicle.rental.mileageLimitPerDay)} km / day</p>` : ''}
        </div>
      </div>

      <div>
        <div class="calc-card">
          <div style="margin-bottom:0.5rem;">
            <span class="badge ${badge.cls}">${esc(badge.label)}</span>
          </div>
          <h1 style="font-size:1.65rem;margin-bottom:0.25rem;">${esc(title)}</h1>
          <div class="detail-price">${window.EZUtils.formatCurrency(dailyRate)} <small style="font-size:0.9rem;color:var(--text-muted);font-weight:600;">/ day</small></div>

          ${
            isAvailable
              ? `
            <form id="detail-calc-form">
              <div class="form-row">
                <div class="form-group">
                  <label class="form-label" for="detail-pickup">Pickup Date</label>
                  <input type="date" id="detail-pickup" class="form-control" min="${today}" value="${esc(initialPickup)}" required>
                </div>
                <div class="form-group">
                  <label class="form-label" for="detail-return">Return Date</label>
                  <input type="date" id="detail-return" class="form-control" min="${window.EZUtils.addDaysIso(today, 1)}" value="${esc(initialReturn)}" required>
                </div>
              </div>
              <button type="submit" class="btn btn-primary btn-block btn-lg">Calculate Rental Price</button>
            </form>
            <div id="detail-calc-error" class="form-error" hidden></div>
            <div id="detail-calc-result" class="calc-result" hidden>
              <div class="calc-result-grid">
                <div>
                  <div class="calc-metric-label">Chargeable Days</div>
                  <div class="calc-metric-value" id="d-days">—</div>
                </div>
                <div>
                  <div class="calc-metric-label">Daily Rate</div>
                  <div class="calc-metric-value" id="d-rate">${window.EZUtils.formatCurrency(dailyRate)} / day</div>
                </div>
              </div>
              <div class="calc-total-box">
                <span style="font-weight:700;">Estimated Total</span>
                <span class="calc-total-price" id="d-total">—</span>
              </div>
              <div class="calc-actions">
                <a id="d-call" class="btn btn-primary btn-sm" href="#">Call to Rent</a>
                <a id="d-wa" class="btn btn-whatsapp btn-sm" target="_blank" rel="noopener" href="#">WhatsApp</a>
                <a id="d-email" class="btn btn-outline btn-sm" href="#">Email to Rent</a>
              </div>
              <p class="calc-disclaimer">Estimated rental cost only. No online booking or payment &mdash; confirm directly with ${esc(settings.businessName || 'EZ CAR RENTALS')}.</p>
            </div>
          `
              : `
            <div class="form-error" style="margin-bottom:1rem;">
              This vehicle is currently marked as <strong>${esc(badge.label)}</strong> and cannot be selected for new rental calculations right now.
            </div>
            <div class="detail-actions">
              ${settings.phone ? `<a class="btn btn-primary" href="tel:${window.EZUtils.cleanPhoneForTel(settings.phone)}">Call for Alternatives</a>` : ''}
              <a class="btn btn-outline" href="./rent-a-car.html">Browse Available Cars</a>
            </div>
          `
          }
        </div>
      </div>
    </div>
  `;

  // Gallery switcher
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

  // Wire up rental price calculator
  const calcForm = document.getElementById('detail-calc-form');
  if (calcForm) {
    const pEl = document.getElementById('detail-pickup');
    const rEl = document.getElementById('detail-return');
    const errEl = document.getElementById('detail-calc-error');
    const resEl = document.getElementById('detail-calc-result');

    async function runCalc() {
      errEl.hidden = true;
      resEl.hidden = true;
      try {
        const res = await window.EZApi.calculatePrice({
          vehicleId: vehicle.id,
          pickupDate: pEl.value,
          returnDate: rEl.value,
        });
        const est = res.estimate;
        document.getElementById('d-days').textContent = `${est.rentalDays} Day${est.rentalDays === 1 ? '' : 's'}`;
        document.getElementById('d-rate').textContent = `${window.EZUtils.formatCurrency(est.dailyRate)} / day`;
        document.getElementById('d-total').textContent = window.EZUtils.formatCurrency(est.estimatedTotal);

        const msg = window.EZUtils.buildRentalMessage(settings, {
          vehicleName: title,
          pickupDate: est.pickupDate,
          returnDate: est.returnDate,
          rentalDays: est.rentalDays,
          dailyRate: est.dailyRate,
          estimatedTotal: est.estimatedTotal,
        });

        document.getElementById('d-call').href = settings.phone ? `tel:${window.EZUtils.cleanPhoneForTel(settings.phone)}` : './contact.html';
        document.getElementById('d-wa').href = window.EZUtils.buildWhatsAppUrl(settings, msg);
        document.getElementById('d-email').href = window.EZUtils.buildMailtoUrl(
          settings,
          `Rental Inquiry: ${title} (${est.pickupDate} to ${est.returnDate})`,
          msg
        );
        resEl.hidden = false;
      } catch (err) {
        errEl.textContent = err.message || 'Please check your selected dates.';
        errEl.hidden = false;
      }
    }

    pEl.addEventListener('change', () => {
      if (pEl.value) {
        const nextDay = window.EZUtils.addDaysIso(pEl.value, 1);
        rEl.min = nextDay;
        if (!rEl.value || rEl.value <= pEl.value) rEl.value = nextDay;
      }
    });

    calcForm.addEventListener('submit', (e) => {
      e.preventDefault();
      runCalc();
    });

    runCalc();
  }
})();
