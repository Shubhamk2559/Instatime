// All token rules live here so the API and the /verify pages cannot disagree.
const crypto = require('crypto');
const { db } = require('./db');

const cfg = () => ({
  ttlMin: Math.min(Math.max(parseInt(process.env.TOKEN_TTL_MINUTES, 10) || 30, 5), 120),
  steps: Math.min(Math.max(parseInt(process.env.VERIFY_STEPS, 10) || 3, 1), 6),
  minSeconds: Math.max(parseInt(process.env.VERIFY_MIN_SECONDS, 10) || 45, 10),
  perHour: parseInt(process.env.MAX_TOKENS_PER_USER_HOUR, 10) || 10,
});

const TOKEN_RE = /^[A-Za-z0-9_-]{16,128}$/;
const iso = (ms) => (ms ? new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z') : null);

function load(token) {
  if (!TOKEN_RE.test(token || '')) return null;
  const row = db.prepare('SELECT * FROM tokens WHERE token = ?').get(token);
  if (!row) return null;
  if (row.status === 'pending' && Date.now() > row.expires_at) {
    db.prepare("UPDATE tokens SET status='expired' WHERE token=? AND status='pending'").run(token);
    row.status = 'expired';
  }
  return row;
}

function create(userId, ttlMinutes) {
  const c = cfg();
  const since = Date.now() - 3600 * 1000;
  const n = db.prepare('SELECT COUNT(*) c FROM tokens WHERE telegram_user_id=? AND created_at>?').get(userId, since).c;
  if (n >= c.perHour) return { error: 'rate_limited' };
  const ttl = Math.min(Math.max(parseInt(ttlMinutes, 10) || c.ttlMin, 5), 120);
  const now = Date.now();
  const token = crypto.randomBytes(24).toString('base64url'); // 32 url-safe chars
  db.prepare(
    `INSERT INTO tokens(token, telegram_user_id, created_at, expires_at, steps_total, min_seconds)
     VALUES(?,?,?,?,?,?)`
  ).run(token, userId, now, now + ttl * 60000, c.steps, c.minSeconds);
  return { row: load(token) };
}

const stepSeconds = (row) => Math.max(Math.ceil(row.min_seconds / row.steps_total), 5);

// Called when a step page is shown: starts that step's timer once.
function startStep(row) {
  if (row.step_started_at == null) {
    const now = Date.now();
    db.prepare('UPDATE tokens SET step_started_at=? WHERE token=? AND step_started_at IS NULL').run(now, row.token);
    row = load(row.token);
  }
  return row;
}

function secondsLeft(row) {
  if (row.step_started_at == null) return stepSeconds(row);
  return Math.max(0, Math.ceil((row.step_started_at + stepSeconds(row) * 1000 - Date.now()) / 1000));
}

// Server-side advance. Never trusts the browser's countdown.
function advance(row) {
  if (row.status !== 'pending') return { ok: false, reason: row.status };
  if (row.step_started_at == null || secondsLeft(row) > 0) return { ok: false, reason: 'too_early' };
  const next = row.steps_completed + 1;
  const last = next >= row.steps_total;
  if (last && Date.now() - row.created_at < row.min_seconds * 1000) return { ok: false, reason: 'too_early' };
  // Conditional update: the same step cannot be advanced twice (double clicks, two tabs).
  const r = db.prepare(
    `UPDATE tokens SET steps_completed=?, step_started_at=NULL,
       status=CASE WHEN ?=1 THEN 'completed' ELSE status END,
       completed_at=CASE WHEN ?=1 THEN ? ELSE completed_at END
     WHERE token=? AND status='pending' AND steps_completed=?`
  ).run(next, last ? 1 : 0, last ? 1 : 0, Date.now(), row.token, row.steps_completed);
  return r.changes === 1 ? { ok: true, done: last } : { ok: false, reason: 'conflict' };
}

function publicView(row) {
  return {
    token: row.token,
    telegram_user_id: row.telegram_user_id,
    status: row.status,
    steps_completed: row.steps_completed,
    steps_total: row.steps_total,
    created_at: iso(row.created_at),
    expires_at: iso(row.expires_at),
    completed_at: iso(row.completed_at),
  };
}

module.exports = { cfg, load, create, startStep, secondsLeft, advance, publicView, stepSeconds, iso, TOKEN_RE };
