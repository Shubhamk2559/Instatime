const express = require('express');
const { db, getSetting } = require('../db');
const router = express.Router();

const esc = (s) => String(s).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c]));

router.get('/robots.txt', (req, res) => {
  const site = res.locals.site.url;
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /verify/\nDisallow: /api/\nDisallow: /admin\nDisallow: /search\n\nSitemap: ${site}/sitemap.xml\n`);
});

router.get('/ads.txt', (req, res) => {
  const client = (getSetting('adsense_client', process.env.ADSENSE_CLIENT || '')).replace(/^ca-/, '');
  res.type('text/plain').send(client ? `google.com, ${client}, DIRECT, f08c47fec0942fa0\n` : '# AdSense publisher ID not set yet\n');
});

router.get('/sitemap.xml', (req, res) => {
  const site = res.locals.site.url;
  const urls = [{ loc: site + '/' }];
  ['about', 'contact', 'privacy-policy', 'terms', 'disclaimer'].forEach((p) => urls.push({ loc: `${site}/${p}` }));
  db.prepare('SELECT slug FROM categories').all().forEach((c) => urls.push({ loc: `${site}/category/${c.slug}` }));
  db.prepare("SELECT slug, updated_at FROM posts WHERE status='published' ORDER BY created_at DESC").all()
    .forEach((p) => urls.push({ loc: `${site}/${p.slug}`, mod: p.updated_at.slice(0, 10) }));
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.map((u) => `<url><loc>${esc(u.loc)}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ''}</url>`).join('\n') + '\n</urlset>';
  res.type('application/xml').send(xml);
});

module.exports = router;
