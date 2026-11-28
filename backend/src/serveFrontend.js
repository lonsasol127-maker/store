import express from 'express';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { API_PREFIX } from '@lon-crm/shared';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..', '..');

function resolveFrontendDist() {
  const candidates = [
    path.join(repoRoot, 'frontend', 'dist'),
    path.join(process.cwd(), 'frontend', 'dist'),
    path.join(process.cwd(), 'dist'),
  ];
  for (const dir of candidates) {
    if (existsSync(path.join(dir, 'index.html'))) return dir;
  }
  return candidates[0];
}

export const FRONTEND_DIST = resolveFrontendDist();

/** Paths that must never receive SPA index.html (avoids text/html for .js module requests). */
function isStaticAssetPath(requestPath) {
  if (
    requestPath.startsWith('/assets/') ||
    requestPath.startsWith('/brand/') ||
    requestPath.startsWith('/icons/') ||
    requestPath.startsWith('/images/')
  ) {
    return true;
  }
  if (requestPath === '/sw.js' || requestPath === '/manifest.webmanifest') return true;
  return /\.(?:js|mjs|css|map|png|jpe?g|gif|webp|svg|ico|woff2?|ttf|webmanifest)$/i.test(requestPath);
}

export function shouldServeFrontend() {
  if (process.env.SERVE_FRONTEND === '1' || process.env.SERVE_FRONTEND === 'true') return true;
  // Vercel: static files come from outputDirectory; this function is API-only.
  if (process.env.VERCEL === '1' || process.env.VERCEL) return false;
  if (process.env.NODE_ENV === 'production' && existsSync(FRONTEND_DIST)) return true;
  return false;
}

/** Serve Vite build + SPA fallback (register after API routes). */
export function attachFrontendDist(app) {
  const distDir = resolveFrontendDist();
  if (!existsSync(path.join(distDir, 'index.html'))) {
    console.warn(`[serveFrontend] ${distDir} not found — run: npm run build -w @lon-crm/frontend`);
    return;
  }

  app.use(
    express.static(distDir, {
      index: false,
      maxAge: process.env.NODE_ENV === 'production' ? '1h' : 0,
      setHeaders(res, filePath) {
        if (filePath.endsWith('.js') || filePath.endsWith('.mjs')) {
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        }
      },
    }),
  );

  app.get('*', (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path.startsWith(API_PREFIX) || req.path === '/health') return next();
    if (isStaticAssetPath(req.path)) {
      res.status(404).type('text/plain').send('Not found');
      return;
    }
    const indexHtml = path.join(distDir, 'index.html');
    if (!existsSync(indexHtml)) return next();
    res.type('html').sendFile(indexHtml);
  });

  console.log(`[serveFrontend] static + SPA from ${distDir}`);
}