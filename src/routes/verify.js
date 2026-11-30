const express = require('express');
const T = require('../tokens');
const { db } = require('../db');

const router = express.Router();

function render(res, view, data, status = 200) {
  res.status(status).set('Cache-Control', 'no-store').set('X-Robots-Tag', 'noindex, nofollow')
    .render('verify/' + view, { noindex: true, ads: false, ...data });
}
const INVALID = 'This verification link is not valid.';
const EXPIRED = 'This link has expired. Go back to Telegram and request a new one.';

// One published post is shown per step.
function readingFor(step) {
  const rows = db.prepare(
    "SELECT title, slug, excerpt, content FROM posts WHERE status='published' ORDER BY created_at DESC LIMIT 12"
  ).all();
  return rows.length ? rows[(step - 1) % rows.length] : null;
}

router.get('/:token', (req, res) => {
  const row = T.load(req.params.token);
  if (!row) return render(res, 'error', { msg: INVALID }, 404);
  if (row.status === 'completed') return render(res, 'done', { botUser: process.env.BOT_USERNAME || '' });
  if (row.status === 'expired') return render(res, 'error', { msg: EXPIRED }, 410);
  res.redirect(302, `/verify/${row.token}/step/${row.steps_completed + 1}`);
});

router.get('/:token/step/:n', (req, res) => {
  let row = T.load(req.params.token);
  if (!row) return render(res, 'error', { msg: INVALID }, 404);
  if (row.status === 'completed') return res.redirect(302, `/verify/${row.token}`);
  if (row.status === 'expired') return render(res, 'error', { msg: EXPIRED }, 410);
  const want = row.steps_completed + 1;
  if (parseInt(req.params.n, 10) !== want) return res.redirect(302, `/verify/${row.token}/step/${want}`);
  row = T.startStep(row);
  render(res, 'step', {
    token: row.token, step: want, total: row.steps_total,
    wait: T.secondsLeft(row), post: readingFor(want),
  });
});

router.post('/:token/next', express.urlencoded({ extended: false, limit: '1kb' }), (req, res) => {
  const row = T.load(req.params.token);
  if (!row) return render(res, 'error', { msg: INVALID }, 404);
  if (row.status === 'expired') return render(res, 'error', { msg: EXPIRED }, 410);
  T.advance(row);                                   // too early / conflict: simply show the current step again
  res.redirect(303, `/verify/${row.token}`);
});

module.exports = router;
