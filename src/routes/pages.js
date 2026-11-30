const express = require('express');
const rateLimit = require('express-rate-limit');
const { db } = require('../db');
const router = express.Router();

const PAGES = {
  about: 'About us',
  'privacy-policy': 'Privacy policy',
  terms: 'Terms and conditions',
  disclaimer: 'Disclaimer',
};
Object.entries(PAGES).forEach(([slug, title]) => {
  router.get('/' + slug, (req, res) => res.render('pages/' + slug, { title, description: `${title} of ${res.locals.site.name}.` }));
});

router.get('/contact', (req, res) => res.render('pages/contact', { title: 'Contact us', description: 'Send us a message.', sent: req.query.sent === '1', error: '' }));

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false });
router.post('/contact', limiter, express.urlencoded({ extended: false, limit: '10kb' }), (req, res) => {
  const b = req.body || {};
  const name = String(b.name || '').trim().slice(0, 80);
  const email = String(b.email || '').trim().slice(0, 120);
  const subject = String(b.subject || '').trim().slice(0, 120);
  const body = String(b.message || '').trim().slice(0, 3000);
  if (b.website) return res.redirect('/contact?sent=1');           // honeypot field, bots fill it
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || body.length < 10) {
    return res.status(400).render('pages/contact', { title: 'Contact us', description: '', sent: false, error: 'Please fill in your name, a valid email and a message of at least 10 characters.' });
  }
  db.prepare('INSERT INTO messages(name,email,subject,body) VALUES(?,?,?,?)').run(name, email, subject, body);
  res.redirect('/contact?sent=1');
});

module.exports = router;
