/**
 * Admin Website Content & Testimonials controller.
 */
(async function initContent() {
  if (!window.EZAdmin.mountShell('content')) return;
  const esc = window.EZUtils.escapeHtml;
  const contentForm = document.getElementById('content-form');
  const testForm = document.getElementById('testimonial-form');
  const testList = document.getElementById('testimonials-list-body');

  try {
    const sData = await window.EZApi.getSettings();
    const s = sData || {};
    document.getElementById('ct-hero-heading').value = s.heroHeading || '';
    document.getElementById('ct-hero-sub').value = s.heroSubheading || '';
    document.getElementById('ct-about-intro').value = s.aboutIntro || '';
    document.getElementById('ct-about-mission').value = s.aboutMission || '';
    document.getElementById('ct-about-vision').value = s.aboutVision || '';
    document.getElementById('ct-rental-terms').value = s.defaultRentalTerms || '';
  } catch (err) {
    window.EZAdmin.showNotice('content-notice', err.message, 'error');
  }

  contentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await window.EZAdmin.api('/api/admin/settings', {
        method: 'PUT',
        body: {
          heroHeading: document.getElementById('ct-hero-heading').value.trim(),
          heroSubheading: document.getElementById('ct-hero-sub').value.trim(),
          aboutIntro: document.getElementById('ct-about-intro').value.trim(),
          aboutMission: document.getElementById('ct-about-mission').value.trim(),
          aboutVision: document.getElementById('ct-about-vision').value.trim(),
          defaultRentalTerms: document.getElementById('ct-rental-terms').value.trim(),
        },
      });
      window.EZAdmin.showNotice('content-notice', 'Website content updated.', 'success');
    } catch (err) {
      window.EZAdmin.showNotice('content-notice', err.message, 'error');
    }
  });

  async function loadTestimonials() {
    try {
      const data = await window.EZApi.getTestimonials();
      const items = data.testimonials || [];
      testList.innerHTML = items.length
        ? items
            .map(
              (t) => `
              <tr>
                <td><strong>${esc(t.customerName)}</strong></td>
                <td>${esc(t.service)}</td>
                <td>${esc(t.quote)}</td>
                <td><button type="button" class="btn btn-danger btn-sm del-t-btn" data-id="${esc(t.id)}">Delete</button></td>
              </tr>`
            )
            .join('')
        : `<tr><td colspan="4">No testimonials added yet.</td></tr>`;

      document.querySelectorAll('.del-t-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await window.EZAdmin.api(`/api/admin/testimonials/${encodeURIComponent(btn.dataset.id)}`, { method: 'DELETE' });
          loadTestimonials();
        });
      });
    } catch {
      /* ignore */
    }
  }

  testForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await window.EZAdmin.api('/api/admin/testimonials', {
        method: 'POST',
        body: {
          customerName: document.getElementById('t-name').value.trim(),
          service: document.getElementById('t-service').value,
          quote: document.getElementById('t-quote').value.trim(),
        },
      });
      testForm.reset();
      window.EZAdmin.showNotice('content-notice', 'Testimonial added.', 'success');
      loadTestimonials();
    } catch (err) {
      window.EZAdmin.showNotice('content-notice', err.message, 'error');
    }
  });

  loadTestimonials();
})();
