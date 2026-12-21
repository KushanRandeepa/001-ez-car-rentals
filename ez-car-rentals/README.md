# EZ CAR RENTALS — Car Rental & Car Sales Website

Complete, responsive, SEO-ready web platform for **EZ CAR RENTALS** (Sri Lanka), built with **zero frontend frameworks** and a cleanly separated **Cloudflare Workers + Firebase Firestore + Firebase Authentication + Cloudflare R2** architecture.

No online booking or payment gateway is included — customers calculate estimated rental costs directly on the homepage or vehicle detail pages and contact the business via **Telephone**, **WhatsApp**, **Email**, or the **Inquiry Form**.

---

## Project Structure

```text
ez-car-rentals/
├── frontend/                   # Cloudflare Pages (HTML5, CSS3, Vanilla JS)
│   ├── index.html              # Homepage with prominent hero rental price calculator
│   ├── rent-a-car.html         # Rental catalogue with search, filters & load-more
│   ├── vehicle-details.html    # Rental vehicle gallery, specs & matching calculator
│   ├── buy-a-car.html          # Sales catalogue (auto-hides sold vehicles)
│   ├── car-details.html        # Car sale gallery, specs & contact actions
│   ├── about.html              # About Us (admin-editable)
│   ├── services.html           # Car Rental & Car Sales services
│   ├── branches.html           # Multi-branch directory with Google Maps
│   ├── contact.html            # Direct contact details & Firestore inquiry form
│   ├── admin/                  # Custom Admin Dashboard (protected by Firebase Auth + RBAC)
│   │   ├── index.html          # Admin login (no public registration)
│   │   ├── dashboard.html      # KPI overview & recent inquiries
│   │   ├── vehicles.html       # Vehicle list & quick availability toggles
│   │   ├── vehicle-form.html   # Add/Edit vehicle + Cloudflare R2 multi-image uploader
│   │   ├── inquiries.html      # Customer inquiry status management
│   │   ├── branches.html       # Branch CRUD
│   │   ├── content.html        # Hero, About Us, terms & testimonials
│   │   └── settings.html       # Business name, logo, phone, WhatsApp, email, socials
│   ├── css/
│   │   ├── style.css
│   │   └── admin.css
│   ├── js/
│   │   ├── config.js           # Public API URL & Firebase Web Config (no secrets)
│   │   ├── demo-data.js        # Offline preview data used when API_BASE_URL is empty
│   │   └── ...                 # Modular page & admin scripts
│   ├── assets/images/          # Branding & vehicle placeholder SVGs
│   ├── _headers                # Security & cache headers for Cloudflare Pages
│   ├── _redirects              # Clean URLs & proxy rules for dynamic SEO pages
│   ├── robots.txt
│   └── sitemap.xml
├── backend/                    # Cloudflare Workers REST API
│   ├── wrangler.toml           # Worker & R2 binding config
│   ├── .dev.vars.example       # Local development secret template
│   ├── scripts/
│   │   └── set-admin-claim.js  # Node helper to assign Firebase admin role
│   └── src/
│       ├── index.js            # Entry point
│       ├── routes/router.js    # Public, Admin, Media & SEO routes
│       ├── controllers/        # Business logic handlers
│       ├── services/           # Firestore REST (Web Crypto JWT), Firebase Auth JWKS, R2
│       ├── middleware/         # CORS, rate limiter, Firebase RBAC auth
│       └── utils/              # Validation, pricing, slugs, SEO HTML/XML builders
└── firebase/
    ├── firestore.rules         # Restrictive rules (writes go through Worker API only)
    ├── firestore.indexes.json  # Composite indexes
    └── seed-data.json          # Sample initial Firestore documents
```

---

## 1. Quick Local Preview (Before Connecting Cloud Services)

Open `frontend/` using any local static server (e.g., VS Code Live Server or `npx serve frontend`).  
When `EZ_CONFIG.API_BASE_URL` in `frontend/js/config.js` is empty (`''`), the public website runs cleanly in **Preview Mode** using `frontend/js/demo-data.js`, so you can immediately test the hero rental calculator, filters, detail pages, and responsive layouts.

---

## 2. Branding Assets Replacement

Because your original logo and promotional banner files were not attached to the generated bundle, vector placeholders matching your `#E51B23` brand palette were placed at:

- `frontend/assets/images/branding/logo.svg`
- `frontend/assets/images/branding/hero-car.svg`

To use your actual logo and banner:
1. Drop `logo.png` and `banner.png` into `frontend/assets/images/branding/`.
2. Update the Logo URL in **Admin → Business Settings** (or default `logoUrl`).
3. Upload real vehicle photographs through **Admin → Vehicles → Add/Edit Vehicle** (stored in Cloudflare R2).

---

## 3. Firebase Setup (Firestore + Auth)

