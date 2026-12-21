/**
 * Admin customer inquiries controller.
 */
(async function initInquiries() {
  if (!window.EZAdmin.mountShell('inquiries')) return;
  const esc = window.EZUtils.escapeHtml;
  const tbody = document.getElementById('inquiries-table-body');

  async function load() {
    try {
      const data = await window.EZAdmin.api('/api/admin/inquiries');
      const items = data.inquiries || [];
      tbody.innerHTML = items.length
        ? items
            .map(
              (i) => `
              <tr>
                <td><strong>${esc(i.name)}</strong><br><small>${esc(i.phone)}</small>${i.email ? `<br><small>${esc(i.email)}</small>` : ''}</td>
                <td>${esc(i.inquiryType)}</td>
                <td>${esc(i.vehicleName || '—')}${i.estimatedPrice ? `<br><small>Est: ${window.EZUtils.formatCurrency(i.estimatedPrice)}</small>` : ''}</td>
                <td style="max-width:280px;">${esc(i.message)}</td>
                <td>
                  <select class="form-control status-select" data-id="${esc(i.id)}" style="padding:0.35rem;font-size:0.8rem;">
                    ${['new', 'pending', 'contacted', 'completed']
                      .map((s) => `<option value="${s}" ${i.status === s ? 'selected' : ''}>${s}</option>`)
                      .join('')}
                  </select>
                </td>
                <td><button type="button" class="btn btn-danger btn-sm del-inq-btn" data-id="${esc(i.id)}">Delete</button></td>
              </tr>`
            )
            .join('')
        : `<tr><td colspan="6">No customer inquiries yet.</td></tr>`;

      document.querySelectorAll('.status-select').forEach((sel) => {
        sel.addEventListener('change', async () => {
          try {
            await window.EZAdmin.api(`/api/admin/inquiries/${encodeURIComponent(sel.dataset.id)}`, {
              method: 'PATCH',
              body: { status: sel.value },
            });
            window.EZAdmin.showNotice('inq-notice', 'Inquiry status updated.', 'success');
          } catch (err) {
            window.EZAdmin.showNotice('inq-notice', err.message, 'error');
          }
        });
      });

      document.querySelectorAll('.del-inq-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Delete this inquiry?')) return;
          try {
            await window.EZAdmin.api(`/api/admin/inquiries/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
            load();
          } catch (err) {
            window.EZAdmin.showNotice('inq-notice', err.message, 'error');
          }
        });
      });
    } catch (err) {
      window.EZAdmin.showNotice('inq-notice', err.message || 'Failed to load inquiries.', 'error');
    }
  }
  load();
})();
