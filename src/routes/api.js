const express = require('express');
const rateLimit = require('express-rate-limit');
const apiKey = require('../middleware/apiKey');
const T = require('../tokens');
const { db } = require('../db');

const router = express.Router();
router.use(express.json({ limit: '4kb' }));
router.use(rateLimit({
  windowMs: 60 * 1000, max: 120, standardHeaders: true, legacyHeaders: false,
  handler: (req, res) => res.status(429).set('Retry-After', '30')
    .json({ error: 'rate_limited', message: 'Too many requests.' }),
}));
router.use(apiKey);

const bad = (res, msg) => res.status(400).json({ error: 'invalid_request', message: msg });
const UID_RE = /^[0-9]{1,20}$/;

router.post('/tokens', (req, res) => {
  const uid = String((req.body && req.body.telegram_user_id) || '');
  if (!UID_RE.test(uid)) return bad(res, 'telegram_user_id must be digits.');
  const r = T.create(uid, req.body.ttl_minutes);
  if (r.error) return res.status(429).set('Retry-After', '600')
    .json({ error: 'rate_limited', message: 'Too many tokens for this user.' });
  const row = r.row;
  res.status(201).json({
    token: row.token,
    telegram_user_id: row.telegram_user_id,
    status: row.status,
    created_at: T.iso(row.created_at),
    expires_at: T.iso(row.expires_at),
    steps_total: row.steps_total,
    min_seconds: row.min_seconds,
  });
});

router.get('/tokens/:token', (req, res) => {
  const row = T.load(req.params.token);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Unknown token.' });
  const uid = String(req.query.telegram_user_id || '');
  if (!UID_RE.test(uid)) return bad(res, 'telegram_user_id is required.');
  if (uid !== row.telegram_user_id) return res.status(403).json({ error: 'user_mismatch', message: 'Token belongs to another user.' });
  res.json(T.publicView(row));
});

// Optional: the bot can mark a completed token as used.
router.post('/tokens/:token/consume', (req, res) => {
  const row = T.load(req.params.token);
  if (!row) return res.status(404).json({ error: 'not_found', message: 'Unknown token.' });
  const uid = String((req.body && req.body.telegram_user_id) || '');
  if (uid !== row.telegram_user_id) return res.status(403).json({ error: 'user_mismatch', message: 'Token belongs to another user.' });
  if (row.status !== 'completed') return res.status(409).json({ error: 'not_completed', message: 'Token is not completed.' });
  const r = db.prepare('UPDATE tokens SET consumed_at=? WHERE token=? AND consumed_at IS NULL').run(Date.now(), row.token);
  if (r.changes !== 1) return res.status(409).json({ error: 'already_consumed', message: 'Token was already consumed.' });
  res.json({ ok: true });
});

router.use((req, res) => res.status(404).json({ error: 'not_found', message: 'Unknown endpoint.' }));

module.exports = router;