1. Create a Firebase project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Firestore Database** (Production mode).
3. Deploy `firebase/firestore.rules` and `firebase/firestore.indexes.json`:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes
   ```
4. Enable **Firebase Authentication → Sign-in method → Email/Password**.
   - **Do NOT enable public sign-up on the frontend.**
5. Create your first admin user in **Authentication → Users → Add user**.
6. Generate a Service Account key (**Project Settings → Service accounts → Generate new private key**).
7. Grant the `admin` role using `backend/scripts/set-admin-claim.js`:
   ```bash
   npm install firebase-admin
   GOOGLE_APPLICATION_CREDENTIALS=./service-account.json node backend/scripts/set-admin-claim.js admin@ezcarrentals.lk
   ```
8. Copy your **Web App** config (`apiKey`, `authDomain`, `projectId`, `appId`) into `frontend/js/config.js`.

---

## 4. Cloudflare R2 Setup

1. Create an R2 bucket named `ez-car-rentals-media`:
   ```bash
   npx wrangler r2 bucket create ez-car-rentals-media
   ```
2. Attach a custom public domain (e.g., `media.ezcarrentals.lk`) to the R2 bucket for fast CDN delivery, and set `R2_PUBLIC_BASE_URL` in `backend/wrangler.toml`.

---

## 5. Cloudflare Workers Backend Deployment

```bash
cd backend
npm install
```

Set your **Worker secrets** (never commit them to Git):
```bash
npx wrangler secret put FIREBASE_PROJECT_ID
npx wrangler secret put FIREBASE_CLIENT_EMAIL
npx wrangler secret put FIREBASE_PRIVATE_KEY
npx wrangler secret put ADMIN_EMAILS   # optional comma-separated fallback allowlist
```

Update `SITE_URL`, `ALLOWED_ORIGINS`, and `R2_PUBLIC_BASE_URL` in `backend/wrangler.toml`, then deploy:
```bash
npx wrangler deploy
```

Note your deployed Worker URL (e.g., `https://ez-car-rentals-api.<subdomain>.workers.dev`).

---

## 6. Cloudflare Pages Frontend Deployment

1. Set `API_BASE_URL` in `frontend/js/config.js` to your deployed Worker URL.
2. Replace `https://ez-car-rentals-api.YOUR_SUBDOMAIN.workers.dev` inside `frontend/_redirects` with your actual Worker URL so `/sitemap.xml`, `/rent-a-car/:slug`, and `/cars-for-sale/:slug` are served with full pre-rendered SEO HTML and Schema.org JSON-LD.
3. Deploy `frontend/` to Cloudflare Pages via Git integration or:
   ```bash
   npx wrangler pages deploy frontend --project-name ez-car-rentals
   ```

---

## 7. API Endpoints Summary

### Public
- `GET /api/vehicles` — List published vehicles (supports search/filter query params)
- `GET /api/vehicles/:id` — Fetch single vehicle by ID or slug
- `GET /api/rentals` — List rental & dual-classification vehicles
- `GET /api/sales` — List available-for-sale vehicles (sold cars automatically excluded)
- `POST /api/calculate-price` — Server-verified rental estimate calculation
- `GET /api/branches`, `GET /api/services`, `GET /api/testimonials`, `GET /api/settings`
- `POST /api/inquiries` — Validate & save customer inquiry to Firestore

### Admin-Protected (`Authorization: Bearer <Firebase ID Token>`)
- `GET /api/admin/me` — Verify admin session & role
- `GET /api/admin/stats` — Dashboard KPIs & recent inquiries
- `GET /api/admin/vehicles` | `POST /api/admin/vehicles` | `PUT /api/admin/vehicles/:id` | `DELETE /api/admin/vehicles/:id`
- `PATCH /api/admin/vehicles/:id/availability`
- `POST /api/admin/media/upload` | `DELETE /api/admin/media` (Cloudflare R2)
- `GET /api/admin/inquiries` | `PATCH /api/admin/inquiries/:id` | `DELETE /api/admin/inquiries/:id`
- `POST /api/admin/branches` | `PUT /api/admin/branches/:id` | `DELETE /api/admin/branches/:id`
- `PUT /api/admin/settings` | `PUT /api/admin/services/:id` | `POST /api/admin/testimonials` | `DELETE /api/admin/testimonials/:id`

---

## 8. Google Search Console Setup

1. Verify your domain ownership in [Google Search Console](https://search.google.com/search-console/).
2. Submit your dynamic sitemap URL: `https://ezcarrentals.lk/sitemap.xml`.
3. Use the URL Inspection tool to confirm pre-rendered vehicle pages (`/rent-a-car/<slug>` and `/cars-for-sale/<slug>`) return full HTML content, canonical tags, and valid `Schema.org` structured data.
