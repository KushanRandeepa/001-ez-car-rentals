/**
 * CORS middleware restricting origins to configured ALLOWED_ORIGINS.
 */

export function getCorsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowedList = String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  let allowOrigin = '';
  if (allowedList.includes('*')) {
    allowOrigin = '*';
  } else if (origin && allowedList.includes(origin)) {
    allowOrigin = origin;
  } else if (allowedList.length > 0 && !origin) {
    allowOrigin = allowedList[0];
  }

  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };

  if (allowOrigin) {
    headers['Access-Control-Allow-Origin'] = allowOrigin;
  }
  return headers;
}

export function handleOptions(request, env) {
  return new Response(null, {
    status: 204,
    headers: getCorsHeaders(request, env),
  });
}
