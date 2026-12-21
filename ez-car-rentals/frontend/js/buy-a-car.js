/**
 * Buy a Car catalogue controller.
 * Only displays vehicles available for sale (sold vehicles are filtered out).
 */
(async function initBuyACar() {
  const gridEl = document.getElementById('sales-grid');
  const countEl = document.getElementById('sales-count');
  const loadMoreBtn = document.getElementById('sales-load-more');
  const formEl = document.getElementById('sales-filter-form');
  const resetBtn = document.getElementById('sales-filter-reset');
  const brandSelect = document.getElementById('s-filter-brand');

  const PAGE_SIZE = 9;
  let allVehicles = [];
  let filtered = [];
  let visibleCount = PAGE_SIZE;

  try {
    const data = await window.EZApi.getSales();
    allVehicles = data.vehicles || [];
  } catch {
    gridEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><p>Failed to load cars for sale. Please try again later.</p></div>`;
    return;
  }

  if (brandSelect) {
    const brands = [...new Set(allVehicles.map((v) => v.brand).filter(Boolean))].sort();
    brandSelect.innerHTML =
      `<option value="">All Brands</option>` +
      brands.map((b) => `<option value="${window.EZUtils.escapeHtml(b)}">${window.EZUtils.escapeHtml(b)}</option>`).join('');
  }

  function applyFilters() {
    const q = (document.getElementById('s-filter-q')?.value || '').trim().toLowerCase();
    const brand = (document.getElementById('s-filter-brand')?.value || '').trim().toLowerCase();
    const category = (document.getElementById('s-filter-category')?.value || '').trim().toLowerCase();
    const transmission = (document.getElementById('s-filter-transmission')?.value || '').trim().toLowerCase();
    const fuelType = (document.getElementById('s-filter-fuel')?.value || '').trim().toLowerCase();
    const minYear = Number(document.getElementById('s-filter-min-year')?.value || 0);
    const maxPrice = Number(document.getElementById('s-filter-max-price')?.value || 0);

    filtered = allVehicles.filter((v) => {
      if (v.availability?.sale !== 'available') return false;
      if (q && !`${v.brand} ${v.model} ${v.year} ${v.category}`.toLowerCase().includes(q)) return false;
      if (brand && String(v.brand || '').toLowerCase() !== brand) return false;
      if (category && String(v.category || '').toLowerCase() !== category) return false;
      if (transmission && String(v.specs?.transmission || '').toLowerCase() !== transmission) return false;
      if (fuelType && String(v.specs?.fuelType || '').toLowerCase() !== fuelType) return false;
      if (minYear > 0 && Number(v.year || 0) < minYear) return false;
      if (maxPrice > 0 && Number(v.sale?.price || 0) > maxPrice) return false;
      return true;
    });

    visibleCount = PAGE_SIZE;
    render();
  }

  function render() {
    if (countEl) {
      countEl.textContent = `Showing ${Math.min(visibleCount, filtered.length)} of ${filtered.length} vehicle${filtered.length === 1 ? '' : 's'} for sale`;
    }
    const slice = filtered.slice(0, visibleCount);
    gridEl.innerHTML = slice.length
      ? slice.map((v) => window.EZUtils.renderVehicleCard(v, 'sale')).join('')
      : `<div class="empty-state" style="grid-column:1/-1;"><p>No vehicles for sale match your selected filters.</p></div>`;

    if (loadMoreBtn) loadMoreBtn.hidden = visibleCount >= filtered.length;
  }

  formEl?.addEventListener('submit', (e) => {
    e.preventDefault();
    applyFilters();
  });
  formEl?.addEventListener('change', applyFilters);
  document.getElementById('s-filter-q')?.addEventListener('input', applyFilters);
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
