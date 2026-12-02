import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const PLANS = {
  weekly: { id: 'weekly', label: 'Weekly', amount: 50, days: 7, credits: 30, note: '7 days' },
  biweekly: { id: 'biweekly', label: 'Biweekly', amount: 90, days: 14, credits: 60, note: '14 days' },
  monthly: { id: 'monthly', label: 'Monthly', amount: 150, days: 31, credits: 140, note: '31 days' },
  quarterly: { id: 'quarterly', label: 'Quarterly', amount: 400, days: 91, credits: 400, note: '91 days' },
  lifetime: { id: 'lifetime', label: 'Lifetime', amount: 900, days: null, credits: null, note: 'no expiry' },
};

const LICENSE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SESSION_DAYS = 30;

function nowIso() {
  return new Date().toISOString();
}

function addDays(iso, days) {
  if (days == null) return null;
  const base = iso ? new Date(iso) : new Date();
  base.setTime(Math.max(Date.now(), base.getTime()) + days * 86400000);
  return base.toISOString();
}

function newLicenseKey() {
  const bytes = randomBytes(16);
  const chars = [...bytes].map((b) => LICENSE_ALPHABET[b % LICENSE_ALPHABET.length]).join('');
  return `RBC-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}-${chars.slice(12, 16)}`;
}

function newSessionToken() {
  return randomBytes(32).toString('base64url');
}

