/**
 * Admin Vehicles list controller: view all vehicles, quick availability updates, delete.
 */
(async function initAdminVehicles() {
  if (!window.EZAdmin.mountShell('vehicles')) return;
  const esc = window.EZUtils.escapeHtml;
  const tbody = document.getElementById('vehicles-table-body');

  async function loadVehicles() {
    try {
      const data = await window.EZAdmin.api('/api/admin/vehicles');
      const vehicles = data.vehicles || [];
      if (!vehicles.length) {
        tbody.innerHTML = `<tr><td colspan="7">No vehicles added yet. Click <strong>+ Add Vehicle</strong> to create one.</td></tr>`;
        return;
      }

      tbody.innerHTML = vehicles
        .map((v) => {
          const img = window.EZUtils.getPrimaryImage(v);
          const isRental = v.classification === 'rental' || v.classification === 'both';
          const isSale = v.classification === 'sale' || v.classification === 'both';
          return `
            <tr>
              <td><img src="${esc(img.url)}" alt="${esc(v.brand)}" class="thumb-sm"></td>
              <td><strong>${esc(v.brand)} ${esc(v.model)}</strong><br><small>${esc(v.year)} &bull; ${esc(v.category)}</small></td>
              <td><span class="badge badge-neutral">${esc(v.classification)}</span></td>
              <td>
                ${isRental ? `<div>Rent: <strong>${window.EZUtils.formatCurrency(v.rental?.dailyRate)}/day</strong></div>` : ''}
                ${isSale ? `<div>Sale: <strong>${window.EZUtils.formatCurrency(v.sale?.price)}</strong></div>` : ''}
              </td>
              <td>
                ${
                  isRental
                    ? `<select class="form-control avail-select" data-id="${esc(v.id)}" data-type="rental" style="padding:0.35rem;font-size:0.8rem;">
                        ${['available', 'rented', 'reserved', 'unavailable']
                          .map((s) => `<option value="${s}" ${v.availability?.rental === s ? 'selected' : ''}>Rent: ${s}</option>`)
                          .join('')}
                      </select>`
                    : '—'
                }
              </td>
              <td>
                ${
                  isSale
                    ? `<select class="form-control avail-select" data-id="${esc(v.id)}" data-type="sale" style="padding:0.35rem;font-size:0.8rem;">
                        ${['available', 'sold', 'unavailable']
                          .map((s) => `<option value="${s}" ${v.availability?.sale === s ? 'selected' : ''}>Sale: ${s}</option>`)
                          .join('')}
                      </select>`
                    : '—'
                }
              </td>
              <td>
                <div style="display:flex;gap:0.4rem;">
                  <a href="./vehicle-form.html?id=${encodeURIComponent(v.id)}" class="btn btn-outline btn-sm">Edit</a>
                  <button type="button" class="btn btn-danger btn-sm delete-vehicle-btn" data-id="${esc(v.id)}" data-name="${esc(v.brand + ' ' + v.model)}">Delete</button>
                </div>
              </td>
            </tr>`;
        })
        .join('');

      document.querySelectorAll('.avail-select').forEach((sel) => {
        sel.addEventListener('change', async () => {
          try {
            const payload = sel.dataset.type === 'sale' ? { sale: sel.value } : { rental: sel.value };
            await window.EZAdmin.api(`/api/admin/vehicles/${encodeURIComponent(sel.dataset.id)}/availability`, {
              method: 'PATCH',
              body: payload,
            });
            window.EZAdmin.showNotice('vehicles-notice', 'Availability updated successfully.', 'success');
          } catch (err) {
            window.EZAdmin.showNotice('vehicles-notice', err.message, 'error');
            loadVehicles();
          }
        });
      });

      document.querySelectorAll('.delete-vehicle-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm(`Delete "${btn.dataset.name}" and its associated R2 images? This cannot be undone.`)) return;
          try {
            await window.EZAdmin.api(`/api/admin/vehicles/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
            window.EZAdmin.showNotice('vehicles-notice', 'Vehicle deleted.', 'success');
            loadVehicles();
          } catch (err) {
            window.EZAdmin.showNotice('vehicles-notice', err.message, 'error');
          }
        });
      });
    } catch (err) {
      window.EZAdmin.showNotice('vehicles-notice', err.message || 'Failed to load vehicles.', 'error');
    }
  }

  loadVehicles();
})();
