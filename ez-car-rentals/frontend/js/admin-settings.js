/**
 * Admin Business Settings controller.
 */
(async function initSettings() {
  if (!window.EZAdmin.mountShell('settings')) return;
  const form = document.getElementById('settings-form');

  try {
    const s = (await window.EZApi.getSettings()) || {};
    document.getElementById('s-name').value = s.businessName || 'EZ CAR RENTALS';
    document.getElementById('s-tagline').value = s.tagline || '';
    document.getElementById('s-phone').value = s.phone || '';
    document.getElementById('s-phone2').value = s.secondaryPhone || '';
    document.getElementById('s-whatsapp').value = s.whatsapp || '';
    document.getElementById('s-email').value = s.email || '';
    document.getElementById('s-address').value = s.address || '';
    document.getElementById('s-logo').value = s.logoUrl || '';
    document.getElementById('s-fb').value = s.social?.facebook || '';
    document.getElementById('s-ig').value = s.social?.instagram || '';
    document.getElementById('s-yt').value = s.social?.youtube || '';
    document.getElementById('s-tt').value = s.social?.tiktok || '';
  } catch (err) {
    window.EZAdmin.showNotice('settings-notice', err.message, 'error');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await window.EZAdmin.api('/api/admin/settings', {
        method: 'PUT',
        body: {
          businessName: document.getElementById('s-name').value.trim(),
          tagline: document.getElementById('s-tagline').value.trim(),
          phone: document.getElementById('s-phone').value.trim(),
          secondaryPhone: document.getElementById('s-phone2').value.trim(),
          whatsapp: document.getElementById('s-whatsapp').value.trim(),
          email: document.getElementById('s-email').value.trim(),
          address: document.getElementById('s-address').value.trim(),
          logoUrl: document.getElementById('s-logo').value.trim(),
          social: {
            facebook: document.getElementById('s-fb').value.trim(),
            instagram: document.getElementById('s-ig').value.trim(),
            youtube: document.getElementById('s-yt').value.trim(),
            tiktok: document.getElementById('s-tt').value.trim(),
          },
        },
      });
      window.EZAdmin.showNotice('settings-notice', 'Business settings saved.', 'success');
    } catch (err) {
      window.EZAdmin.showNotice('settings-notice', err.message, 'error');
    }
  });
})();
