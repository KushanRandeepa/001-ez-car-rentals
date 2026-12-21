/**
 * EZ CAR RENTALS — Public Frontend Configuration
 *
 * SECURITY NOTE:
 * Never place Firebase service account private keys, Cloudflare R2 secret keys,
 * or any privileged credentials in this file. Only public client configuration belongs here.
 */
window.EZ_CONFIG = {
  // Replace with your deployed Cloudflare Workers API URL (no trailing slash)
  // e.g. 'https://ez-car-rentals-api.your-subdomain.workers.dev'
  // Leave empty '' to run in offline preview mode with sample demo data.
  API_BASE_URL: '',

  // Public Firebase Web App config (safe for frontend; used only by /admin/ login)
  FIREBASE_WEB_CONFIG: {
    apiKey: 'YOUR_FIREBASE_WEB_API_KEY',
    authDomain: 'YOUR_PROJECT_ID.firebaseapp.com',
    projectId: 'YOUR_PROJECT_ID',
    appId: 'YOUR_FIREBASE_APP_ID',
  },

  // Set true to show a small reminder banner when running without a live backend API
  SHOW_DEMO_NOTICE: true,
};
