/**
 * Contact Us page controller: renders business contacts, branches, and
 * validates/submits inquiries to Firestore via the Cloudflare Workers API.
 */
(async function initContact() {
  const esc = window.EZUtils.escapeHtml;
  const settings = await window.EZApi.getSettings();

  const detailsEl = document.getElementById('contact-details-card');
  if (detailsEl) {
    const waHref = window.EZUtils.buildWhatsAppUrl(
      settings,
      `Hello ${settings.businessName || 'EZ CAR RENTALS'}, I would like to get in touch.`
    );
    detailsEl.innerHTML = `
      <h3>Direct Contact</h3>
      ${settings.phone ? `<p><strong>Telephone:</strong> <a href="tel:${window.EZUtils.cleanPhoneForTel(settings.phone)}">${esc(settings.phone)}</a></p>` : ''}
      ${settings.secondaryPhone ? `<p><strong>Secondary Tel:</strong> <a href="tel:${window.EZUtils.cleanPhoneForTel(settings.secondaryPhone)}">${esc(settings.secondaryPhone)}</a></p>` : ''}
      ${settings.email ? `<p><strong>Email:</strong> <a href="mailto:${esc(settings.email)}">${esc(settings.email)}</a></p>` : ''}
      ${settings.address ? `<p><strong>Address:</strong> ${esc(settings.address)}</p>` : ''}
      <div class="detail-actions" style="margin-top:1rem;">
        ${settings.phone ? `<a class="btn btn-primary btn-sm" href="tel:${window.EZUtils.cleanPhoneForTel(settings.phone)}">Call Now</a>` : ''}
        ${settings.whatsapp ? `<a class="btn btn-whatsapp btn-sm" target="_blank" rel="noopener" href="${waHref}">Chat on WhatsApp</a>` : ''}
      </div>
    `;
  }

  // Load branches below contact card
  const branchesEl = document.getElementById('contact-branches');
  if (branchesEl) {
    try {
      const data = await window.EZApi.getBranches();
      const branches = data.branches || [];
      branchesEl.innerHTML = branches
        .map(
          (b) => `
            <div style="padding:0.85rem 0;border-bottom:1px solid var(--border);">
              <strong>${esc(b.name)}</strong>
              <p style="margin:0.2rem 0 0.35rem;font-size:0.88rem;">${esc(b.address)}</p>
              ${b.mapsUrl ? `<a href="${esc(b.mapsUrl)}" target="_blank" rel="noopener" style="color:var(--brand);font-size:0.85rem;font-weight:600;">View on Google Maps &rarr;</a>` : ''}
            </div>
          `
        )
        .join('');
    } catch {
      /* ignore */
    }
  }

  // Inquiry form submission
  const form = document.getElementById('contact-form');
  const errEl = document.getElementById('contact-error');
  const okEl = document.getElementById('contact-success');
  const btn = document.getElementById('contact-submit-btn');

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.hidden = true;
    okEl.hidden = true;

    const payload = {
      name: document.getElementById('c-name').value.trim(),
      phone: document.getElementById('c-phone').value.trim(),
      email: document.getElementById('c-email').value.trim(),
      inquiryType: document.getElementById('c-type').value,
      vehicleName: document.getElementById('c-vehicle').value.trim(),
      message: document.getElementById('c-message').value.trim(),
    };

    if (!payload.name || !payload.phone || !payload.message) {
      errEl.textContent = 'Please complete your name, telephone number, and message.';
      errEl.hidden = false;
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Sending...';
    try {
      const res = await window.EZApi.submitInquiry(payload);
      okEl.textContent = res.message || 'Thank you! Your inquiry has been sent.';
      okEl.hidden = false;
      form.reset();
    } catch (err) {
      errEl.textContent = err.details ? err.details.join(' ') : err.message || 'Failed to submit inquiry.';
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send Inquiry';
    }
  });
})();
