'use strict';
// Tiny dependency-free server: serves ./public and checks answers on the server,
// so no answer or reveal text is ever sent to the browser before it is earned.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const S = require('./private-config.js');

const PORT = parseInt(process.env.PORT, 10) || 8080;
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
const KEY = process.env.TOKEN_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 6 * 60 * 60 * 1000;
const STEPS = S.quiz.length; // token step: 0 after login, +1 per answered question

// ---------- helpers ----------
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
const sha = (s) => crypto.createHash('sha256').update(norm(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
const hmac = (s) => crypto.createHmac('sha256', KEY).update(s).digest('hex');

function sign(step) {
  const p = step + '.' + (Date.now() + TOKEN_TTL_MS);
  return p + '.' + hmac(p);
}
function verify(token) {
  if (typeof token !== 'string') return -1;
  const parts = token.split('.');
  if (parts.length !== 3) return -1;
  const p = parts[0] + '.' + parts[1];
  const a = Buffer.from(parts[2]);
  const b = Buffer.from(hmac(p));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return -1;
  if (Number(parts[1]) < Date.now()) return -1;
  const step = parseInt(parts[0], 10);
  return Number.isInteger(step) ? step : -1;
}

// Failed-attempt limiter per client: 10 failures per 10 minutes.
const fails = new Map();
const WINDOW_MS = 10 * 60 * 1000, MAX_FAILS = 10;
function clientIp(req) {
  if (TRUST_PROXY) {
    const xff = req.headers['x-forwarded-for'];
    if (xff) return String(xff).split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}
function blocked(ip) {
  const e = fails.get(ip);
  return !!e && e.reset > Date.now() && e.count >= MAX_FAILS;
}
function recordFail(ip) {
  const now = Date.now();
  const e = fails.get(ip);
  if (!e || e.reset <= now) fails.set(ip, { count: 1, reset: now + WINDOW_MS });
  else e.count++;
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of fails) if (v.reset <= now) fails.delete(k);
}, 60 * 1000).unref();

function baseHeaders(extra) {
  return Object.assign({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
    'Content-Security-Policy':
      "default-src 'self'; style-src 'self' https://fonts.googleapis.com; " +
      "font-src https://fonts.gstatic.com; img-src 'self' data:; script-src 'self'; " +
      "connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
  }, extra);
}
function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, baseHeaders({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body)
  }));
  res.end(body);
}
function readJson(req) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 2048) { req.destroy(); resolve(null); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (e) { resolve(null); }
    });
    req.on('error', () => resolve(null));
  });
}

// ---------- API ----------
const routes = {
  '/api/login': (body, ip) => {
    if (typeof body.user !== 'string' || typeof body.pass !== 'string') return [400, { ok: false }];
    // Evaluate both so timing does not reveal which field was wrong.
    const u = same(body.user, S.login.username);
    const p = same(body.pass, S.login.password);
    if (u && p) return [200, { ok: true, token: sign(0) }];
    recordFail(ip);
    return [200, { ok: false }];
  },

  '/api/answer': (body) => {
    const step = verify(body.token);
    const q = body.q, choice = body.choice;
    if (step < 0) return [401, { ok: false }];
    if (!Number.isInteger(q) || q < 0 || q >= STEPS || !Number.isInteger(choice)) return [400, { ok: false }];
    if (step < q) return [403, { ok: false }]; // cannot skip ahead
    const item = S.quiz[q];
    const correct = choice === item.answer;
    const out = {
      ok: true,
      correct,
      answerIndex: item.answer,
      message: correct ? item.rightMsg : item.wrongMsg,
      note: correct ? '' : (item.wrongNote || ''),
      token: sign(Math.max(step, q + 1))
    };
    if (q === STEPS - 1) {
      out.seat = { title: S.seat.title, formula: S.seat.formula, instructions: S.seat.instructions };
    }
    return [200, out];
  },

  '/api/seat': (body, ip) => {
    const step = verify(body.token);
    if (step < 0) return [401, { ok: false }];
    if (step < STEPS) return [403, { ok: false }]; // quiz not finished
    if (typeof body.value !== 'string') return [400, { ok: false }];
    if (same(body.value, S.seat.answer)) {
      return [200, { ok: true, found: S.seat.foundMessage, final: S.final }];
    }
    recordFail(ip);
    return [200, { ok: false, message: S.seat.wrongMessage }];
  }
};
const GUARDED = new Set(['/api/login', '/api/seat']);

// ---------- static files ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};
function serveStatic(req, res, urlPath) {
  let rel;
  try { rel = decodeURIComponent(urlPath); } catch (e) { rel = null; }
  if (rel === null || rel.indexOf('\0') !== -1) return notFound(res);
  if (rel === '/') rel = '/index.html';
  const full = path.join(PUBLIC_DIR, rel);
  if (!full.startsWith(PUBLIC_DIR + path.sep) || path.basename(full).startsWith('.')) return notFound(res);
  fs.stat(full, (err, st) => {
    if (err || !st.isFile()) return notFound(res);
    const ext = path.extname(full).toLowerCase();
    const type = MIME[ext];
    if (!type) return notFound(res);
    const isImage = type.startsWith('image/');
    res.writeHead(200, baseHeaders({
      'Content-Type': type,
      'Content-Length': st.size,
      'Cache-Control': isImage ? 'public, max-age=604800' : 'no-cache'
    }));
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(full).pipe(res);
  });
}
function notFound(res) {
  res.writeHead(404, baseHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }));
  res.end('Not found');
}

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('ok');
  }
  if (urlPath.startsWith('/api/')) {
    const handler = routes[urlPath];
    if (!handler || req.method !== 'POST') return sendJson(res, 404, { ok: false });
    const ip = clientIp(req);
    if (GUARDED.has(urlPath) && blocked(ip)) return sendJson(res, 429, { ok: false });
    const body = await readJson(req);
    if (!body || typeof body !== 'object') return sendJson(res, 400, { ok: false });
    const [status, out] = handler(body, ip);
    return sendJson(res, status, out);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, baseHeaders({ Allow: 'GET, HEAD' }));
    return res.end();
  }
  serveStatic(req, res, urlPath);
});

server.listen(PORT, () => console.log('Secret Santa listening on port ' + PORT));
