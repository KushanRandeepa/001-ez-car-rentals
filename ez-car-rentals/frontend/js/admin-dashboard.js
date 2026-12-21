/**
 * Admin Dashboard overview controller: loads KPI stats and recent inquiries.
 */
(async function initDashboard() {
  if (!window.EZAdmin.mountShell('dashboard')) return;
  const esc = window.EZUtils.escapeHtml;

  try {
    const data = await window.EZAdmin.api('/api/admin/stats');
    const s = data.stats || {};
    const set = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.textContent = val ?? 0;
    };
    set('kpi-total-vehicles', s.totalVehicles);
    set('kpi-rental-vehicles', s.rentalVehicles);
    set('kpi-sale-vehicles', s.carsForSale);
    set('kpi-available-rentals', s.availableRentalVehicles);
    set('kpi-rented-vehicles', s.currentlyRentedVehicles);
    set('kpi-sold-vehicles', s.soldVehicles);
    set('kpi-total-inquiries', s.totalInquiries);
    set('kpi-new-inquiries', s.newInquiries);

    const tbody = document.getElementById('recent-inquiries-body');
    const recent = data.recentInquiries || [];
    if (tbody) {
      tbody.innerHTML = recent.length
        ? recent
            .map(
              (i) => `
              <tr>
                <td><strong>${esc(i.name)}</strong><br><small>${esc(i.phone)}</small></td>
                <td>${esc(i.inquiryType)}</td>
                <td>${esc(i.vehicleName || '—')}</td>
                <td><span class="badge ${i.status === 'new' ? 'badge-danger' : i.status === 'completed' ? 'badge-success' : 'badge-warning'}">${esc(i.status)}</span></td>
                <td>${esc((i.createdAt || '').slice(0, 10))}</td>
              </tr>`
            )
            .join('')
        : `<tr><td colspan="5">No inquiries yet.</td></tr>`;
    }
  } catch (err) {
    window.EZAdmin.showNotice('dashboard-notice', err.message || 'Failed to load dashboard statistics.', 'error');
  }
})();
