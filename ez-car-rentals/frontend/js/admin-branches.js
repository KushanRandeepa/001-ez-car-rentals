/**
 * Admin branches CRUD controller.
 */
(async function initBranches() {
  if (!window.EZAdmin.mountShell('branches')) return;
  const esc = window.EZUtils.escapeHtml;
  const tbody = document.getElementById('branches-table-body');
  const form = document.getElementById('branch-form');

  async function load() {
    try {
      const data = await window.EZApi.getBranches();
      const list = data.branches || [];
      tbody.innerHTML = list.length
        ? list
            .map(
              (b) => `
              <tr>
                <td><strong>${esc(b.name)}</strong></td>
                <td>${esc(b.address)}</td>
                <td>${esc(b.phone || '—')}</td>
                <td><button type="button" class="btn btn-danger btn-sm del-br-btn" data-id="${esc(b.id)}">Delete</button></td>
              </tr>`
            )
            .join('')
        : `<tr><td colspan="4">No branches added yet.</td></tr>`;

      document.querySelectorAll('.del-br-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Delete this branch?')) return;
          try {
            await window.EZAdmin.api(`/api/admin/branches/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
            window.EZAdmin.showNotice('branch-notice', 'Branch deleted.', 'success');
            load();
          } catch (err) {
            window.EZAdmin.showNotice('branch-notice', err.message, 'error');
          }
        });
      });
    } catch (err) {
      window.EZAdmin.showNotice('branch-notice', err.message, 'error');
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await window.EZAdmin.api('/api/admin/branches', {
        method: 'POST',
        body: {
          name: document.getElementById('b-name').value.trim(),
          address: document.getElementById('b-address').value.trim(),
          phone: document.getElementById('b-phone').value.trim(),
          email: document.getElementById('b-email').value.trim(),
          hours: document.getElementById('b-hours').value.trim(),
          mapsUrl: document.getElementById('b-maps').value.trim(),
          embedUrl: document.getElementById('b-embed').value.trim(),
        },
      });
      form.reset();
      window.EZAdmin.showNotice('branch-notice', 'Branch added successfully.', 'success');
      load();
    } catch (err) {
      window.EZAdmin.showNotice('branch-notice', err.message, 'error');
    }
  });

  load();
})();
