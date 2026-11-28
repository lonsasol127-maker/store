import { API_PREFIX } from '@lon-crm/shared';

/**
 * When a sub-router is mounted on the root app (Vercel sends /s/... and /dashboard here),
 * skip this router so SPA static handling can run — do not run verifyToken on HTML routes.
 */
export function skipUnlessApiPrefix(req, _res, next) {
  if (!req.path.startsWith(API_PREFIX)) {
    next('router');
    return;
  }
  next();
}