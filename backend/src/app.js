import cors from 'cors';
import express from 'express';
import { errorHandler } from './Middlewares/errorHandler.js';
import { corsOptions } from './lib/cors.js';
import { tenantModel } from './models/index.js';
import { getSupabaseAdmin, isSupabaseConfigured } from './lib/supabase.js';
import { apiRouter } from './routes/index.js';
import guestMediaUpload from './routes/guestMediaUpload.js';

export function createApp() {
  const app = express();

  app.set('tenantModel', tenantModel);

  app.use(cors(corsOptions()));
  app.use(guestMediaUpload);
  app.use(express.json({ limit: '512kb' }));
  app.set('etag', 'strong');

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'lon-crm-backend' });
  });

  app.get('/sitemap.xml', async (_req, res) => {
    const base = 'https://lonsa.in';
    const urls = [
      { loc: `${base}/`, changefreq: 'weekly', priority: '1.0' },
      { loc: `${base}/careers`, changefreq: 'weekly', priority: '0.9' },
      { loc: `${base}/contact`, changefreq: 'monthly', priority: '0.9' },
      { loc: `${base}/request-access`, changefreq: 'monthly', priority: '0.8' },
      { loc: `${base}/privacy-policy`, changefreq: 'yearly', priority: '0.5' },
    ];
    try {
      if (isSupabaseConfigured()) {
        const { data: orgs } = await getSupabaseAdmin()
          .from('organization')
          .select('slug, updated_at')
          .limit(500);
        for (const o of orgs ?? []) {
          if (!o?.slug) continue;
          urls.push({
            loc: `${base}/s/${encodeURIComponent(o.slug)}`,
            changefreq: 'daily',
            priority: '0.8',
          });
        }
      }
    } catch {
      /* fallback to static root entry */
    }
    const xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls
        .map(
          (u) =>
            `  <url><loc>${u.loc}</loc><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`,
        )
        .join('\n') +
      '\n</urlset>\n';
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(xml);
  });

  app.use(apiRouter);
  app.use(errorHandler);

  return app;
}