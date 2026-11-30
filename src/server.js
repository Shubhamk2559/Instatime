require('dotenv').config();
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const { getSetting } = require('./db');

const app = express();
app.set('trust proxy', 1);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.disable('x-powered-by');

const ADS = ['https://pagead2.googlesyndication.com', 'https://*.googlesyndication.com', 'https://*.google.com',
  'https://*.doubleclick.net', 'https://*.adtrafficquality.google', 'https://*.googleadservices.com'];
app.use(helmet({
  crossOriginEmbedderPolicy: false,
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", ...ADS],
      frameSrc: ["'self'", ...ADS],
      imgSrc: ["'self'", 'data:', 'https:'],
      connectSrc: ["'self'", ...ADS],
      styleSrc: ["'self'", "'unsafe-inline'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
  },
}));
app.use(compression());
app.use(express.static(path.join(__dirname, '..', 'public'), { maxAge: '7d' }));

// values every view needs
app.use((req, res, next) => {
  const site = process.env.SITE_URL || 'https://instatime.online';
  res.locals.site = {
    url: site.replace(/\/$/, ''),
    name: process.env.SITE_NAME || 'InstaTime',
    tagline: getSetting('site_tagline', process.env.SITE_TAGLINE || ''),
    email: process.env.CONTACT_EMAIL || '',
    adClient: getSetting('adsense_client', process.env.ADSENSE_CLIENT || ''),
    slots: {
      header: getSetting('slot_header'), 'in-article': getSetting('slot_in-article'),
      sidebar: getSetting('slot_sidebar'), footer: getSetting('slot_footer'),
    },
  };
  res.locals.canonical = res.locals.site.url + req.path;
  res.locals.noindex = false;
  res.locals.ads = true;
  next();
});

app.use('/api', require('./routes/api'));
app.use('/verify', require('./routes/verify'));
app.use('/', require('./routes/seo'));
app.use('/', require('./routes/pages'));
app.use('/', require('./routes/blog'));

app.use((req, res) => res.status(404).render('404', { title: 'Page not found', noindex: true }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('404', { title: 'Something went wrong', noindex: true });
});

// Housekeeping: verification tokens are kept 7 days (stats/debugging), then deleted.
const { db } = require('./db');
const cleanup = () => db.prepare('DELETE FROM tokens WHERE created_at < ?').run(Date.now() - 7 * 86400 * 1000);
cleanup();
setInterval(cleanup, 6 * 3600 * 1000).unref();

const port = parseInt(process.env.PORT, 10) || 3000;
app.listen(port, '127.0.0.1', () => console.log(`InstaTime running on 127.0.0.1:${port}`));
