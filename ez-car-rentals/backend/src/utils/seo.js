/**
 * Server-side SEO helpers: XML sitemap generation and pre-rendered HTML
 * vehicle detail pages for Google indexing.
 */

import { escapeHtml, escapeXml } from './response.js';

export function buildSitemapXml(siteUrl, vehicles = []) {
  const cleanBase = String(siteUrl || 'https://ezcarrentals.lk').replace(/\/+$/, '');
  const nowDate = new Date().toISOString().split('T')[0];

  const staticPages = [
    { loc: '/', changefreq: 'daily', priority: '1.0' },
    { loc: '/rent-a-car', changefreq: 'daily', priority: '0.9' },
    { loc: '/buy-a-car', changefreq: 'daily', priority: '0.9' },
    { loc: '/about', changefreq: 'monthly', priority: '0.6' },
    { loc: '/services', changefreq: 'monthly', priority: '0.7' },
    { loc: '/branches', changefreq: 'monthly', priority: '0.7' },
    { loc: '/contact', changefreq: 'monthly', priority: '0.7' },
  ];

  const urls = staticPages.map(
    (p) => `  <url>
    <loc>${escapeXml(cleanBase + p.loc)}</loc>
    <lastmod>${nowDate}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`
  );

  for (const v of vehicles) {
    if (!v || v.published === false) continue;
    const slug = v.slug || v.id;
    const lastmod = (v.updatedAt || v.createdAt || new Date().toISOString()).slice(0, 10);

    if ((v.classification === 'rental' || v.classification === 'both') && v.availability?.rental !== 'unavailable') {
      urls.push(`  <url>
    <loc>${escapeXml(`${cleanBase}/rent-a-car/${slug}`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`);
    }

    if ((v.classification === 'sale' || v.classification === 'both') && v.availability?.sale === 'available') {
      urls.push(`  <url>
    <loc>${escapeXml(`${cleanBase}/cars-for-sale/${slug}`)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`);
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;
}

/**
 * Generates an indexable, semantic HTML page with Schema.org JSON-LD for a
 * specific rental or sale vehicle so Googlebot does not rely solely on JS.
 */
export function renderVehicleSeoHtml({ vehicle, mode, settings, siteUrl }) {
  const cleanBase = String(siteUrl || 'https://ezcarrentals.lk').replace(/\/+$/, '');
  const isSale = mode === 'sale';
  const businessName = settings?.businessName || 'EZ CAR RENTALS';
  const titleName = `${vehicle.brand} ${vehicle.model} ${vehicle.year}`.trim();
  const slug = vehicle.slug || vehicle.id;
  const canonicalUrl = `${cleanBase}/${isSale ? 'cars-for-sale' : 'rent-a-car'}/${slug}`;

  const primaryImg = (vehicle.images || []).find((i) => i.isPrimary) || (vehicle.images || [])[0];
  const imgUrl = primaryImg?.url || `${cleanBase}/assets/images/placeholders/car-sedan.svg`;

  const priceNum = isSale ? Number(vehicle.sale?.price || 0) : Number(vehicle.rental?.dailyRate || 0);
  const priceLabel = isSale
    ? `Rs. ${priceNum.toLocaleString('en-LK')}`
    : `Rs. ${priceNum.toLocaleString('en-LK')} / day`;

  const metaTitle = isSale
    ? `${titleName} for Sale in Sri Lanka | ${priceLabel} | ${businessName}`
    : `Rent ${titleName} in Sri Lanka | ${priceLabel} | ${businessName}`;

  const metaDescription = isSale
    ? `${titleName} for sale at ${businessName}. ${vehicle.specs?.transmission || ''}, ${vehicle.specs?.fuelType || ''}, ${vehicle.specs?.mileage ? vehicle.specs.mileage.toLocaleString('en-LK') + ' km' : 'low mileage'}. Price: ${priceLabel}. Contact us directly.`
    : `Rent a ${titleName} from ${businessName} at ${priceLabel}. ${vehicle.specs?.transmission || ''}, ${vehicle.specs?.fuelType || ''}, ${vehicle.specs?.passengerCapacity || 5} passengers. Calculate your estimated rental cost online and call or WhatsApp to confirm.`;

  const phone = settings?.phone || '';
  const whatsapp = String(settings?.whatsapp || phone).replace(/\D/g, '');
  const email = settings?.email || '';

  const schemaData = {
    '@context': 'https://schema.org',
    '@type': isSale ? 'Car' : 'Product',
    name: titleName,
    description: vehicle.description || metaDescription,
    brand: { '@type': 'Brand', name: vehicle.brand },
    model: vehicle.model,
    vehicleModelDate: String(vehicle.year),
    image: imgUrl,
    url: canonicalUrl,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'LKR',
      price: String(priceNum),
      availability:
        (isSale ? vehicle.availability?.sale : vehicle.availability?.rental) === 'available'
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      url: canonicalUrl,
    },
  };

  if (isSale && vehicle.specs?.mileage) {
    schemaData.mileageFromOdometer = {
      '@type': 'QuantitativeValue',
      value: vehicle.specs.mileage,
      unitCode: 'KMT',
    };
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(metaTitle)}</title>
  <meta name="description" content="${escapeHtml(metaDescription)}">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escapeHtml(metaTitle)}">
  <meta property="og:description" content="${escapeHtml(metaDescription)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(imgUrl)}">
  <link rel="stylesheet" href="/css/style.css">
  <script type="application/ld+json">${JSON.stringify(schemaData)}</script>
</head>
<body>
  <header class="site-header" id="site-header"></header>
  <main class="section">
    <div class="container">
      <nav class="breadcrumbs" aria-label="Breadcrumb">
        <a href="/">Home</a> &rsaquo;
        <a href="${isSale ? '/buy-a-car.html' : '/rent-a-car.html'}">${isSale ? 'Buy a Car' : 'Rent a Car'}</a> &rsaquo;
        <span>${escapeHtml(titleName)}</span>
      </nav>
      <div class="vehicle-detail-grid">
        <div class="vehicle-gallery">
          <div class="gallery-main">
            <img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(primaryImg?.alt || titleName)}">
          </div>
        </div>
        <div class="vehicle-detail-summary">
          <span class="badge ${((isSale ? vehicle.availability?.sale : vehicle.availability?.rental) === 'available') ? 'badge-success' : 'badge-warning'}">
            ${escapeHtml(isSale ? (vehicle.availability?.sale || 'available') : (vehicle.availability?.rental || 'available'))}
          </span>
          <h1>${escapeHtml(titleName)}</h1>
          <div class="detail-price">${escapeHtml(priceLabel)}</div>
          <p>${escapeHtml(vehicle.description || '')}</p>
          <ul class="specs-list-inline">
            <li><strong>Year:</strong> ${escapeHtml(vehicle.year)}</li>
            <li><strong>Transmission:</strong> ${escapeHtml(vehicle.specs?.transmission || '—')}</li>
            <li><strong>Fuel:</strong> ${escapeHtml(vehicle.specs?.fuelType || '—')}</li>
            <li><strong>Engine:</strong> ${escapeHtml(vehicle.specs?.engineCapacity || '—')}</li>
            ${isSale
              ? `<li><strong>Mileage:</strong> ${escapeHtml(vehicle.specs?.mileage ? vehicle.specs.mileage.toLocaleString('en-LK') + ' km' : '—')}</li>`
              : `<li><strong>Passengers:</strong> ${escapeHtml(vehicle.specs?.passengerCapacity || '—')}</li>`
            }
          </ul>
          <div class="detail-actions">
            ${phone ? `<a class="btn btn-primary" href="tel:${escapeHtml(phone)}">${isSale ? 'Call to Buy' : 'Call to Rent'}</a>` : ''}
            ${whatsapp ? `<a class="btn btn-whatsapp" target="_blank" rel="noopener" href="https://wa.me/${escapeHtml(whatsapp)}?text=${encodeURIComponent(`Hello ${businessName}, I am interested in ${titleName} (${priceLabel}). ${canonicalUrl}`)}">WhatsApp Inquiry</a>` : ''}
            ${email ? `<a class="btn btn-outline" href="mailto:${escapeHtml(email)}?subject=${encodeURIComponent(`Inquiry: ${titleName}`)}">Email Inquiry</a>` : ''}
          </div>
        </div>
      </div>
    </div>
  </main>
  <footer class="site-footer" id="site-footer"></footer>
  <script src="/js/config.js"></script>
  <script src="/js/utils.js"></script>
  <script src="/js/api.js"></script>
  <script src="/js/layout.js"></script>
</body>
</html>`;
}
