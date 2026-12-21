/**
 * Homepage controller:
 *  - Populates Hero Rental Calculator dropdown from available rental vehicles
 *  - Validates dates & computes estimate (verified by backend when API is live)
 *  - Renders Featured Rental Vehicles, Featured Cars for Sale, Testimonials, Branches
 */
(async function initHome() {
  const esc = window.EZUtils.escapeHtml;
  const settings = await window.EZApi.getSettings();

  // Apply dynamic hero copy from admin settings if customized
  const heroTitle = document.getElementById('hero-heading');
  const heroSub = document.getElementById('hero-subheading');
  if (heroTitle && settings.heroHeading) heroTitle.textContent = settings.heroHeading;
  if (heroSub && settings.heroSubheading) heroSub.textContent = settings.heroSubheading;

  // Initialize date inputs (prevent past dates)
  const pickupInput = document.getElementById('hero-pickup');
  const returnInput = document.getElementById('hero-return');
  const today = window.EZUtils.todayIso();
  if (pickupInput) {
    pickupInput.min = today;
    pickupInput.value = window.EZUtils.addDaysIso(today, 1);
  }
  if (returnInput) {
    returnInput.min = window.EZUtils.addDaysIso(today, 2);
    returnInput.value = window.EZUtils.addDaysIso(today, 6);
  }
  if (pickupInput && returnInput) {
    pickupInput.addEventListener('change', () => {
      if (pickupInput.value) {
        const nextDay = window.EZUtils.addDaysIso(pickupInput.value, 1);
        returnInput.min = nextDay;
        if (!returnInput.value || returnInput.value <= pickupInput.value) {
          returnInput.value = nextDay;
        }
      }
    });
  }

  // Load rental & sale vehicles
  const selectEl = document.getElementById('hero-vehicle');
  let allRentals = [];
  try {
    const rentalData = await window.EZApi.getRentals();
    allRentals = rentalData.vehicles || [];
  } catch (err) {
    console.error('Failed to load rental vehicles:', err);
  }

  // Populate dropdown ONLY with available rental vehicles (unavailable cannot be selected as available)
  const availableRentals = allRentals.filter((v) => v.availability?.rental === 'available');
  if (selectEl) {
    selectEl.innerHTML =
      `<option value="">— Select a Rental Vehicle —</option>` +
      availableRentals
        .map(
          (v) =>
            `<option value="${esc(v.id)}">${esc(v.brand)} ${esc(v.model)} (${esc(v.year)}) — ${window.EZUtils.formatCurrency(
              v.rental?.dailyRate
            )}/day</option>`
        )
        .join('') +
      `<option value="__ALL__">Explore All Rental Vehicles &rarr;</option>`;

    selectEl.addEventListener('change', () => {
      if (selectEl.value === '__ALL__') {
        window.location.href = './rent-a-car.html';
      }
    });
  }

  // Hero calculator form submit
  const form = document.getElementById('hero-calc-form');
  const errEl = document.getElementById('hero-calc-error');
  const resultEl = document.getElementById('hero-calc-result');
  const submitBtn = document.getElementById('hero-calc-btn');

  if (form) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errEl.hidden = true;
      resultEl.hidden = true;

      const vehicleId = selectEl?.value;
      const pickupDate = pickupInput?.value;
      const returnDate = returnInput?.value;

      if (!vehicleId || vehicleId === '__ALL__') {
        errEl.textContent = 'Please select an available rental vehicle first.';
        errEl.hidden = false;
        return;
      }

      const selectedVehicle = availableRentals.find((v) => v.id === vehicleId);
      if (!selectedVehicle) {
        errEl.textContent = 'Selected vehicle is no longer available. Please choose another vehicle.';
        errEl.hidden = false;
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Calculating...';

      try {
        const res = await window.EZApi.calculatePrice({ vehicleId, pickupDate, returnDate });
        const est = res.estimate;
        const vName = `${selectedVehicle.brand} ${selectedVehicle.model} ${selectedVehicle.year}`.trim();
        const detailHref = `./vehicle-details.html?id=${encodeURIComponent(
          selectedVehicle.slug || selectedVehicle.id
        )}&pickup=${encodeURIComponent(pickupDate)}&return=${encodeURIComponent(returnDate)}`;

        const waMessage = window.EZUtils.buildRentalMessage(settings, {
          vehicleName: vName,
          pickupDate: est.pickupDate,
          returnDate: est.returnDate,
          rentalDays: est.rentalDays,
          dailyRate: est.dailyRate,
          estimatedTotal: est.estimatedTotal,
        });

        const telHref = settings.phone ? `tel:${window.EZUtils.cleanPhoneForTel(settings.phone)}` : './contact.html';
        const waHref = window.EZUtils.buildWhatsAppUrl(settings, waMessage);

        document.getElementById('calc-res-vehicle').textContent = vName;
        document.getElementById('calc-res-duration').textContent = `${est.rentalDays} Day${est.rentalDays === 1 ? '' : 's'}`;
        document.getElementById('calc-res-rate').textContent = `${window.EZUtils.formatCurrency(est.dailyRate)} / day`;
        document.getElementById('calc-res-dates').textContent = `${window.EZCalculator.formatDisplayDate(
          est.pickupDate
        )} – ${window.EZCalculator.formatDisplayDate(est.returnDate)}`;
        document.getElementById('calc-res-total').textContent = window.EZUtils.formatCurrency(est.estimatedTotal);

        const callBtn = document.getElementById('calc-action-call');
        const waBtn = document.getElementById('calc-action-wa');
        const viewBtn = document.getElementById('calc-action-view');
        if (callBtn) callBtn.href = telHref;
        if (waBtn) waBtn.href = waHref;
        if (viewBtn) viewBtn.href = detailHref;

        resultEl.hidden = false;
      } catch (err) {
        errEl.textContent = err.message || 'Unable to calculate rental price. Please check your dates.';
        errEl.hidden = false;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Calculate Rental Price';
      }
    });
  }

  // Render Featured Rental Vehicles
  const featuredRentalsEl = document.getElementById('featured-rentals-grid');
  if (featuredRentalsEl) {
    const list = allRentals.filter((v) => v.featuredRental);
    const display = (list.length ? list : allRentals).slice(0, 3);
    featuredRentalsEl.innerHTML = display.length
      ? display.map((v) => window.EZUtils.renderVehicleCard(v, 'rental')).join('')
      : `<div class="empty-state" style="grid-column:1/-1;"><p>No rental vehicles listed yet. Add vehicles in the Admin Dashboard.</p></div>`;
  }

  // Render Featured Cars for Sale
  const featuredSalesEl = document.getElementById('featured-sales-grid');
  if (featuredSalesEl) {
    try {
      const salesData = await window.EZApi.getSales();
      const sales = salesData.vehicles || [];
      const featured = sales.filter((v) => v.featuredSale);
      const display = (featured.length ? featured : sales).slice(0, 3);
      featuredSalesEl.innerHTML = display.length
        ? display.map((v) => window.EZUtils.renderVehicleCard(v, 'sale')).join('')
        : `<div class="empty-state" style="grid-column:1/-1;"><p>No vehicles for sale currently listed. Check back soon or contact us.</p></div>`;
    } catch (err) {
      featuredSalesEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><p>Unable to load cars for sale right now.</p></div>`;
    }
  }

  // Render Testimonials (hide section if none configured in Admin)
  const testimonialsSection = document.getElementById('testimonials-section');
  const testimonialsGrid = document.getElementById('testimonials-grid');
  if (testimonialsSection && testimonialsGrid) {
    try {
      const tData = await window.EZApi.getTestimonials();
      const items = tData.testimonials || [];
      if (items.length) {
        testimonialsGrid.innerHTML = items
          .slice(0, 3)
          .map(
            (t) => `
              <div class="info-card">
                <p style="font-style:italic;color:var(--text);">"${esc(t.quote)}"</p>
                <strong style="display:block;margin-top:0.8rem;">${esc(t.customerName)}</strong>
                <span style="font-size:0.82rem;color:var(--text-muted);">${esc(t.service || 'Customer')}</span>
              </div>
            `
          )
          .join('');
        testimonialsSection.hidden = false;
      }
    } catch {
      /* keep hidden when empty */
    }
  }

  // Render Branches preview
  const branchesEl = document.getElementById('home-branches-grid');
  if (branchesEl) {
    try {
      const bData = await window.EZApi.getBranches();
      const branches = bData.branches || [];
      branchesEl.innerHTML = branches.length
        ? branches
            .slice(0, 3)
            .map(
              (b) => `
                <div class="info-card">
                  <h3>${esc(b.name)}</h3>
                  <p>${esc(b.address)}</p>
                  ${b.phone ? `<p style="margin-top:0.4rem;"><strong>Tel:</strong> <a href="tel:${window.EZUtils.cleanPhoneForTel(b.phone)}">${esc(b.phone)}</a></p>` : ''}
                  ${b.mapsUrl ? `<a class="btn btn-outline btn-sm" style="margin-top:0.75rem;" target="_blank" rel="noopener" href="${esc(b.mapsUrl)}">Get Directions</a>` : ''}
                </div>
              `
            )
            .join('')
        : `<div class="empty-state" style="grid-column:1/-1;"><p>Branch locations will appear here once added in Admin &rarr; Branches.</p></div>`;
    } catch {
      /* ignore */
    }
  }

  // Update Contact Information block on homepage
  const homeContactEl = document.getElementById('home-contact-actions');
  if (homeContactEl) {
    const telHref = settings.phone ? `tel:${window.EZUtils.cleanPhoneForTel(settings.phone)}` : './contact.html';
    const waHref = window.EZUtils.buildWhatsAppUrl(
      settings,
      `Hello ${settings.businessName || 'EZ CAR RENTALS'}, I would like to inquire about your services.`
    );
    homeContactEl.innerHTML = `
      ${settings.phone ? `<a href="${telHref}" class="btn btn-primary btn-lg">Call ${esc(settings.phone)}</a>` : ''}
      ${settings.whatsapp ? `<a href="${waHref}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-lg">WhatsApp Inquiry</a>` : ''}
      <a href="./contact.html" class="btn btn-outline-light btn-lg">Send Inquiry Form</a>
    `;
  }
})();
