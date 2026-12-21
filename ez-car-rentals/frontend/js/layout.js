/**
 * Shared site header, responsive mobile navigation, footer, and settings loader.
 */
(async function initLayout() {
  const headerEl = document.getElementById('site-header');
  const footerEl = document.getElementById('site-footer');
  const path = window.location.pathname.toLowerCase();

  let settings = window.EZ_DEMO_DATA?.settings || { businessName: 'EZ CAR RENTALS' };
  try {
    settings = await window.EZApi.getSettings();
  } catch (err) {
    console.warn('Could not load remote settings, using defaults:', err);
  }
  window.EZ_SETTINGS = settings;

  const esc = window.EZUtils.escapeHtml;
  const bizName = esc(settings.businessName || 'EZ CAR RENTALS');
  const logoSrc = esc(window.EZUtils.resolveAssetUrl(settings.logoUrl || 'assets/images/branding/logo.jpg'));
  const phone = settings.phone || '';
  const telHref = phone ? `tel:${window.EZUtils.cleanPhoneForTel(phone)}` : './contact.html';

  const navItems = [
    { href: './index.html', match: ['/', './index.html'], label: 'Home' },
    { href: './rent-a-car.html', match: ['/rent-a-car', './rent-a-car.html', './vehicle-details.html'], label: 'Rent a Car' },
    { href: './buy-a-car.html', match: ['/buy-a-car', './buy-a-car.html', './car-details.html'], label: 'Buy a Car' },
    { href: './about.html', match: ['/about', './about.html'], label: 'About Us' },
    { href: './services.html', match: ['/services', './services.html'], label: 'Our Services' },
    { href: './branches.html', match: ['/branches', './branches.html'], label: 'Branches' },
    { href: './contact.html', match: ['/contact', './contact.html'], label: 'Contact Us' },
  ];

  if (headerEl) {
    const demoBar =
      window.EZApi.isDemoMode() && window.EZ_CONFIG?.SHOW_DEMO_NOTICE
        ? `<div class="demo-banner">Preview Mode: Showing sample vehicles. Connect your Cloudflare Workers API in <code>js/config.js</code> to go live.</div>`
        : '';

    headerEl.innerHTML = `
      ${demoBar}
      <div class="container header-inner">
        <a href="./index.html" class="brand-logo" aria-label="${bizName} Home">
          <img src="${logoSrc}" alt="${bizName}">
        </a>
        <nav aria-label="Primary navigation">
          <ul class="nav-links" id="primary-nav">
            ${navItems
              .map((item) => {
                const active = item.match.some((m) => path === m || (m !== '/' && path.startsWith(m)));
                return `<li><a href="${item.href}" class="${active ? 'active' : ''}">${item.label}</a></li>`;
              })
              .join('')}
          </ul>
        </nav>
        <div class="header-cta">
          <a href="${telHref}" class="btn btn-primary btn-sm">
            <span>&#9742;</span>
            <span class="call-label">${esc(phone || 'Call Us')}</span>
          </a>
          <button type="button" class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Toggle menu" aria-expanded="false">&#9776;</button>
        </div>
      </div>
    `;

    const menuBtn = document.getElementById('mobile-menu-btn');
    const navList = document.getElementById('primary-nav');
    if (menuBtn && navList) {
      menuBtn.addEventListener('click', () => {
        const isOpen = navList.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(isOpen));
      });
    }
  }

  if (footerEl) {
    const social = settings.social || {};
    const socialLinks = [
      social.facebook ? `<a class="fb-pill" href="${esc(social.facebook)}" target="_blank" rel="noopener">f &nbsp;Facebook Page</a>` : '',
      social.instagram ? `<a href="${esc(social.instagram)}" target="_blank" rel="noopener">Instagram</a>` : '',
      social.youtube ? `<a href="${esc(social.youtube)}" target="_blank" rel="noopener">YouTube</a>` : '',
      social.tiktok ? `<a href="${esc(social.tiktok)}" target="_blank" rel="noopener">TikTok</a>` : '',
    ]
      .filter(Boolean)
      .join(' &bull; ');

    footerEl.innerHTML = `
      <div class="container">
        <div class="footer-grid">
          <div>
            <div class="footer-logo-wrap"><img src="${logoSrc}" alt="${bizName}"></div>
            <p style="font-size:0.9rem;color:#9CA3AF;">${esc(settings.tagline || 'Car Rental & Car Sales Services in Sri Lanka.')}</p>
            ${socialLinks ? `<p style="font-size:0.86rem;margin-top:0.75rem;">${socialLinks}</p>` : ''}
          </div>
          <div>
            <h4>Services</h4>
            <ul class="footer-links">
              <li><a href="./rent-a-car.html">Rent a Car</a></li>
              <li><a href="./buy-a-car.html">Buy a Car</a></li>
              <li><a href="./services.html">Our Services</a></li>
              <li><a href="./branches.html">Branch Locations</a></li>
            </ul>
          </div>
          <div>
            <h4>Company</h4>
            <ul class="footer-links">
              <li><a href="./about.html">About Us</a></li>
              <li><a href="./contact.html">Contact Us</a></li>
              <li><a href="./sitemap.xml">Sitemap</a></li>
              <li><a href="./admin/index.html">Admin Login</a></li>
            </ul>
          </div>
          <div>
            <h4>Direct Contact</h4>
            <ul class="footer-links">
              ${phone ? `<li>Tel: <a href="${telHref}">${esc(phone)}</a></li>` : ''}
              ${settings.whatsapp ? `<li>WhatsApp: <a href="${window.EZUtils.buildWhatsAppUrl(settings, `Hello ${settings.businessName || 'EZ CAR RENTALS'}, I have an inquiry.`)}" target="_blank" rel="noopener">${esc(settings.whatsapp)}</a></li>` : ''}
              ${settings.email ? `<li>Email: <a href="mailto:${esc(settings.email)}">${esc(settings.email)}</a></li>` : ''}
              ${settings.address ? `<li>${esc(settings.address)}</li>` : ''}
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; ${new Date().getFullYear()} ${bizName}. All rights reserved.</span>
          <span>No online payments &mdash; all bookings &amp; purchases confirmed directly.</span>
        </div>
      </div>
    `;
  }

  
  // Smooth scroll-reveal animation for sections & dynamically loaded cards on all pages
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });

    const observeAll = () => {
      document.querySelectorAll('.reveal:not(.in-view)').forEach((el) => io.observe(el));
      document.querySelectorAll('.vehicle-card:not(.stagger-item), .info-card:not(.stagger-item)').forEach((el, idx) => {
        if (el.closest('.hero')) return;
        el.classList.add('stagger-item');
        el.style.transitionDelay = `${Math.min((idx % 4) * 75, 240)}ms`;
        io.observe(el);
      });
    };

    observeAll();
    const mo = new MutationObserver(() => observeAll());
    mo.observe(document.body, { childList: true, subtree: true });
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in-view'));
  }

  document.dispatchEvent(new CustomEvent('ez:settings-ready', { detail: settings }));
})();
