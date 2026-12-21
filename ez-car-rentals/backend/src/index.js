/**
 * Cloudflare Workers Entry Point for EZ CAR RENTALS Backend API.
 */

import { routeRequest } from './routes/router.js';
import { errorResponse } from './utils/response.js';
import { getCorsHeaders } from './middleware/cors.js';

export default {
  async fetch(request, env) {
    try {
      return await routeRequest(request, env);
    } catch (err) {
      console.error('Unhandled Worker error:', err);
      const message =
        env.ENVIRONMENT === 'development'
          ? err.message || 'Internal server error.'
          : 'An unexpected error occurred. Please try again later.';
      return errorResponse(message, 500, null, getCorsHeaders(request, env));
    }
  },
};
