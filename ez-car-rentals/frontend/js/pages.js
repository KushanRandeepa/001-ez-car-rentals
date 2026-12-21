/**
 * Dynamic content loader for About Us, Our Services, and Branches pages.
 */
(async function initInfoPages() {
  const esc = window.EZUtils.escapeHtml;
  const settings = await window.EZApi.getSettings();

  // About Us
  const aboutIntro = document.getElementById('about-intro');
  const aboutMission = document.getElementById('about-mission');
  const aboutVision = document.getElementById('about-vision');
  if (aboutIntro && settings.aboutIntro) aboutIntro.textContent = settings.aboutIntro;
  if (aboutMission && settings.aboutMission) aboutMission.textContent = settings.aboutMission;
  if (aboutVision && settings.aboutVision) aboutVision.textContent = settings.aboutVision;

  // Services
  const servicesEl = document.getElementById('services-list');
  if (servicesEl) {
    try {
      const data = await window.EZApi.getServices();
      const services = data.services || [];
      servicesEl.innerHTML = services
        .map(
          (s, idx) => `
          <div class="info-card" style="padding:2rem;">
            <span class="eyebrow">Service ${idx + 1}</span>
            <h2 style="font-size:1.5rem;">${esc(s.title)}</h2>
            <p>${esc(s.description)}</p>
            ${
              Array.isArray(s.steps) && s.steps.length
                ? `<ol style="padding-left:1.25rem;color:var(--text);margin:1rem 0 1.25rem;">
                    ${s.steps.map((step) => `<li style="margin-bottom:0.4rem;">${esc(step)}</li>`).join('')}
                  </ol>`
                : ''
            }
            <a class="btn btn-primary" href="${String(s.id || '').includes('sale') ? './buy-a-car.html' : './rent-a-car.html'}">
              ${String(s.id || '').includes('sale') ? 'Explore Cars for Sale' : 'Explore Rental Vehicles'}
            </a>
          </div>
        `
        )
        .join('');
    } catch {
      servicesEl.innerHTML = `<div class="empty-state"><p>Unable to load services right now.</p></div>`;
    }
  }

  // Branches
  const branchesEl = document.getElementById('branches-list');
  if (branchesEl) {
    try {
      const data = await window.EZApi.getBranches();
      const branches = data.branches || [];
      branchesEl.innerHTML = branches.length
        ? branches
            .map(
              (b) => `
              <div class="info-card" style="padding:1.75rem;">
                <h3>${esc(b.name)}</h3>
                <p><strong>Address:</strong> ${esc(b.address)}</p>
                ${b.phone ? `<p><strong>Telephone:</strong> <a href="tel:${window.EZUtils.cleanPhoneForTel(b.phone)}">${esc(b.phone)}</a></p>` : ''}
                ${b.email ? `<p><strong>Email:</strong> <a href="mailto:${esc(b.email)}">${esc(b.email)}</a></p>` : ''}
                ${b.hours ? `<p><strong>Hours:</strong> ${esc(b.hours)}</p>` : ''}
                ${
                  b.embedUrl
                    ? `<iframe class="map-frame" src="${esc(b.embedUrl)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="${esc(b.name)} Map" style="margin:0.85rem 0;"></iframe>`
                    : ''
                }
                ${b.mapsUrl ? `<a class="btn btn-primary btn-sm" target="_blank" rel="noopener" href="${esc(b.mapsUrl)}">Open in Google Maps</a>` : ''}
              </div>
            `
            )
            .join('')
        : `<div class="empty-state" style="grid-column:1/-1;"><p>No branch locations configured yet. Add branches in Admin &rarr; Branches.</p></div>`;
    } catch {
      branchesEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><p>Unable to load branch locations.</p></div>`;
    }
  }
})();