function cookieValue(request, name) {
  const header = request.headers.cookie || '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}

function setCookie(reply, config, name, value, maxAge = SESSION_DAYS * 86400) {
  const secure = String(config.publicBaseUrl || '').startsWith('https://') ? '; Secure' : '';
  reply.header('set-cookie', `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`);
}

function clearCookie(reply, config, name) {
  setCookie(reply, config, name, '', 0);
}

export function openPortalDatabase(path) {
  const memory = path === ':memory:';
  const file = memory ? ':memory:' : resolve(path);
  if (!memory) mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL DEFAULT '',
      name TEXT NOT NULL DEFAULT '',
      picture TEXT NOT NULL DEFAULT '',
      google_sub TEXT,
      telegram_id TEXT,
      created_at TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS users_google_idx ON users(google_sub) WHERE google_sub IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS users_telegram_idx ON users(telegram_id) WHERE telegram_id IS NOT NULL;
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan TEXT NOT NULL,
      amount REAL NOT NULL,
      currency TEXT NOT NULL DEFAULT 'USD',
      status TEXT NOT NULL DEFAULT 'pending',
      invoice_id TEXT,
      checkout_link TEXT,
      created_at TEXT NOT NULL,
      paid_at TEXT
    );
    CREATE INDEX IF NOT EXISTS orders_user_idx ON orders(user_id, created_at);
    CREATE UNIQUE INDEX IF NOT EXISTS orders_invoice_idx ON orders(invoice_id) WHERE invoice_id IS NOT NULL;
    CREATE TABLE IF NOT EXISTS licenses (
      key TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      plan TEXT NOT NULL,
      order_id TEXT,
      starts_at TEXT NOT NULL,
      expires_at TEXT,
      credits INTEGER,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS licenses_user_idx ON licenses(user_id, created_at);
  `);
  return db;
}

export function createPortal({ db, config, tenants, logger = console }) {
  const googleStates = new Map();

  function planList() {
    return Object.values(PLANS).map(({ id, label, amount, days, credits, note }) => ({ id, label, amount, days, credits, note }));
  }

  function userById(id) {
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id) || null;
  }

  function licenseForUser(userId) {
    return db.prepare(`SELECT * FROM licenses WHERE user_id = ? ORDER BY created_at DESC LIMIT 1`).get(userId) || null;
  }

  function licenseActive(license) {
    if (!license) return false;
    if (!license.expires_at) return true;
    return new Date(license.expires_at).getTime() > Date.now();
  }

  function userFromSession(token) {
    if (!token) return null;
    const row = db.prepare(`SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token = ? AND s.expires_at > ?`).get(token, nowIso());
    return row || null;
  }

  function userFromLicense(key) {
    const normalized = String(key || '').trim().toUpperCase();
    if (!normalized) return null;
    const row = db.prepare(`SELECT u.* FROM licenses l JOIN users u ON u.id = l.user_id
      WHERE l.key = ?`).get(normalized);
    return row || null;
  }

  function createSession(userId) {
    const token = newSessionToken();
    const created = nowIso();
    const expires = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
    db.prepare('INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .run(token, userId, created, expires);
    return token;
  }

  function findUser({ googleSub, telegramId, email }) {
    if (googleSub) {
      const row = db.prepare('SELECT * FROM users WHERE google_sub = ?').get(googleSub);
      if (row) return row;
    }
    if (telegramId) {
      const row = db.prepare('SELECT * FROM users WHERE telegram_id = ?').get(telegramId);
      if (row) return row;
    }
    if (email) {
      const row = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email);
      if (row) return row;
    }
    return null;
  }

  function upsertUser({ email = '', name = '', picture = '', googleSub = null, telegramId = null }) {
    const existing = findUser({ googleSub, telegramId, email });
    const cleanEmail = String(email || '').trim();
    const cleanName = String(name || '').trim();
    const cleanPicture = String(picture || '').trim();
    if (existing) {
      db.prepare(`UPDATE users SET email = CASE WHEN ? <> '' THEN ? ELSE email END,
        name = CASE WHEN ? <> '' THEN ? ELSE name END,
        picture = CASE WHEN ? <> '' THEN ? ELSE picture END,
        google_sub = COALESCE(google_sub, ?), telegram_id = COALESCE(telegram_id, ?)
        WHERE id = ?`)
        .run(cleanEmail, cleanEmail, cleanName, cleanName, cleanPicture, cleanPicture, googleSub, telegramId, existing.id);
      return userById(existing.id);
    }
    const id = randomUUID();
    db.prepare(`INSERT INTO users (id, email, name, picture, google_sub, telegram_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)`)
      .run(id, cleanEmail, cleanName, cleanPicture, googleSub, telegramId, nowIso());
    return userById(id);
  }

  function ensureLicense(user, planId, orderId = null) {
    const plan = PLANS[planId];
    if (!plan) throw Object.assign(new Error('Unknown plan'), { statusCode: 400 });
    const current = licenseForUser(user.id);
    if (current && licenseActive(current)) {
      const startsAt = current.starts_at || nowIso();
      const expiresAt = current.expires_at == null ? null : (plan.days == null ? null : addDays(current.expires_at || startsAt, plan.days));
      const credits = current.credits == null ? null : (plan.credits == null ? null : current.credits + plan.credits);
      db.prepare(`UPDATE licenses SET plan = ?, order_id = ?, expires_at = ?, credits = ? WHERE key = ?`)
        .run(plan.id, orderId, expiresAt, credits, current.key);
      tenants.ensure(user.id);
      return db.prepare('SELECT * FROM licenses WHERE key = ?').get(current.key);
    }
    const key = newLicenseKey();
    const startsAt = nowIso();
    const expiresAt = plan.days == null ? null : addDays(startsAt, plan.days);
    db.prepare(`INSERT INTO licenses (key, user_id, plan, order_id, starts_at, expires_at, credits, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(key, user.id, plan.id, orderId, startsAt, expiresAt, plan.credits, startsAt);
    tenants.ensure(user.id);
    return db.prepare('SELECT * FROM licenses WHERE key = ?').get(key);
  }

  function btcpayReady() {
    return Boolean(config.btcpayUrl && config.btcpayStoreId && config.btcpayApiKey);
  }

  async function btcpayRequest(path, options = {}) {
    const url = `${config.btcpayUrl}${path}`;
    const response = await fetch(url, {
      ...options,
      headers: {
        'content-type': 'application/json',
        authorization: `token ${config.btcpayApiKey}`,
        ...(options.headers || {}),
      },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = body?.message || body?.error || `${response.status} ${response.statusText}`;
      throw Object.assign(new Error(`BTCPay: ${message}`), { statusCode: 502 });
    }
    return body?.data || body;
  }

  async function createInvoice(order) {
    if (!btcpayReady()) throw Object.assign(new Error('Bitcoin checkout is not configured yet.'), { statusCode: 503 });
    const invoice = await btcpayRequest(`/api/v1/stores/${encodeURIComponent(config.btcpayStoreId)}/invoices`, {
      method: 'POST',
      body: JSON.stringify({
        amount: Number(order.amount).toFixed(2),
        currency: order.currency || 'USD',
        metadata: { orderId: order.id, userId: order.user_id, plan: order.plan },
        checkout: {
          redirectURL: `${config.publicBaseUrl}/?order=${encodeURIComponent(order.id)}`,
          redirectAutomatically: true,
          defaultLanguage: 'en',
        },
      }),
    });
    return invoice;
  }

  async function getInvoice(invoiceId) {
    if (!btcpayReady() || !invoiceId) return null;
    return btcpayRequest(`/api/v1/stores/${encodeURIComponent(config.btcpayStoreId)}/invoices/${encodeURIComponent(invoiceId)}`);
  }

  function orderById(id, userId) {
    return db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(id, userId) || null;
  }

  function markOrderPaid(order, invoice = null) {
    if (!order) return null;
    if (order.status !== 'paid') {
      db.prepare("UPDATE orders SET status = 'paid', paid_at = ?, invoice_id = COALESCE(invoice_id, ?) WHERE id = ?")
        .run(nowIso(), invoice?.id || order.invoice_id || null, order.id);
    }
    const fresh = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
    const user = userById(fresh.user_id);
    const license = ensureLicense(user, fresh.plan, fresh.id);
    return { order: fresh, license };
  }

  async function refreshOrder(order) {
    if (!order || order.status === 'paid') return order;
    if (!order.invoice_id) return order;
    try {
      const invoice = await getInvoice(order.invoice_id);
      if (invoice && ['Settled', 'Processing'].includes(invoice.status)) {
        markOrderPaid(order, invoice);
        return db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
      }
      if (invoice && ['Expired', 'Invalid'].includes(invoice.status)) {
        db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(String(invoice.status).toLowerCase(), order.id);
        return db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id);
      }
    } catch (error) {
      logger.warn?.(`[portal] invoice refresh failed: ${error.message}`);
    }
    return order;
  }

  function verifyWebhook(rawBody, signature) {
    if (!config.btcpayWebhookSecret) return true;
    if (!signature || !rawBody) return false;
    const expected = `sha256=${createHmac('sha256', config.btcpayWebhookSecret).update(rawBody).digest('hex')}`;
    const a = Buffer.from(expected);
    const b = Buffer.from(String(signature));
    return a.length === b.length && timingSafeEqual(a, b);
  }

  function publicUser(user) {
    if (!user) return null;
    return { id: user.id, email: user.email, name: user.name, picture: user.picture };
  }

  function licenseView(license) {
    if (!license) return null;
    return {
      key: license.key,
      plan: license.plan,
      active: licenseActive(license),
      startsAt: license.starts_at,
      expiresAt: license.expires_at,
      credits: license.credits,
    };
  }

  function redirectWithSession(reply, userId) {
    const session = createSession(userId);
    setCookie(reply, config, 'rbc_session', session);
    const license = licenseForUser(userId);
    return reply.redirect(license && licenseActive(license) ? `/?token=${encodeURIComponent(license.key)}` : '/?welcome=1');
  }

  function register(app) {
    app.get('/api/public/plans', async () => ({
      plans: planList(),
      google: Boolean(config.googleClientId && config.googleClientSecret),
      telegram: Boolean(config.telegramBotToken && config.telegramBotUsername),
      btcpay: btcpayReady(),
      demo: Boolean(config.portalDemo),
      telegramBot: config.telegramBotUsername || '',
    }));

    app.get('/api/public/me', async (request) => {
      const session = cookieValue(request, 'rbc_session');
      const user = userFromSession(session);
      if (!user) return { user: null, license: null, order: null };
      const license = licenseForUser(user.id);
      return { user: publicUser(user), license: licenseView(license) };
    });

    app.post('/api/public/checkout', async (request, reply) => {
      const session = cookieValue(request, 'rbc_session');
      const user = userFromSession(session);
      if (!user) return reply.code(401).send({ error: 'Sign in first' });
      const plan = PLANS[String(request.body?.plan || '')];
      if (!plan) return reply.code(400).send({ error: 'Unknown plan' });
      if (!btcpayReady() && !config.portalDemo) return reply.code(503).send({ error: 'Bitcoin checkout is not configured yet.' });
      const id = randomUUID();
      const order = {
        id, user_id: user.id, plan: plan.id, amount: plan.amount, currency: 'USD',
        status: 'pending', created_at: nowIso(),
      };
      db.prepare(`INSERT INTO orders (id, user_id, plan, amount, currency, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)`)
        .run(order.id, order.user_id, order.plan, order.amount, order.currency, order.status, order.created_at);
      if (config.portalDemo && !btcpayReady()) {
        const invoiceId = `demo-${order.id}`;
        db.prepare('UPDATE orders SET invoice_id = ? WHERE id = ?').run(invoiceId, order.id);
        markOrderPaid(order, { id: invoiceId });
        return { orderId: order.id, checkoutLink: `/?order=${encodeURIComponent(order.id)}` };
      }
      const invoice = await createInvoice(order);
      db.prepare('UPDATE orders SET invoice_id = ?, checkout_link = ? WHERE id = ?')
        .run(invoice.id, invoice.checkoutLink || '', order.id);
      return { orderId: order.id, checkoutLink: invoice.checkoutLink || '' };
    });

    app.get('/api/public/order/:id', async (request, reply) => {
      const session = cookieValue(request, 'rbc_session');
      const user = userFromSession(session);
      if (!user) return reply.code(401).send({ error: 'Sign in first' });
      let order = orderById(request.params.id, user.id);
      if (!order) return reply.code(404).send({ error: 'Order not found' });
      order = await refreshOrder(order);
      const license = order.status === 'paid' ? licenseForUser(user.id) : null;
      return { status: order.status, plan: order.plan, license: licenseView(license) };
    });

    app.post('/api/public/btcpay/webhook', async (request, reply) => {
      const signature = request.headers['btcpay-sig'] || request.headers['btcpay-sig'.toLowerCase()] || '';
      if (!verifyWebhook(request.rawBody, signature)) return reply.code(401).send({ error: 'Bad signature' });
      const body = request.body || {};
      const type = String(body.type || '');
      const invoiceId = String(body.invoiceId || body.data?.id || '');
      if (['InvoiceSettled', 'InvoiceProcessing'].includes(type) && invoiceId) {
        const order = db.prepare('SELECT * FROM orders WHERE invoice_id = ?').get(invoiceId);
        if (order) markOrderPaid(order, { id: invoiceId });
      }
      return { ok: true };
    });

    app.post('/api/auth/email', async (request, reply) => {
      const email = String(request.body?.email || '').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return reply.code(400).send({ error: 'Enter a valid email' });
      const user = upsertUser({ email, name: email.split('@')[0] });
      const session = createSession(user.id);
      setCookie(reply, config, 'rbc_session', session);
      const license = licenseForUser(user.id);
      return {
        token: license && licenseActive(license) ? license.key : '',
        user: publicUser(user),
        license: licenseView(license),
      };
    });

    app.post('/api/auth/license', async (request, reply) => {
      const key = String(request.body?.key || '').trim().toUpperCase();
      const user = userFromLicense(key);
      if (!user) return reply.code(404).send({ error: 'License not found' });
      const license = db.prepare('SELECT * FROM licenses WHERE key = ?').get(key);
      if (!licenseActive(license)) return reply.code(403).send({ error: 'License expired' });
      const session = createSession(user.id);
      setCookie(reply, config, 'rbc_session', session);
      return { token: key, user: publicUser(user), license: licenseView(license) };
    });

    app.get('/api/auth/google', async (request, reply) => {
      if (!config.googleClientId || !config.googleClientSecret) return reply.code(503).send({ error: 'Google login is not configured' });
      const state = randomBytes(24).toString('base64url');
      googleStates.set(state, Date.now() + 10 * 60 * 1000);
      const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
        client_id: config.googleClientId,
        redirect_uri: `${config.publicBaseUrl}/api/auth/google/callback`,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        prompt: 'select_account',
      }).toString();
      return reply.redirect(url);
    });

    app.get('/api/auth/google/callback', async (request, reply) => {
      const { code, state } = request.query || {};
      const expires = googleStates.get(String(state || ''));
      googleStates.delete(String(state || ''));
      if (!code || !expires || expires < Date.now()) return reply.redirect('/?auth=expired');
      try {
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code: String(code),
            client_id: config.googleClientId,
            client_secret: config.googleClientSecret,
            redirect_uri: `${config.publicBaseUrl}/api/auth/google/callback`,
            grant_type: 'authorization_code',
          }),
        });
        const token = await tokenRes.json().catch(() => ({}));
        if (!tokenRes.ok || !token.access_token) throw new Error(token.error_description || 'Google token exchange failed');
        const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { authorization: `Bearer ${token.access_token}` },
        });
        const profile = await profileRes.json().catch(() => ({}));
        if (!profileRes.ok || !profile.sub) throw new Error('Google profile unavailable');
        const user = upsertUser({
          email: profile.email,
          name: profile.name,
          picture: profile.picture,
          googleSub: String(profile.sub),
        });
        return redirectWithSession(reply, user.id);
      } catch (error) {
        logger.warn?.(`[portal] google login failed: ${error.message}`);
        return reply.redirect('/?auth=google-failed');
      }
    });

    app.get('/api/auth/telegram/callback', async (request, reply) => {
      if (!config.telegramBotToken) return reply.redirect('/?auth=telegram-missing');
      const query = { ...(request.query || {}) };
      const hash = String(query.hash || '');
      delete query.hash;
      const check = Object.keys(query).sort().map((key) => `${key}=${query[key]}`).join('\n');
      const secret = createHash('sha256').update(config.telegramBotToken).digest();
      const expected = createHmac('sha256', secret).update(check).digest('hex');
      const a = Buffer.from(expected);
      const b = Buffer.from(hash);
      const valid = a.length === b.length && timingSafeEqual(a, b);
      const fresh = Date.now() / 1000 - Number(query.auth_date || 0) < 86400;
      if (!valid || !fresh || !query.id) return reply.redirect('/?auth=telegram-failed');
      const user = upsertUser({
        name: [query.first_name, query.last_name].filter(Boolean).join(' '),
        picture: query.photo_url || '',
        telegramId: String(query.id),
      });
      return redirectWithSession(reply, user.id);
    });

    app.get('/api/auth/logout', async (request, reply) => {
      const session = cookieValue(request, 'rbc_session');
      if (session) db.prepare('DELETE FROM sessions WHERE token = ?').run(session);
      clearCookie(reply, config, 'rbc_session');
      return reply.redirect('/');
    });
  }

  return {
    register,
    plans: planList,
    sessionUser(request) {
      return userFromSession(cookieValue(request, 'rbc_session'));
    },
    userFromSession,
    userFromLicense,
    licenseForUser,
    licenseActive,
    licenseView,
    publicUser,
    createSession,
    setCookie,
    ensureLicense,
    markOrderPaid,
    btcpayReady,
    orderById,
  };
}
