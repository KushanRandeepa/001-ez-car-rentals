/**
 * Rent a Car catalogue controller:
 * Supports "Select a Vehicle" dropdown plus transmission, fuel type,
 * passenger capacity, max daily price, availability filters, and load-more.
 */
(async function initRentACar() {
  const gridEl = document.getElementById('rental-grid');
  const countEl = document.getElementById('rental-count');
  const loadMoreBtn = document.getElementById('rental-load-more');
  const formEl = document.getElementById('rental-filter-form');
  const resetBtn = document.getElementById('rental-filter-reset');
  const vehicleSelect = document.getElementById('filter-vehicle');

  const PAGE_SIZE = 9;
  let allVehicles = [];
  let filtered = [];
  let visibleCount = PAGE_SIZE;

  try {
    const data = await window.EZApi.getRentals();
    allVehicles = data.vehicles || [];
  } catch (err) {
    gridEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><p>Failed to load rental vehicles. Please try again later.</p></div>`;
    return;
  }

  // Populate "Select a Vehicle" dropdown
  if (vehicleSelect) {
    const esc = window.EZUtils.escapeHtml;
    vehicleSelect.innerHTML =
      `<option value="">All Rental Vehicles</option>` +
      allVehicles
        .map(
          (v) =>
            `<option value="${esc(v.id)}">${esc(v.brand)} ${esc(v.model)} (${esc(v.year)}) — ${window.EZUtils.formatCurrency(
              v.rental?.dailyRate
            )}/day</option>`
        )
        .join('');
  }

  function applyFilters() {
    const selectedVehicleId = (document.getElementById('filter-vehicle')?.value || '').trim();
    const transmission = (document.getElementById('filter-transmission')?.value || '').trim().toLowerCase();
    const fuelType = (document.getElementById('filter-fuel')?.value || '').trim().toLowerCase();
    const passengers = Number(document.getElementById('filter-passengers')?.value || 0);
    const maxPrice = Number(document.getElementById('filter-max-price')?.value || 0);
    const availability = (document.getElementById('filter-availability')?.value || '').trim().toLowerCase();

    filtered = allVehicles.filter((v) => {
      if (selectedVehicleId && v.id !== selectedVehicleId) return false;
      if (transmission && String(v.specs?.transmission || '').toLowerCase() !== transmission) return false;
      if (fuelType && String(v.specs?.fuelType || '').toLowerCase() !== fuelType) return false;
      if (passengers > 0 && Number(v.specs?.passengerCapacity || 0) < passengers) return false;
      const rate = Number(v.rental?.dailyRate || 0);
      if (maxPrice > 0 && rate > maxPrice) return false;
      if (availability && String(v.availability?.rental || '').toLowerCase() !== availability) return false;
      return true;
    });

    visibleCount = PAGE_SIZE;
    render();
  }

  function render() {
    if (countEl) {
      countEl.textContent = `Showing ${Math.min(visibleCount, filtered.length)} of ${filtered.length} rental vehicle${filtered.length === 1 ? '' : 's'}`;
    }
    const slice = filtered.slice(0, visibleCount);
    gridEl.innerHTML = slice.length
      ? slice.map((v) => window.EZUtils.renderVehicleCard(v, 'rental')).join('')
      : `<div class="empty-state" style="grid-column:1/-1;"><p>No rental vehicles match your selected filters.</p></div>`;

    if (loadMoreBtn) {
      loadMoreBtn.hidden = visibleCount >= filtered.length;
    }
  }

  formEl?.addEventListener('submit', (e) => {
    e.preventDefault();
    applyFilters();
  });
  formEl?.addEventListener('change', applyFilters);

  resetBtn?.addEventListener('click', () => {
    formEl.reset();
    applyFilters();
  });

  loadMoreBtn?.addEventListener('click', () => {
    visibleCount += PAGE_SIZE;
    render();
  });

  applyFilters();
})();
