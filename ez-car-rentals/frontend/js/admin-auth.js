/**
 * Admin login handler:
 *  - Local Preview Mode (when API_BASE_URL is empty): allows admin / 1234 for testing.
 *  - Production Mode (when API_BASE_URL is set): uses Firebase Authentication REST API
 *    and verifies administrator role on the Cloudflare Workers backend `/api/admin/me`.
 */
(function initAdminLogin() {
  const form = document.getElementById('admin-login-form');
  const errEl = document.getElementById('login-error');
  const btn = document.getElementById('login-btn');

  // If already logged in, redirect straight to dashboard
  if (sessionStorage.getItem('ez_admin_id_token')) {
    window.location.href = './dashboard.html';
    return;
  }

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.hidden = true;

    const identifier = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    const apiKey = window.EZ_CONFIG?.FIREBASE_WEB_CONFIG?.apiKey;
    const apiBase = String(window.EZ_CONFIG?.API_BASE_URL || '').trim();

    // --- LOCAL PREVIEW MODE (admin / 1234) ---
    if (!apiBase) {
      if (identifier === 'admin' && password === '1234') {
        sessionStorage.setItem('ez_admin_id_token', 'demo-admin-token');
        sessionStorage.setItem('ez_admin_demo_mode', 'true');
        sessionStorage.setItem('ez_admin_email', 'admin (Local Preview)');
        window.location.href = './dashboard.html';
        return;
      }
      errEl.textContent = 'Invalid credentials. In Local Preview Mode, use username "admin" and password "1234".';
      errEl.hidden = false;
      return;
    }

    // --- PRODUCTION MODE (Firebase Auth + Cloudflare Worker RBAC) ---
    if (!apiKey || apiKey === 'YOUR_FIREBASE_WEB_API_KEY') {
      errEl.textContent = 'Configure FIREBASE_WEB_CONFIG in frontend/js/config.js before signing in to production.';
      errEl.hidden = false;
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Signing in...';

    try {
      const fbRes = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: identifier, password, returnSecureToken: true }),
        }
      );
      const fbData = await fbRes.json();
      if (!fbRes.ok || !fbData.idToken) {
        throw new Error(fbData?.error?.message?.replace(/_/g, ' ') || 'Invalid email or password.');
      }

      const checkRes = await fetch(`${apiBase.replace(/\/+$/, '')}/api/admin/me`, {
        headers: { Authorization: `Bearer ${fbData.idToken}` },
      });
      const checkData = await checkRes.json().catch(() => ({}));
      if (!checkRes.ok) {
        throw new Error(checkData.error || 'Access denied: this account does not have administrator privileges.');
      }

      sessionStorage.removeItem('ez_admin_demo_mode');
      sessionStorage.setItem('ez_admin_id_token', fbData.idToken);
      sessionStorage.setItem('ez_admin_email', fbData.email || identifier);
      window.location.href = './dashboard.html';
    } catch (err) {
      sessionStorage.removeItem('ez_admin_id_token');
      sessionStorage.removeItem('ez_admin_email');
      errEl.textContent = err.message || 'Sign-in failed.';
      errEl.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = 'Sign In';
    }
  });
})();
