const crypto = require('crypto');

module.exports = function apiKey(req, res, next) {
  const expected = process.env.BOT_API_KEY || '';
  const got = req.get('X-API-Key') || '';
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  const ok = expected.length >= 16 && a.length === b.length && crypto.timingSafeEqual(a, b);
  if (!ok) {
    return res.status(401).json({ error: 'unauthorized', message: 'Missing or invalid API key.' });
  }
  next();
};
