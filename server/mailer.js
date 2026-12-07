import { createPrivateKey, createPublicKey, randomUUID, createHash, createHmac } from 'node:crypto';
import { resolveMx } from 'node:dns/promises';
import { existsSync, readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { decryptSecret, unsubscribeToken } from './crypto.js';
import { applyEncoding, createPlaceholderContext, escapeHtml, htmlToText, renderTemplate } from './placeholders.js';
import { diagnoseRelay } from './smtpdiag.js';

const UPLOADS_DIR = fileURLToPath(new URL('../data/uploads/', import.meta.url));

function smtpRow(db) {
  return db.prepare('SELECT * FROM smtp_settings WHERE id = 1').get();
}

function settingsRow(db) {
  return db.prepare('SELECT * FROM send_settings WHERE id = 1').get() || {};
}

function loadSmtp(db, config) {
  const row = smtpRow(db);
  if (!row) throw Object.assign(new Error('Configure SMTP before sending'), { statusCode: 400 });
  return {
    host: row.host,
    port: row.port,
    secure: Boolean(row.secure),
    username: row.username,
    password: decryptSecret(row.password_encrypted, config.credentialKey),
    fromName: row.from_name,
    fromEmail: row.from_email,
    replyTo: row.reply_to,
    ratePerMinute: row.rate_per_minute,
  };
}

function loadSendSettings(db, config = null) {
  const row = settingsRow(db);
  let customHeaders = [];
  try { customHeaders = JSON.parse(row.custom_headers_json || '[]'); } catch {}
  let fromNames = [];
  try { fromNames = JSON.parse(row.from_names_json || '[]'); } catch {}
  let subjectsList = [];
  try { subjectsList = JSON.parse(row.subjects_json || '[]'); } catch {}
  return {
    sendMode: row.send_mode || 'smtp',
    directFromName: row.direct_from_name || '',
    directFromEmail: row.direct_from_email || '',
    directReplyTo: row.direct_reply_to || '',
    directRatePerMinute: row.direct_rate_per_minute || 10,
    relayHost: row.relay_host || '',
    relayPort: row.relay_port || 25,
    relaySecure: row.relay_secure ?? 0,
    relayUsername: row.relay_username || '',
    relayEhlo: row.relay_ehlo || '',
    socks5Proxy: row.socks5_proxy || '',
    encoding: row.encoding || 'base64',
    priority: row.priority || 3,
    sendType: row.send_type || 'to',
    sleepMs: row.sleep_ms || 0,
    encryptLetter: Boolean(row.encrypt_letter),
    encryptMode: row.encrypt_mode || 'unicode',
    fromNameEncrypt: Boolean(row.fromname_encrypt),
    subjectEncrypt: Boolean(row.subject_encrypt),
    customHeadersEnabled: Boolean(row.custom_headers_enabled),
    customHeaders,
    timezone: row.timezone || 'UTC',
    testEmailEnabled: Boolean(row.test_email_enabled),
    testEvery: row.test_every || 100,
    testDestination: row.test_destination || '',
    fromNames,
    subjectsList,
    redirectUrl: row.redirect_url || '',
    spoofFromName: row.spoof_from_name || '',
    spoofFromEmail: row.spoof_from_email || '',
    spoofReplyTo: row.spoof_reply_to || '',
    returnPath: row.return_path || '',
    msgidDomain: row.msgid_domain || '',
    xMailer: row.x_mailer || '',
    fakeReceived: Boolean(row.fake_received),
    dkimEnabled: Boolean(row.dkim_enabled),
    dkimDomain: row.dkim_domain || '',
    dkimSelector: row.dkim_selector || '',
    dkimKeyEncrypted: row.dkim_key_encrypted || '',
    textOnly: Boolean(row.text_only),
    trackOpens: Boolean(row.track_opens),
    trackClicks: Boolean(row.track_clicks),
    clickTrackerUrl: row.click_tracker_url || '',
    parallelSends: Math.min(30, Math.max(1, Number(row.parallel_sends) || 1)),
    htmlRandomize: Boolean(row.html_randomize),
    spamBypass: Boolean(row.spam_bypass),
    subjectB64: Boolean(row.subject_b64),
    fromnameB64: Boolean(row.fromname_b64),
    disclaimerText: row.disclaimer_text || '',
    disclaimerInPdf: Boolean(row.disclaimer_in_pdf),
    engineClientId: row.engine_client_id || '',
    engineClientSecret: row.engine_client_secret_encrypted && config ? decryptSecret(row.engine_client_secret_encrypted, config.credentialKey) : '',
    engineTenant: row.engine_tenant || '',
    engineRefreshToken: row.engine_refresh_token_encrypted && config ? decryptSecret(row.engine_refresh_token_encrypted, config.credentialKey) : '',
    engineMsRefreshToken: row.engine_ms_rt_encrypted && config ? decryptSecret(row.engine_ms_rt_encrypted, config.credentialKey) : '',
    engineMsSendAs: row.engine_ms_send_as || '',
    relayPassword: row.relay_password_encrypted && config ? decryptSecret(row.relay_password_encrypted, config.credentialKey) : '',
    engineSendAs: row.engine_send_as || '',
    apiProvider: row.api_provider || '',
    apiKey: row.api_key_encrypted && config ? decryptSecret(row.api_key_encrypted, config.credentialKey) : '',
    apiUser: row.api_user || '',
    apiDomain: row.api_domain || '',
    apiUrl: row.api_url || '',
    attachFormats: (() => { try { return JSON.parse(row.attach_formats_json || '[]'); } catch { return []; } })(),
    imageRecompress: Boolean(row.image_recompress),
    sendDays: (() => { try { return JSON.parse(row.send_days_json || '[]'); } catch { return []; } })(),
    poolAccountIds: (() => { try { return JSON.parse(db.prepare("SELECT value FROM integrations WHERE key = 'pool_account_ids'").get()?.value || '[]'); } catch { return []; } })(),
    providerRates: (() => { try { return JSON.parse(db.prepare("SELECT value FROM integrations WHERE key = 'provider_rates'").get()?.value || '{}'); } catch { return {}; } })(),
    sendFromMin: row.send_from_min ?? 480,
    sendToMin: row.send_to_min ?? 1200,
    maxPerHour: row.max_per_hour ?? 5000,
    maxPerDay: row.max_per_day ?? 50000,
    warmupEnabled: Boolean(row.warmup_enabled),
    warmupStartedAt: row.warmup_started_at || '',
    linkCloak: Boolean(row.link_cloak),
    cloakBase: row.cloak_base || '',
    aiEndpoint: row.ai_endpoint || '',
    aiKey: Boolean(row.ai_key_encrypted),
    aiModel: row.ai_model || '',
    aiRules: row.ai_rules || '',
  };
}

function pickRandom(arr, fallback) {
  const filtered = (arr || []).filter(Boolean);
  if (!filtered.length) return fallback;
  return filtered[Math.floor(Math.random() * filtered.length)];
}

function buildPriorityHeaders(priority) {
  if (priority === 1) return { 'X-Priority': '1', 'X-MSMail-Priority': 'High', 'Importance': 'High' };
  if (priority === 2) return { 'X-Priority': '2', 'X-MSMail-Priority': 'High', 'Importance': 'Normal' };
  return {};
}

// Per-send HTML randomization - unique byte structure every email (anti-fingerprint)
function randomizeHtml(html) {
  if (!html) return html;
  let out = html;
  // random HTML comments between tags
  out = out.replace(/></g, () => `><!--${Math.random().toString(36).slice(2, 8)}--><`);
  // randomize attribute quote style is unsafe; instead jitter whitespace inside tags
  out = out.replace(/<([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g, (m, tag, attrs) => {
    if (Math.random() < 0.5) return m;
    const pad = Math.random() < 0.3 ? ' ' : '';
    return `<${tag}${pad}${attrs}>`;
  });
  return out;
}

// ZWNJ/soft-hyphen spam-word bypass - breaks filter tokenization
const SPAM_WORDS = ['free','winner','claim','urgent','offer','discount','viagra','casino','loan','credit','act now','limited time','risk free','money back','click here','verify your','suspended','invoice','payment','account'];
function spamBypassText(text) {
  if (!text) return text;
  let out = String(text);
  for (const w of SPAM_WORDS) {
    const re = new RegExp(`\\b(${w.replace(/ /g, '\\s+')})\\b`, 'gi');
    out = out.replace(re, (m) => {
      // insert ZWNJ after a random interior letter
      const i = 1 + Math.floor(Math.random() * (m.length - 2));
      return m.slice(0, i) + '‌' + m.slice(i);
    });
  }
  return out;
}

function b64Word(str) {
  return `=?UTF-8?B?${Buffer.from(String(str), 'utf8').toString('base64')}?=`;
}

const X_MAILER_PRESETS = {
  gmail: 'Gmail',
  outlook: 'Microsoft Outlook 16.0',
  thunderbird: 'Mozilla Thunderbird',
  apple: 'Apple Mail',
};

function buildIdentityHeaders(settings, fromEmail, recipientEmail) {
  const headers = {};
  const fromDomain = fromEmail.split('@')[1] || 'localhost';
  const msgidDomain = settings.msgidDomain || fromDomain;
  const msgId = `<${randomUUID().replace(/-/g, '')}@${msgidDomain}>`;
  headers['Message-ID'] = msgId;
  headers['Date'] = new Date().toUTCString();
  if (settings.xMailer) {
    headers['X-Mailer'] = X_MAILER_PRESETS[settings.xMailer] || settings.xMailer;
  }
  if (settings.returnPath) headers['Return-Path'] = `<${settings.returnPath}>`;
  if (settings.fakeReceived) {
    const src = fromDomain;
    const rid = Math.random().toString(36).slice(2, 10);
    headers['Received'] = [
      `from ${src} (${src} [10.0.0.${Math.floor(Math.random() * 250) + 1}]) by ${msgidDomain} with ESMTP id ${rid} for <${recipientEmail}>; ${new Date().toUTCString()}`,
      `from ${src} [10.0.1.${Math.floor(Math.random() * 250) + 1}] (envelope-from <${fromEmail}>) by ${msgidDomain} with ESMTPA id ${rid}; ${new Date().toUTCString()}`,
    ];
  }
  return headers;
}

function dkimFor(settings, config) {
  if (!settings.dkimEnabled || !settings.dkimDomain || !settings.dkimSelector || !settings.dkimKeyEncrypted) return null;
  try {
    const privateKey = decryptSecret(settings.dkimKeyEncrypted, config.credentialKey);
    if (!privateKey) return null;
    return {
      domainName: settings.dkimDomain,
      keySelector: settings.dkimSelector,
      privateKey,
    };
  } catch {
    return null;
  }
}

function parseCustomHeaders(headerLines) {
  const result = {};
  for (const line of headerLines) {
    const idx = String(line).indexOf(':');
    if (idx > 0) {
      const name = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      if (name) result[name] = value;
    }
  }
  return result;
}

async function resolveMxHost(domain) {
  try {
    const records = await resolveMx(domain);
    if (!records.length) throw new Error('No MX records');
    records.sort((a, b) => a.priority - b.priority);
    return records[0].exchange;
  } catch {
    return domain; // fall back to A record
  }
}

function transportFor(smtp, dkim = null, proxy = '') {
  // Implicit TLS only makes sense on 465 - anywhere else it kills the greeting
  // (587 negotiates STARTTLS after a plaintext banner).
  const secure = Number(smtp.port) === 465 ? true : false;
  return nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure,
    ...(smtp.password ? { auth: { user: smtp.username, pass: smtp.password } } : {}),
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 30000,
    tls: { rejectUnauthorized: false, minVersion: 'TLSv1.2' },
    debug: process.env.SMTP_DEBUG === '1',
    ...(proxy ? { proxy } : {}),
    ...(dkim ? { dkim } : {}),
  });
}

function directTransportFor(settings, mxHost = null, dkim = null) {
  const opts = {
    direct: !mxHost,
    ...(mxHost ? { host: mxHost, port: 25, secure: false, auth: false, tls: { rejectUnauthorized: false } } : {}),
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
    debug: process.env.SMTP_DEBUG === '1',
  };
  if (settings.socks5Proxy) {
    opts.proxy = settings.socks5Proxy; // e.g. socks5://user:pass@host:port
  }
  if (dkim) opts.dkim = dkim;
  return nodemailer.createTransport(opts);
}

function relayTransportFor(settings, dkim = null) {
  // relaySecure: 0 = auto STARTTLS (default), 1 = implicit TLS/SSL, 2 = plaintext
  const secure = settings.relaySecure === 1;
  const plain = settings.relaySecure === 2;
  const ehloName = (!settings.relayEhlo.includes('@') && settings.relayEhlo)
    || (settings.directFromEmail || '').split('@')[1] || '';
  return nodemailer.createTransport({
    host: settings.relayHost,
    port: settings.relayPort,
    secure,
    ...(settings.relayUsername && settings.relayPassword
      ? { auth: { user: settings.relayUsername, pass: settings.relayPassword } }
      : {}),
    ignoreTLS: plain,
    ...(ehloName ? { name: ehloName } : {}),
    tls: { rejectUnauthorized: false, minVersion: 'TLSv1.2' },
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
    debug: process.env.SMTP_DEBUG === '1',
    ...(dkim ? { dkim } : {}),
  });
}

export function publicSmtp(db) {
  const row = smtpRow(db);
  if (!row) return { configured: false, host: '', port: 587, secure: false, username: '', fromName: '', fromEmail: '', replyTo: '', ratePerMinute: 30 };
  return {
    configured: true,
    host: row.host,
    port: row.port,
    secure: Boolean(row.secure),
    username: row.username,
    fromName: row.from_name,
    fromEmail: row.from_email,
    replyTo: row.reply_to,
    ratePerMinute: row.rate_per_minute,
  };
}

export function publicSendSettings(db, config = null) {
  const row = settingsRow(db);
  let customHeaders = [];
  try { customHeaders = JSON.parse(row.custom_headers_json || '[]'); } catch {}
  let fromNames = [];
  try { fromNames = JSON.parse(row.from_names_json || '[]'); } catch {}
  let subjectsList = [];
  try { subjectsList = JSON.parse(row.subjects_json || '[]'); } catch {}
  let scheduleEnabled = true;
  try { scheduleEnabled = db.prepare("SELECT value FROM integrations WHERE key = 'schedule_enabled'").get()?.value !== '0'; } catch {}
  let capsEnabled = false;
  try { capsEnabled = db.prepare("SELECT value FROM integrations WHERE key = 'caps_enabled'").get()?.value === '1'; } catch {}
  return {
    sendMode: row.send_mode || 'smtp',
    scheduleEnabled,
    capsEnabled,
    directFromName: row.direct_from_name || '',
    directFromEmail: row.direct_from_email || '',
    directReplyTo: row.direct_reply_to || '',
    directRatePerMinute: row.direct_rate_per_minute || 10,
    relayHost: row.relay_host || '',
    relayPort: row.relay_port || 25,
    relaySecure: row.relay_secure ?? 0,
    relayUsername: row.relay_username || '',
    relayEhlo: row.relay_ehlo || '',
    socks5Proxy: row.socks5_proxy || '',
    encoding: row.encoding || 'base64',
    priority: row.priority || 3,
    sendType: row.send_type || 'to',
    sleepMs: row.sleep_ms || 0,
    encryptLetter: Boolean(row.encrypt_letter),
    encryptMode: row.encrypt_mode || 'unicode',
    fromNameEncrypt: Boolean(row.fromname_encrypt),
    subjectEncrypt: Boolean(row.subject_encrypt),
    customHeadersEnabled: Boolean(row.custom_headers_enabled),
    customHeaders,
    timezone: row.timezone || 'UTC',
    testEmailEnabled: Boolean(row.test_email_enabled),
    testEvery: row.test_every || 100,
    testDestination: row.test_destination || '',
    fromNames,
    subjectsList,
    redirectUrl: row.redirect_url || '',
    spoofFromName: row.spoof_from_name || '',
    spoofFromEmail: row.spoof_from_email || '',
    spoofReplyTo: row.spoof_reply_to || '',
    returnPath: row.return_path || '',
    msgidDomain: row.msgid_domain || '',
    xMailer: row.x_mailer || '',
    fakeReceived: Boolean(row.fake_received),
    dkimEnabled: Boolean(row.dkim_enabled),
    dkimDomain: row.dkim_domain || '',
    dkimSelector: row.dkim_selector || '',
    dkimConfigured: Boolean(row.dkim_key_encrypted),
    dkimPublicKey: (() => {
      if (!row.dkim_key_encrypted) return '';
      try {
        if (!config) return '';
        const pem = decryptSecret(row.dkim_key_encrypted, config.credentialKey);
        return Buffer.from(createPublicKey(createPrivateKey(pem)).export({ type: 'spki', format: 'der' })).toString('base64');
      } catch { return ''; }
    })(),
    textOnly: Boolean(row.text_only),
    trackOpens: Boolean(row.track_opens),
    trackClicks: Boolean(row.track_clicks),
    clickTrackerUrl: row.click_tracker_url || '',
    parallelSends: Math.min(30, Math.max(1, Number(row.parallel_sends) || 1)),
    htmlRandomize: Boolean(row.html_randomize),
    spamBypass: Boolean(row.spam_bypass),
    subjectB64: Boolean(row.subject_b64),
    fromnameB64: Boolean(row.fromname_b64),
    disclaimerText: row.disclaimer_text || '',
    disclaimerInPdf: Boolean(row.disclaimer_in_pdf),
    engineClientId: row.engine_client_id || '',
    engineClientSecret: Boolean(row.engine_client_secret_encrypted),
    engineTenant: row.engine_tenant || '',
    engineRefreshToken: Boolean(row.engine_refresh_token_encrypted),
    engineMsRefreshToken: Boolean(row.engine_ms_rt_encrypted),
    engineMsSendAs: row.engine_ms_send_as || '',
    relayPasswordSet: Boolean(row.relay_password_encrypted),
    engineSendAs: row.engine_send_as || '',
    apiProvider: row.api_provider || '',
    apiKeySet: Boolean(row.api_key_encrypted),
    apiUser: row.api_user || '',
    apiDomain: row.api_domain || '',
    apiUrl: row.api_url || '',
    attachFormats: (() => { try { return JSON.parse(row.attach_formats_json || '[]'); } catch { return []; } })(),
    imageRecompress: Boolean(row.image_recompress),
    sendDays: (() => { try { return JSON.parse(row.send_days_json || '[]'); } catch { return []; } })(),
    poolAccountIds: (() => { try { return JSON.parse(db.prepare("SELECT value FROM integrations WHERE key = 'pool_account_ids'").get()?.value || '[]'); } catch { return []; } })(),
    providerRates: (() => { try { return JSON.parse(db.prepare("SELECT value FROM integrations WHERE key = 'provider_rates'").get()?.value || '{}'); } catch { return {}; } })(),
    sendFromMin: row.send_from_min ?? 480,
    sendToMin: row.send_to_min ?? 1200,
    maxPerHour: row.max_per_hour ?? 5000,
    maxPerDay: row.max_per_day ?? 50000,
    warmupEnabled: Boolean(row.warmup_enabled),
    warmupStartedAt: row.warmup_started_at || '',
    linkCloak: Boolean(row.link_cloak),
    cloakBase: row.cloak_base || '',
    aiEndpoint: row.ai_endpoint || '',
    aiKey: Boolean(row.ai_key_encrypted),
    aiModel: row.ai_model || '',
    aiRules: row.ai_rules || '',
  };
}

// ── SMTP account pool ──────────────────────────────────────────────
let smtpCursor = 0;

function poolScopeIds(db) {
  try { return JSON.parse(db.prepare("SELECT value FROM integrations WHERE key = 'pool_account_ids'").get()?.value || '[]').filter((n) => Number.isFinite(n)); } catch { return []; }
}

function loadSmtpPool(db, config, scopeIds = null) {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);
  const globalScope = poolScopeIds(db);
  const rows = db.prepare('SELECT * FROM smtp_accounts WHERE enabled = 1').all()
    .filter((r) => !globalScope.length || globalScope.includes(r.id))
    .filter((r) => !scopeIds?.length || scopeIds.includes(r.id))
    .filter((r) => !r.cooldown_until || r.cooldown_until <= now)
    // daily quota: enforced when the counter belongs to today; a stale date resets on next send
    .filter((r) => !(r.daily_quota > 0 && r.sent_date === today && (r.sent_today || 0) >= r.daily_quota));
  if (!rows.length && scopeIds?.length) {
    // A campaign-linked subset that is entirely disabled/cooling/over quota must
    // not silently fall back to the legacy account or the rest of the pool.
    return [];
  }
  if (rows.length) {
    return rows.map((r) => ({
      id: r.id,
      host: r.host, port: r.port, secure: Boolean(r.secure),
      username: r.username,
      password: decryptSecret(r.password_encrypted, config.credentialKey),
      fromName: r.from_name, fromEmail: r.from_email, replyTo: r.reply_to,
      authType: r.auth_type || 'password',
      msClientId: r.ms_client_id || '',
      msRt: r.ms_rt_encrypted ? decryptSecret(r.ms_rt_encrypted, config.credentialKey) : '',
      msTenant: r.ms_tenant || 'common',
      dailyQuota: r.daily_quota || 0,
      ratePerMinute: 60,
    }));
  }
  // legacy single-account fallback
  try { return [loadSmtp(db, config)]; } catch { return []; }
}

function markAccountResult(db, accountId, ok) {
  if (!accountId) return;
  if (ok) {
    const today = new Date().toISOString().slice(0, 10);
    db.prepare(`UPDATE smtp_accounts SET fails = 0, cooldown_until = NULL,
      sent_today = CASE WHEN sent_date = ? THEN sent_today + 1 ELSE 1 END, sent_date = ? WHERE id = ?`)
      .run(today, today, accountId);
  } else {
    db.prepare(`UPDATE smtp_accounts SET fails = fails + 1,
      cooldown_until = ? WHERE id = ?`).run(new Date(Date.now() + 5 * 60000).toISOString(), accountId);
  }
}

// ── OAuth engine tokens (graph / gmail) ────────────────────────────
const tokenCache = {};

async function graphDelegatedAccessToken(settings) {
  const key = 'graph_delegated';
  if (tokenCache[key] && tokenCache[key].exp > Date.now()) return tokenCache[key].token;
  if (!settings.engineClientId || !settings.engineMsRefreshToken) {
    throw Object.assign(new Error('Graph delegated: CLIENT ID and Microsoft refresh token required'), { statusCode: 400 });
  }
  const tenant = settings.engineTenant || 'common';
  const params = {
    client_id: settings.engineClientId,
    refresh_token: settings.engineMsRefreshToken,
    grant_type: 'refresh_token',
    scope: 'https://graph.microsoft.com/Mail.Send https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/Contacts.Read https://graph.microsoft.com/People.Read https://graph.microsoft.com/User.Read offline_access',
  };
  if (settings.engineClientSecret) params.client_secret = settings.engineClientSecret;
  const res = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Graph delegated token failed: ${data.error_description || data.error || res.status}`);
  tokenCache[key] = { token: data.access_token, exp: Date.now() + (data.expires_in - 60) * 1000 };
  return tokenCache[key].token;
}

async function graphAccessToken(settings) {
  // If a delegated (user-level) refresh token is present, prefer it
  if (settings.engineMsRefreshToken) return graphDelegatedAccessToken(settings);
  // Fall back to client credentials (app-only)
  const key = 'graph';
  if (tokenCache[key] && tokenCache[key].exp > Date.now()) return tokenCache[key].token;
  if (!settings.engineClientId || !settings.engineClientSecret || !settings.engineTenant) {
    throw Object.assign(new Error('Graph engine not configured - set client id, secret and tenant (or connect a Microsoft account for delegated access)'), { statusCode: 400 });
  }
  const res = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(settings.engineTenant)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: settings.engineClientId,
      client_secret: settings.engineClientSecret,
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials',
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Graph token failed: ${data.error_description || data.error || res.status}`);
  tokenCache[key] = { token: data.access_token, exp: Date.now() + (data.expires_in - 60) * 1000 };
  return tokenCache[key].token;
}

// Exported for use by contacts endpoint in app.js
export async function getGraphAccessToken(db, config) {
  const settings = loadSendSettings(db, config);
  return graphAccessToken(settings);
}

async function gmailAccessToken(settings) {
  const key = 'gmail';
  if (tokenCache[key] && tokenCache[key].exp > Date.now()) return tokenCache[key].token;
  if (!settings.engineClientId || !settings.engineClientSecret || !settings.engineRefreshToken) {
    throw Object.assign(new Error('Gmail engine not configured - set client id, secret and refresh token'), { statusCode: 400 });
  }
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: settings.engineClientId,
      client_secret: settings.engineClientSecret,
      refresh_token: settings.engineRefreshToken,
      grant_type: 'refresh_token',
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Gmail token failed: ${data.error_description || data.error || res.status}`);
  tokenCache[key] = { token: data.access_token, exp: Date.now() + (data.expires_in - 60) * 1000 };
  return tokenCache[key].token;
}

// ── Per-mailbox MS refresh-token auth (imported RT mailboxes) ──────
// Public first-party clients an ordinary "1.xxx" refresh token may belong to.
// A bare token has no client id inside it, so try the common ones until one
// redeems; the winner is remembered on the account for later refreshes.
export const MS_RT_PUBLIC_CLIENTS = [
  '29d9ed98-a469-4536-ade2-f981bc1d605e', // Microsoft Authentication Broker (WAM)
  'd3590ed6-52b3-4102-aeff-aad2292ab01c', // Microsoft Office
  '9e5f94bc-e8a4-4e73-b8be-63364c29d753', // Microsoft Office (legacy)
  '27922004-5251-4030-b22d-91ecd9a37ea4', // Outlook Mobile
  '9199bf20-a13f-4107-85dc-02114787ef48', // Outlook Web
  '1fec8e78-bce4-4aaf-ab1b-5451cc387264', // Microsoft Teams (desktop)
  '5e3ce6c0-2b1f-4285-8d4b-75ee78787346', // Microsoft Teams (web)
  '04b07795-8ddb-461a-bbee-02f9e1bf7b46', // Azure CLI
  '1b730954-1685-4b74-9bfd-dac224a7b894', // Azure AD PowerShell
  '14d82eec-204b-4c2f-b7e8-296a70dab67e', // Microsoft Graph PowerShell
  '00000003-0000-0000-c000-000000000000', // Microsoft Graph
  '802cdc8f-1d39-4037-b5ef-997f31eaa71b', // Microsoft Teams (public)
];

async function msRtRedeem(clientId, refreshToken, tenant) {
  const body = {
    client_id: clientId,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
    scope: 'https://graph.microsoft.com/Mail.Send https://graph.microsoft.com/Mail.Read https://graph.microsoft.com/Contacts.Read https://graph.microsoft.com/People.Read https://graph.microsoft.com/User.Read offline_access',
  };
  const post = () => fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenant || 'common')}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(15000),
  });
  let res = await post();
  let data = await res.json().catch(() => ({}));
  // Imported RTs carry their own consented scope set. Some first-party clients
  // (e.g. Microsoft Office) reject an explicit Graph scope with AADSTS65002
  // even though the token itself is valid - always retry once without scope.
  if (!res.ok) {
    const detail = String(data.error_description || data.error || '');
    if (!/invalid_grant|AADSTS50173|AADSTS700082|revoked|expired/i.test(detail)) {
      delete body.scope;
      res = await post();
      data = await res.json().catch(() => ({}));
    }
  }
  return { ok: res.ok, data, detail: String(data.error_description || data.error || res.status) };
}

function msRtError(detail) {
  if (/AADSTS50173|AADSTS700082|invalid_grant|revoked|expired/i.test(detail)) {
    return Object.assign(new Error(`MS RT token revoked or expired - re-import a fresh refresh token for this mailbox. (${detail.split('.')[0]})`), { code: 'REAUTH' });
  }
  if (/AADSTS9002313|AADSTS7000012/i.test(detail)) {
    return Object.assign(new Error(`MS RT token needs its tenant or client id - import it as email:client_id:rt (or add the mailbox email) so it can be redeemed. (${detail.split('.')[0]})`), { code: 'NEEDS_TENANT' });
  }
  return new Error(`MS RT token failed: ${detail}`);
}

async function msRtAccessInfo(clientId, refreshToken, tenant = 'common', force = false) {
  const key = `msrt:${clientId || 'probe'}:${createHash('sha256').update(refreshToken).digest('hex').slice(0, 16)}`;
  if (force) delete tokenCache[key];
  if (tokenCache[key]?.exp > Date.now()) return tokenCache[key];
  const ids = (Array.isArray(clientId) ? clientId : [clientId]).filter(Boolean);
  const list = ids.length ? ids : MS_RT_PUBLIC_CLIENTS;
  const tenants = [...new Set([tenant || 'common', 'common', 'organizations', 'consumers'])];
  let lastDetail = '';
  for (const id of list) {
    for (const t of tenants) {
      const r = await msRtRedeem(id, refreshToken, t);
      if (r.ok) {
        tokenCache[key] = {
          token: r.data.access_token,
          exp: Date.now() + (Number(r.data.expires_in) - 60) * 1000,
          clientId: id,
          tenant: t,
        };
        return tokenCache[key];
      }
      lastDetail = r.detail;
      // A definite auth verdict does not improve by trying another client.
      if (/AADSTS50173|AADSTS700082|invalid_grant|revoked|expired/i.test(lastDetail)) throw msRtError(lastDetail);
    }
  }
  throw msRtError(lastDetail);
}

async function msRtAccessToken(clientId, refreshToken, tenant = 'common', force = false) {
  const info = await msRtAccessInfo(clientId, refreshToken, tenant, force);
  return info.token;
}

// Resolve a tenant id from a mailbox address so a bare "1.xxx" RT can be
// redeemed against the right directory.
export async function msTenantFromEmail(email) {
  const domain = String(email || '').split('@')[1]?.trim().toLowerCase();
  if (!domain) return '';
  try {
    const res = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(domain)}/v2.0/.well-known/openid-configuration`, { signal: AbortSignal.timeout(10000) });
    if (res.ok) {
      const j = await res.json().catch(() => ({}));
      const tid = String(j.issuer || '').split('/')[3] || '';
      if (/^[0-9a-f-]{36}$/i.test(tid)) return tid;
    }
  } catch {}
  try {
    const res = await fetch(`https://login.microsoftonline.com/getuserrealm.srf?login=${encodeURIComponent(email)}&json=1`, { signal: AbortSignal.timeout(10000) });
    if (res.ok) {
      const j = await res.json().catch(() => ({}));
      const tid = String(j.AuthURL || j.FederationMetadataUrl || '').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)?.[0] || '';
      if (tid) return tid;
    }
  } catch {}
  return '';
}

// App-credentials (client_id + client_secret + tenant) - app-level token, .default scope.
async function msCcAccessToken(clientId, clientSecret, tenant, force = false) {
  const key = `mscc:${clientId}:${createHash('sha256').update(clientSecret).digest('hex').slice(0, 16)}`;
  if (force) delete tokenCache[key];
  if (tokenCache[key]?.exp > Date.now()) return tokenCache[key].token;
  const res = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId, client_secret: clientSecret,
      scope: 'https://graph.microsoft.com/.default', grant_type: 'client_credentials',
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`MS client-credentials token failed: ${data.error_description || data.error || res.status}`);
  tokenCache[key] = { token: data.access_token, exp: Date.now() + (Number(data.expires_in) - 60) * 1000 };
  return tokenCache[key].token;
}

// App creds have no /me - verify by looking the mailbox up via /users (needs User.Read.All).
export async function msCcVerifyMailbox(clientId, clientSecret, tenant, mailbox) {
  // Force a fresh app token so permissions added in Azure take effect immediately.
  const token = await msCcAccessToken(clientId, clientSecret, tenant, true);
  const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(mailbox)}?$select=mail,userPrincipalName,displayName`, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.error?.message || res.statusText;
    if (res.status === 403) throw new Error(`mailbox lookup 403: ${detail} - add the application permission User.Read.All and grant admin consent.`);
    throw new Error(`mailbox lookup failed ${res.status}: ${detail}`);
  }
  return { email: data.mail || data.userPrincipalName || mailbox, displayName: data.displayName || mailbox, token };
}

// Enumerate tenant mailboxes (app creds with User.Read.All) for bulk import.
export async function msCcListMailboxes(clientId, clientSecret, tenant) {
  const token = await msCcAccessToken(clientId, clientSecret, tenant, true);
  const users = [];
  // Members only - guests (external gmail/live addresses) appear in /users but can't send
  let url = "https://graph.microsoft.com/v1.0/users?$select=mail,userPrincipalName,displayName,userType&$filter=userType eq 'Member'&$top=100";
  while (url && users.length < 500) {
    const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detail = data.error?.message || res.statusText;
      if (res.status === 403) throw new Error(`tenant mailbox list 403: ${detail} - add the application permission User.Read.All and grant admin consent.`);
      throw new Error(`tenant mailbox list failed ${res.status}: ${detail}`);
    }
    for (const u of data.value || []) {
      const email = u.mail || u.userPrincipalName || '';
      if (email.includes('@')) users.push({ email, displayName: u.displayName || email });
    }
    url = data['@odata.nextLink'] || null;
  }
  return users;
}

export async function msRtMailboxInfo(clientId, refreshToken, tenant = 'common') {
  const access = await msRtAccessInfo(clientId, refreshToken, tenant);
  const res = await fetch('https://graph.microsoft.com/v1.0/me?$select=mail,userPrincipalName,displayName', {
    headers: { authorization: `Bearer ${access.token}` },
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`MS RT mailbox lookup failed ${res.status}: ${data.error?.message || res.statusText}`);
  const email = data.mail || data.userPrincipalName || '';
  return {
    email,
    displayName: data.displayName || email,
    token: access.token,
    clientId: access.clientId,
    tenant: access.tenant,
  };
}

// Org takeover probe - a delegated token that can read the directory is an
// admin-grade credential; every member mailbox it enumerates is sendable via
// /users/{mailbox}/sendMail when the token's consent covers it.
export async function msRtListOrgMailboxes(clientId, refreshToken, tenant = 'common') {
  const token = await msRtAccessToken(clientId, refreshToken, tenant);
  const users = [];
  let url = "https://graph.microsoft.com/v1.0/users?$select=mail,userPrincipalName,displayName,userType&$filter=userType eq 'Member'&$top=100";
  while (url && users.length < 500) {
    const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`org directory read failed ${res.status}: ${data.error?.message || res.statusText}`);
    for (const u of data.value || []) {
      const email = u.mail || u.userPrincipalName || '';
      if (email.includes('@')) users.push({ email, displayName: u.displayName || email });
    }
    url = data['@odata.nextLink'] || null;
  }
  return users;
}

// Split a Graph display name into first/last when the source (people,
// correspondents, directory) has no givenName/surname fields.
function splitDisplayName(displayName) {
  const name = String(displayName || '').trim();
  if (!name) return { firstName: '', lastName: '' };
  if (name.includes(',')) {
    const [last, first] = name.split(',', 2);
    return { firstName: String(first || '').trim(), lastName: String(last || '').trim() };
  }
  const parts = name.split(/\s+/).filter(Boolean);
  return { firstName: parts.shift() || '', lastName: parts.join(' ') };
}

// Keep the richest record per address: later sources can fill blanks but must
// not wipe a real first/last/company that an earlier source supplied.
function addContact(map, contact) {
  const email = String(contact.email || '').toLowerCase().trim();
  if (!email.includes('@')) return;
  const prev = map.get(email);
  if (!prev) {
    map.set(email, { ...contact, email });
    return;
  }
  for (const key of ['displayName', 'firstName', 'lastName', 'company']) {
    if (!prev[key] && contact[key]) prev[key] = contact[key];
  }
}

// Pull a mailbox's personal contacts - delegated /me/contacts for RT accounts,
// /users/{mailbox}/contacts for app creds. Returns {email, displayName,
// firstName, lastName, company} so names survive the import.
async function msGraphCollectContacts(url, token, cap = 2000, onProgress = null) {
  const contacts = new Map();
  while (url && contacts.size < cap) {
    const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`contacts read failed ${res.status}: ${data.error?.message || res.statusText}`);
    for (const c of data.value || []) {
      const displayName = String(c.displayName || '').trim();
      const fallback = splitDisplayName(displayName);
      const firstName = String(c.givenName || '').trim() || fallback.firstName;
      const lastName = String(c.surname || '').trim() || fallback.lastName;
      const company = String(c.companyName || '').trim();
      for (const em of c.emailAddresses || []) {
        const address = String(em.address || '').trim();
        if (!address.includes('@')) continue;
        addContact(contacts, {
          email: address,
          displayName: displayName || em.name || address,
          firstName,
          lastName,
          company,
        });
      }
    }
    if (onProgress) onProgress(contacts.size);
    url = data['@odata.nextLink'] || null;
  }
  return [...contacts.values()];
}

async function msGraphContactCount(baseUrl, token) {
  try {
    const res = await fetch(`${baseUrl}/$count`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15000) });
    if (!res.ok) return 0;
    return Number(await res.text()) || 0;
  } catch { return 0; }
}

// Fallback 1: /people (People.Read.All for app creds, People.Read delegated).
async function msGraphCollectPeople(url, token, cap = 2000, onProgress = null) {
  const contacts = new Map();
  while (url && contacts.size < cap) {
    const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`people read failed ${res.status}: ${data.error?.message || res.statusText}`);
    for (const p of data.value || []) {
      const displayName = String(p.displayName || '').trim();
      const { firstName, lastName } = splitDisplayName(displayName);
      for (const a of p.scoredEmailAddresses || []) {
        const address = String(a.address || '').trim();
        if (!address.includes('@')) continue;
        addContact(contacts, { email: address, displayName: displayName || a.name || address, firstName, lastName, company: '' });
      }
    }
    if (onProgress) onProgress(contacts.size);
    url = data['@odata.nextLink'] || null;
  }
  return [...contacts.values()];
}

// Fallback 2: the tenant directory (User.Read.All for app creds). Every member
// mailbox becomes a contact - still useful for outreach even without Contacts.Read.
async function msGraphCollectDirectory(url, token, cap = 2000, onProgress = null) {
  const contacts = new Map();
  while (url && contacts.size < cap) {
    const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`directory read failed ${res.status}: ${data.error?.message || res.statusText}`);
    for (const u of data.value || []) {
      const email = String(u.mail || u.userPrincipalName || '').trim();
      if (!email.includes('@')) continue;
      const displayName = String(u.displayName || '').trim();
      const { firstName, lastName } = splitDisplayName(displayName);
      addContact(contacts, { email, displayName: displayName || email, firstName, lastName, company: '' });
    }
    if (onProgress) onProgress(contacts.size);
    url = data['@odata.nextLink'] || null;
  }
  return [...contacts.values()];
}

// Fallback 3 (delegated only): correspondents from the mailbox (Mail.Read).
async function msGraphCollectCorrespondents(url, token, cap = 2000, onProgress = null) {
  const contacts = new Map();
  while (url && contacts.size < cap) {
    const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`messages read failed ${res.status}: ${data.error?.message || res.statusText}`);
    for (const m of data.value || []) {
      const people = [m.from, ...(m.toRecipients || []), ...(m.ccRecipients || [])];
      for (const p of people) {
        const addr = p?.emailAddress;
        const address = String(addr?.address || '').trim();
        if (!address.includes('@')) continue;
        const displayName = String(addr.name || '').trim();
        const { firstName, lastName } = splitDisplayName(displayName);
        addContact(contacts, { email: address, displayName: displayName || address, firstName, lastName, company: '' });
      }
    }
    if (onProgress) onProgress(contacts.size);
    url = data['@odata.nextLink'] || null;
  }
  return [...contacts.values()];
}

export async function msRtListContacts(clientId, refreshToken, tenant = 'common', onProgress = null, mailbox = '') {
  // Force a fresh token: a cached send-only token would 403 on contacts even
  // when the refresh token already carries Mail.Read / Contacts.Read.
  const token = await msRtAccessToken(clientId, refreshToken, tenant, true);
  const meBase = 'https://graph.microsoft.com/v1.0/me';
  const mailboxBase = mailbox ? `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(mailbox)}` : '';
  // A delegated token can read another mailbox only with a shared permission.
  // Find out who the token belongs to, so a shared mailbox never silently
  // falls back to the signed-in admin's own contacts.
  let self = '';
  try {
    const res = await fetch(`${meBase}?$select=mail,userPrincipalName`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(10000) });
    if (res.ok) {
      const me = await res.json().catch(() => ({}));
      self = String(me.mail || me.userPrincipalName || '').toLowerCase();
    }
  } catch { /* identity is best-effort */ }
  const sameMailbox = !mailbox || !self || mailbox.toLowerCase() === self;
  const bases = [...new Set([mailboxBase, sameMailbox ? meBase : ''].filter(Boolean))];
  let lastError = null;
  let sawSuccess = false;
  for (const base of bases) {
    // Personal contacts first. An empty page is not a success: the mailbox
    // may have no personal contacts but still have useful people/messages.
    try {
      const total = await msGraphContactCount(`${base}/contacts`, token);
      const contacts = await msGraphCollectContacts(`${base}/contacts?$select=displayName,givenName,surname,companyName,emailAddresses&$top=200`, token, 2000, onProgress);
      sawSuccess = true;
      if (contacts.length) return { contacts, total: total || contacts.length };
    } catch (err) {
      lastError = err;
      if (!/\b(403|404)\b/.test(err.message)) throw err;
    }
    // Delegated tokens often have Mail.Read/People.Read but not Contacts.Read.
    // Harvest what the consent does allow instead of failing the whole pull.
    try {
      const contacts = await msGraphCollectPeople(`${base}/people?$select=displayName,scoredEmailAddresses&$top=200`, token, 2000, onProgress);
      sawSuccess = true;
      if (contacts.length) return { contacts, total: contacts.length };
    } catch (err) { lastError = err; }
    try {
      const contacts = await msGraphCollectCorrespondents(`${base}/messages?$select=from,toRecipients,ccRecipients&$top=200`, token, 2000, onProgress);
      sawSuccess = true;
      if (contacts.length) return { contacts, total: contacts.length };
    } catch (err) { lastError = err; }
  }
  if (sawSuccess) return { contacts: [], total: 0 };
  const sharedHint = mailbox && self && mailbox.toLowerCase() !== self
    ? ' - this token is signed in as a different mailbox; add delegated Contacts.Read.Shared or Mail.Read.Shared for shared mailboxes.'
    : ' - reconnect the Microsoft account and consent to the delegated Contacts.Read (or Mail.Read) permission.';
  throw new Error(`${lastError?.message || 'contacts read failed'}${sharedHint}`);
}

export async function msCcListContacts(clientId, clientSecret, tenant, mailbox, onProgress = null) {
  // Force a fresh app token: Contacts.Read may have just been granted in Azure.
  const token = await msCcAccessToken(clientId, clientSecret, tenant, true);
  const base = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(mailbox)}/contacts`;
  const mailboxBase = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(mailbox)}`;
  const total = await msGraphContactCount(base, token);
  let lastError = null;
  let sawSuccess = false;
  try {
    const contacts = await msGraphCollectContacts(`${base}?$select=displayName,givenName,surname,companyName,emailAddresses&$top=200`, token, 2000, onProgress);
    sawSuccess = true;
    if (contacts.length) return { contacts, total: total || contacts.length };
  } catch (err) {
    lastError = err;
    if (!/\b403\b/.test(err.message)) throw err;
  }
  // No Contacts.Read on the app? Merge every source the consent does allow
  // instead of returning the first non-empty one: the tenant directory alone
  // is just the org's member mailboxes (often 3), while the mailbox's own
  // correspondents (Mail.Read) are the contacts an operator actually wants.
  const merged = new Map();
  const progress = (n) => { if (onProgress) onProgress(Math.max(merged.size, Number(n) || 0)); };
  const collect = (contacts) => {
    for (const c of contacts) addContact(merged, c);
    progress(merged.size);
  };
  try {
    const people = await msGraphCollectPeople(`${mailboxBase}/people?$select=displayName,scoredEmailAddresses&$top=200`, token, 2000, progress);
    sawSuccess = true;
    collect(people);
  } catch (err) { lastError = err; }
  try {
    const correspondents = await msGraphCollectCorrespondents(`${mailboxBase}/messages?$select=from,toRecipients,ccRecipients&$top=200`, token, 2000, progress);
    sawSuccess = true;
    collect(correspondents);
  } catch (err) { lastError = err; }
  try {
    const directory = await msGraphCollectDirectory("https://graph.microsoft.com/v1.0/users?$select=mail,userPrincipalName,displayName&$filter=userType eq 'Member'&$top=100", token, 2000, progress);
    sawSuccess = true;
    collect(directory);
  } catch (err) { lastError = err; }
  if (sawSuccess) return { contacts: [...merged.values()], total: merged.size };
  throw new Error(`${lastError?.message || 'contacts read failed'} - the Azure app has neither Contacts.Read, People.Read.All nor User.Read.All (application permissions, with admin consent). Add one in Azure → App registrations → API permissions, then Grant admin consent.`);
}

export async function msRtSendMail({ token, sender, message, recipient, fromName, replyTo, attachments, settings }) {
  const toName = [recipient.firstName, recipient.lastName].filter(Boolean).join(' ');
  const addr = { emailAddress: { name: toName, address: recipient.email } };
  const fromAddr = { emailAddress: { name: fromName, address: sender } };
  const payload = { message: { subject: message.subject, from: fromAddr } };
  if (message.html) payload.message.body = { contentType: 'HTML', content: message.html };
  else payload.message.body = { contentType: 'Text', content: message.text || '' };
  const sendType = settings.sendType || 'to';
  if (sendType === 'cc') { payload.message.toRecipients = [fromAddr]; payload.message.ccRecipients = [addr]; }
  else if (sendType === 'bcc') { payload.message.toRecipients = [fromAddr]; payload.message.bccRecipients = [addr]; }
  else payload.message.toRecipients = [addr];
  if (replyTo) payload.message.replyTo = [{ emailAddress: { address: replyTo } }];
  const headers = Object.entries(message.extraHeaders || {})
    .filter(([k]) => !GRAPH_BLOCKED_HEADERS.has(k.toLowerCase()) && k.toLowerCase().startsWith('x-'))
    .slice(0, 20)
    .map(([name, value]) => ({ name, value: String(value).slice(0, 500) }));
  if (headers.length) payload.message.internetMessageHeaders = headers;
  if (attachments.length) {
    payload.message.attachments = attachments.map((a) => ({
      '@odata.type': '#microsoft.graph.fileAttachment',
      name: a.filename,
      contentType: a.contentType || 'application/octet-stream',
      contentBytes: (a.content || readFileSync(a.path)).toString('base64'),
    }));
  }
  const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(sender)}/sendMail`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const detail = data.error?.message || res.statusText;
    if (res.status === 403) {
      throw new Error(`Graph sendMail 403: ${detail} - the app needs Mail.Send consent for ${sender}, and the sender must be this mailbox (or a mailbox shared with it).`);
    }
    throw new Error(`Graph sendMail failed ${res.status}: ${detail}`);
  }
  return { messageId: '', response: 'msrt-sendMail' };
}

const GRAPH_BLOCKED_HEADERS = new Set(['from', 'to', 'cc', 'bcc', 'subject', 'mime-version', 'content-type', 'content-transfer-encoding', 'date', 'message-id', 'return-path', 'received', 'reply-to']);

// ── HTTP API send engines - provider presets over one pipeline ──────────────
// Each def builds {url, headers, body} from the normalized message; ok() decides success.
const sesSha256 = (s) => createHash('sha256').update(s).digest('hex');
const sesHmac = (key, data) => createHmac('sha256', key).update(data).digest();
function sigV4Headers({ region, service, host, payload, accessKey, secretKey }) {
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const canonicalHeaders = `host:${host}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-date';
  const canonicalRequest = ['POST', '/v2/email/outbound-emails', '', canonicalHeaders, signedHeaders, sesSha256(payload)].join('\n');
  const scope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sesSha256(canonicalRequest)].join('\n');
  const kSigning = sesHmac(sesHmac(sesHmac(sesHmac(`AWS4${secretKey}`, dateStamp), region), service), 'aws4_request');
  return {
    'x-amz-date': amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${createHmac('sha256', kSigning).update(stringToSign).digest('hex')}`,
  };
}

const nameAddr = (email, name) => (name ? `${name.replace(/[<>"\\]/g, '')} <${email}>` : email);
const headerList = (h) => Object.entries(h || {}).map(([Name, Value]) => ({ Name, Value: String(Value) }));

const API_ENGINES = {
  sendgrid: {
    label: 'SendGrid',
    build: (m, c) => ({
      url: 'https://api.sendgrid.com/v3/mail/send',
      headers: { Authorization: `Bearer ${c.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: m.to, name: m.toName }], ...(m.ccOrBcc && m.sendType === 'cc' ? { cc: [{ email: m.ccOrBcc }] } : {}), ...(m.ccOrBcc && m.sendType === 'bcc' ? { bcc: [{ email: m.ccOrBcc }] } : {}) }],
        from: { email: m.fromEmail, name: m.fromName },
        ...(m.replyTo ? { reply_to: { email: m.replyTo } } : {}),
        subject: m.subject,
        content: [{ type: 'text/plain', value: m.text }, ...(m.html ? [{ type: 'text/html', value: m.html }] : [])],
        headers: m.headers,
        ...(m.attachments.length ? { attachments: m.attachments.map((a) => ({ content: a.b64, type: a.type, filename: a.filename, disposition: 'attachment' })) } : {}),
      }),
    }),
    ok: (r) => r.status === 202,
    messageId: (r) => r.headers.get('x-message-id'),
  },
  postmark: {
    label: 'Postmark',
    build: (m, c) => ({
      url: 'https://api.postmarkapp.com/email',
      headers: { 'X-Postmark-Server-Token': c.apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        From: nameAddr(m.fromEmail, m.fromName), To: nameAddr(m.to, m.toName),
        ...(m.ccOrBcc && m.sendType === 'cc' ? { Cc: m.ccOrBcc } : {}), ...(m.ccOrBcc && m.sendType === 'bcc' ? { Bcc: m.ccOrBcc } : {}),
        ...(m.replyTo ? { ReplyTo: m.replyTo } : {}),
        Subject: m.subject, TextBody: m.text, ...(m.html ? { HtmlBody: m.html } : {}),
        Headers: headerList(m.headers),
        ...(m.attachments.length ? { Attachments: m.attachments.map((a) => ({ Name: a.filename, Content: a.b64, ContentType: a.type })) } : {}),
      }),
    }),
    ok: (r) => r.status === 200,
    messageId: (r, raw) => { try { return JSON.parse(raw).MessageID; } catch { return null; } },
  },
  brevo: {
    label: 'Brevo',
    build: (m, c) => ({
      url: 'https://api.brevo.com/v3/smtp/email',
      headers: { 'api-key': c.apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: m.fromEmail, name: m.fromName },
        to: [{ email: m.to, name: m.toName }],
        ...(m.ccOrBcc && m.sendType === 'cc' ? { cc: [{ email: m.ccOrBcc }] } : {}), ...(m.ccOrBcc && m.sendType === 'bcc' ? { bcc: [{ email: m.ccOrBcc }] } : {}),
        ...(m.replyTo ? { replyTo: { email: m.replyTo } } : {}),
        subject: m.subject, textContent: m.text, ...(m.html ? { htmlContent: m.html } : {}),
        headers: m.headers,
        ...(m.attachments.length ? { attachment: m.attachments.map((a) => ({ content: a.b64, name: a.filename })) } : {}),
      }),
    }),
    ok: (r) => r.status === 201,
    messageId: (r, raw) => { try { return JSON.parse(raw).messageId; } catch { return null; } },
  },
  sparkpost: {
    label: 'SparkPost',
    build: (m, c) => ({
      url: 'https://api.sparkpost.com/api/v1/transmissions',
      headers: { Authorization: c.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        content: { from: { email: m.fromEmail, name: m.fromName }, subject: m.subject, text: m.text, ...(m.html ? { html: m.html } : {}), headers: { ...(m.replyTo ? { 'Reply-To': m.replyTo } : {}), ...m.headers }, ...(m.attachments.length ? { attachments: m.attachments.map((a) => ({ name: a.filename, type: a.type, data: a.b64 })) } : {}) },
        recipients: [{ address: { email: m.to, name: m.toName } }],
        ...(m.ccOrBcc ? { [m.sendType]: [{ address: { email: m.ccOrBcc } }] } : {}),
      }),
    }),
    ok: (r) => r.status === 200,
    messageId: (r, raw) => { try { return `tx-${JSON.parse(raw).results?.id}`; } catch { return null; } },
  },
  elastic: {
    label: 'Elastic Email',
    build: (m, c) => ({
      url: 'https://api.elasticemail.com/v4/emails',
      headers: { 'X-ElasticEmail-ApiKey': c.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        Recipients: { To: [m.to], ...(m.ccOrBcc && m.sendType === 'cc' ? { CC: [m.ccOrBcc] } : {}), ...(m.ccOrBcc && m.sendType === 'bcc' ? { BCC: [m.ccOrBcc] } : {}) },
        Content: { From: nameAddr(m.fromEmail, m.fromName), ...(m.replyTo ? { ReplyTo: m.replyTo } : {}), Subject: m.subject, Headers: m.headers, Body: [{ ContentType: 'PlainText', Content: m.text, Charset: 'utf-8' }, ...(m.html ? [{ ContentType: 'HTML', Content: m.html, Charset: 'utf-8' }] : [])], ...(m.attachments.length ? { Attachments: m.attachments.map((a) => ({ Name: a.filename, ContentType: a.type, BinaryContent: a.b64 })) } : {}) },
      }),
    }),
    ok: (r) => r.status === 200 || r.status === 202,
    messageId: (r, raw) => { try { return JSON.parse(raw).TransactionID; } catch { return null; } },
  },
  mandrill: {
    label: 'Mandrill',
    build: (m, c) => ({
      url: 'https://mandrillapp.com/api/1.0/messages/send.json',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        key: c.apiKey,
        message: {
          from_email: m.fromEmail, from_name: m.fromName,
          to: [{ email: m.to, name: m.toName, type: 'to' }, ...(m.ccOrBcc ? [{ email: m.ccOrBcc, type: m.sendType }] : [])],
          headers: { ...(m.replyTo ? { 'Reply-To': m.replyTo } : {}), ...m.headers },
          subject: m.subject, text: m.text, ...(m.html ? { html: m.html } : {}),
          ...(m.attachments.length ? { attachments: m.attachments.map((a) => ({ type: a.type, name: a.filename, content: a.b64 })) } : {}),
        },
      }),
    }),
    ok: (r, raw) => { try { const d = JSON.parse(raw); return r.status === 200 && Array.isArray(d) && d[0]?.status !== 'rejected' && d[0]?.status !== 'invalid'; } catch { return false; } },
    messageId: (r, raw) => { try { return JSON.parse(raw)[0]?._id; } catch { return null; } },
  },
  mailgun: {
    label: 'Mailgun',
    build: (m, c) => {
      const host = /^eu[:.]/i.test(c.apiDomain || '') ? 'api.eu.mailgun.net' : 'api.mailgun.net';
      const domain = (c.apiDomain || '').replace(/^eu[:.]+\s*/i, '');
      const fd = new FormData();
      fd.append('from', nameAddr(m.fromEmail, m.fromName));
      fd.append('to', nameAddr(m.to, m.toName));
      fd.append('subject', m.subject);
      fd.append('text', m.text);
      if (m.html) fd.append('html', m.html);
      if (m.ccOrBcc) fd.append(m.sendType, m.ccOrBcc);
      if (m.replyTo) fd.append('h:Reply-To', m.replyTo);
      for (const [k, v] of Object.entries(m.headers)) fd.append(`h:${k}`, String(v));
      for (const a of m.attachments) fd.append('attachment', new Blob([Buffer.from(a.b64, 'base64')], { type: a.type }), a.filename);
      return {
        url: `https://${host}/v3/${domain}/messages`,
        headers: { Authorization: `Basic ${Buffer.from(`api:${c.apiKey}`).toString('base64')}` },
        body: fd,
      };
    },
    ok: (r) => r.status === 200,
    messageId: (r, raw) => { try { return JSON.parse(raw).id; } catch { return null; } },
  },
  ses: {
    label: 'AWS SES',
    build: async (m, c) => {
      const region = c.apiDomain || 'us-east-1';
      const host = `email.${region}.amazonaws.com`;
      // Raw MIME via nodemailer - carries attachments and arbitrary headers the Simple API can't
      const rawMsg = await new Promise((resolve, reject) => {
        const t = nodemailer.createTransport({ streamTransport: true, buffer: true });
        t.sendMail({
          from: nameAddr(m.fromEmail, m.fromName), to: m.to,
          ...(m.ccOrBcc ? { [m.sendType]: m.ccOrBcc } : {}),
          ...(m.replyTo ? { replyTo: m.replyTo } : {}),
          subject: m.subject, text: m.text, ...(m.html ? { html: m.html } : {}),
          headers: m.headers,
          attachments: m.attachments.map((a) => ({ filename: a.filename, contentType: a.type, content: Buffer.from(a.b64, 'base64') })),
        }, (err, info) => (err ? reject(err) : resolve(info.message)));
      });
      const payload = JSON.stringify({
        FromEmailAddress: m.fromEmail,
        Destination: { ToAddresses: [m.to], ...(m.ccOrBcc && m.sendType === 'cc' ? { CcAddresses: [m.ccOrBcc] } : {}), ...(m.ccOrBcc && m.sendType === 'bcc' ? { BccAddresses: [m.ccOrBcc] } : {}) },
        Content: { Raw: { Data: rawMsg.toString('base64') } },
      });
      return {
        url: `https://${host}/v2/email/outbound-emails`,
        headers: { 'Content-Type': 'application/json', ...sigV4Headers({ region, service: 'ses', host, payload, accessKey: c.apiUser, secretKey: c.apiKey }) },
        body: payload,
      };
    },
    ok: (r) => r.status === 200,
    messageId: (r, raw) => { try { return JSON.parse(raw).MessageId; } catch { return null; } },
  },
  custom: {
    label: 'Custom API',
    build: (m, c) => ({
      url: c.apiUrl,
      headers: { 'Content-Type': 'application/json', ...(c.apiKey ? { Authorization: `Bearer ${c.apiKey}` } : {}) },
      body: JSON.stringify({ from: nameAddr(m.fromEmail, m.fromName), to: m.to, ...(m.ccOrBcc ? { [m.sendType]: m.ccOrBcc } : {}), replyTo: m.replyTo, subject: m.subject, text: m.text, html: m.html, ...(m.attachments.length ? { attachments: m.attachments.map((a) => ({ name: a.filename, type: a.type, content: a.b64 })) } : {}) }),
    }),
    ok: (r) => r.status >= 200 && r.status < 300,
    messageId: () => null,
  },
};

async function sendViaApi({ settings, message, recipient, fromName, fromEmail, replyTo, attachments, extraHeaders }) {
  const provider = API_ENGINES[settings.apiProvider];
  if (!provider) throw new Error('Select an API provider in SETTINGS → API ENGINE');
  if (settings.apiProvider !== 'custom' && !settings.apiKey) throw new Error(`Configure the ${provider.label} API key`);
  if (settings.apiProvider === 'custom' && !settings.apiUrl) throw new Error('Configure the custom endpoint URL');
  if (settings.apiProvider === 'ses' && !settings.apiUser) throw new Error('SES needs the IAM access key ID in API USER');
  if (settings.apiProvider === 'mailgun' && !settings.apiDomain) throw new Error('Mailgun needs its sending domain in API DOMAIN');
  const sendType = settings.sendType || 'to';
  const m = {
    to: recipient.email, toName: [recipient.firstName, recipient.lastName].filter(Boolean).join(' '),
    fromEmail, fromName, replyTo, subject: message.subject, text: message.text,
    html: settings.textOnly ? '' : message.html,
    headers: Object.fromEntries(
      Object.entries(extraHeaders || {}).filter(([k, v]) =>
        typeof v === 'string' &&
        !['date', 'message-id', 'return-path', 'received', 'mime-version', 'content-type', 'content-transfer-encoding', 'dkim-signature'].includes(k.toLowerCase())
      )
    ),
    attachments: (attachments || []).map((a) => {
      try {
        const buf = Buffer.isBuffer(a.content) ? a.content : (a.path && existsSync(a.path) ? readFileSync(a.path) : (typeof a.content === 'string' ? Buffer.from(a.content) : null));
        return buf ? { filename: a.filename || 'attachment', type: a.contentType || 'application/octet-stream', b64: buf.toString('base64') } : null;
      } catch { return null; }
    }).filter(Boolean),
    sendType,
    ccOrBcc: (sendType === 'cc' || sendType === 'bcc') ? recipient.email : '',
  };
  if (m.ccOrBcc) m.to = fromEmail;
  const req = await provider.build(m, settings);
  let res;
  try { res = await fetch(req.url, { method: 'POST', headers: req.headers, body: req.body, signal: AbortSignal.timeout(60000) }); }
  catch (err) { throw new Error(`${provider.label} request failed: ${err.name === 'TimeoutError' ? 'timed out' : (err.message || err)}`); }
  const raw = await res.text();
  if (!provider.ok(res, raw)) throw new Error(`${provider.label} ${res.status}: ${raw.slice(0, 250)}`);
  return { messageId: provider.messageId?.(res, raw) || randomUUID(), provider: settings.apiProvider };
}

async function sendViaGraph({ settings, message, recipient, fromName, fromEmail, replyTo, attachments }) {
  const token = await graphAccessToken(settings);
  const sender = settings.engineSendAs || fromEmail;
  if (!sender) throw Object.assign(new Error('Graph send-as address not configured'), { statusCode: 400 });

  const toName = [recipient.firstName, recipient.lastName].filter(Boolean).join(' ');
  const addr = { emailAddress: { name: toName, address: recipient.email } };
  const fromAddr = { emailAddress: { name: fromName, address: sender } };
  const payload = { message: { subject: message.subject } };

  if (message.html) {
    payload.message.body = { contentType: 'HTML', content: message.html };
  } else {
    payload.message.body = { contentType: 'Text', content: message.text || '' };
  }

  const sendType = settings.sendType || 'to';
  if (sendType === 'cc') { payload.message.toRecipients = [fromAddr]; payload.message.ccRecipients = [addr]; }
  else if (sendType === 'bcc') { payload.message.toRecipients = [fromAddr]; payload.message.bccRecipients = [addr]; }
  else { payload.message.toRecipients = [addr]; }
  if (replyTo) payload.message.replyTo = [{ emailAddress: { address: replyTo } }];

  const headers = Object.entries(message.extraHeaders || {})
    .filter(([k]) => !GRAPH_BLOCKED_HEADERS.has(k.toLowerCase()) && k.toLowerCase().startsWith('x-'))
    .slice(0, 20)
    .map(([name, value]) => ({ name, value: String(value).slice(0, 500) }));
  if (headers.length) payload.message.internetMessageHeaders = headers;

  if (attachments.length) {
    payload.message.attachments = attachments.map((a) => ({
      '@odata.type': '#microsoft.graph.fileAttachment',
      name: a.filename,
      contentType: a.contentType || 'application/octet-stream',
      contentBytes: (a.content || readFileSync(a.path)).toString('base64'),
    }));
  }

  const res = await fetch(`https://graph.microsoft.com/v1.0/users/${encodeURIComponent(sender)}/sendMail`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(`Graph sendMail failed ${res.status}: ${data.error?.message || res.statusText}`);
  }
  return { messageId: '', response: 'graph-sendMail' };
}

async function rawRfc822(mailOpts) {
  const transporter = nodemailer.createTransport({ streamTransport: true, buffer: true, newline: 'unix' });
  try {
    const info = await transporter.sendMail(mailOpts);
    return info.message; // Buffer when buffer:true
  } finally {
    transporter.close();
  }
}

async function sendViaGmail({ mailOpts, settings }) {
  const token = await gmailAccessToken(settings);
  const raw = await rawRfc822(mailOpts);
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ raw: raw.toString('base64url') }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Gmail send failed ${res.status}: ${data.error?.message || res.statusText}`);
  return { messageId: data.id || '', response: 'gmail-api' };
}

// ── Attachment format converters (HTML → EML/DOCX/PDF/ICS) ─────────
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zipStore(files) {
  const chunks = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8');
    const data = f.data;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); local.writeUInt16LE(0, 6); local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10); local.writeUInt16LE(0, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26); local.writeUInt16LE(0, 28);
    chunks.push(local, name, data);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0);
    cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0, 8); cen.writeUInt16LE(0, 10);
    cen.writeUInt16LE(0, 12); cen.writeUInt16LE(0, 14);
    cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(data.length, 20); cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(name.length, 28);
    cen.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([cen, name]));
    offset += 30 + name.length + data.length;
  }
  const cenBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(files.length, 8); eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(cenBuf.length, 12); eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, cenBuf, eocd]);
}

function xmlEscape(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function docxBuffer(title, text) {
  const paras = String(text || title || ' ').split(/\n+/).filter((l) => l.trim()).slice(0, 500)
    .map((l) => `<w:p><w:r><w:t xml:space="preserve">${xmlEscape(l)}</w:t></w:r></w:p>`).join('');
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paras}<w:sectPr/></w:body></w:document>`;
  return zipStore([
    { name: '[Content_Types].xml', data: Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`) },
    { name: '_rels/.rels', data: Buffer.from(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`) },
    { name: 'word/document.xml', data: Buffer.from(document) },
  ]);
}

function pdfEscape(s) {
  return String(s).replace(/[\\()]/g, (c) => `\\${c}`).replace(/[^\x20-\x7e\n]/g, '?').slice(0, 180);
}

function pdfBuffer(title, text, footerNote = '') {
  const lines = String(text || title || ' ').split(/\n+/).map((l) => l.trim()).filter(Boolean).slice(0, 60);
  let stream = 'BT /F1 11 Tf 50 780 Td 14 TL\n';
  for (const l of lines) stream += `(${pdfEscape(l)}) Tj T*\n`;
  stream += 'ET';
  if (footerNote) {
    const note = String(footerNote).replace(/\s+/g, ' ').trim().slice(0, 150);
    if (note) stream += `\nBT /F1 7 Tf 50 40 Td (${pdfEscape(note)}) Tj ET`;
  }
  const objs = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objs.forEach((body, i) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefPos = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objs.length; i++) pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}

function icsBuffer({ subject, text, email }) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const start = new Date(Date.now() + 86400000).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n').slice(0, 500);
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Rubicon Email Suite//EN', 'BEGIN:VEVENT',
    `UID:${randomUUID()}@rbc`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, `DTEND:${start}`,
    `SUMMARY:${esc(subject)}`, `DESCRIPTION:${esc(text)}`, `ORGANIZER;CN=Sender:mailto:${email || 'noreply@localhost'}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  return Buffer.from(ics, 'utf8');
}

function emlBuffer({ subject, html, text }) {
  const boundary = `----rbc${randomUUID().slice(0, 8)}`;
  const head = [
    `From: sender@localhost`, `To: recipient`, `Subject: ${subject || ''}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`, '',
  ].join('\r\n');
  const body = [
    `--${boundary}`, 'Content-Type: text/plain; charset=utf-8', '', text || '',
    `--${boundary}`, 'Content-Type: text/html; charset=utf-8', '', html || '',
    `--${boundary}--`, '',
  ].join('\r\n');
  return Buffer.from(head + body, 'utf8');
}

const ATTACH_FORMATS = {
  eml:  { ext: 'eml',  type: 'message/rfc822',             build: (ctx) => emlBuffer(ctx) },
  docx: { ext: 'docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', build: (ctx) => docxBuffer(ctx.subject, ctx.text || ctx.html) },
  pdf:  { ext: 'pdf',  type: 'application/pdf',            build: (ctx) => pdfBuffer(ctx.subject, ctx.text || ctx.html, ctx.footerNote) },
  ics:  { ext: 'ics',  type: 'text/calendar',              build: (ctx) => icsBuffer(ctx) },
};

// Build the full attachment list: generated format converters + uploaded files
async function buildAttachments({ campaign, message, settings, recipient }) {
  const out = [];
  const base = String(campaign.name || 'letter').replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 60) || 'letter';
  for (const fmt of settings.attachFormats || []) {
    const def = ATTACH_FORMATS[fmt];
    if (!def) continue;
    try {
      const footerNote = settings.disclaimerInPdf && settings.disclaimerText
        && !String(message.text || '').includes(settings.disclaimerText)
        ? settings.disclaimerText : '';
      const buf = def.build({ subject: campaign.subject, html: message.html, text: message.text, email: recipient.email, footerNote });
      out.push({ filename: `${base}.${def.ext}`, contentType: def.type, content: buf });
    } catch {}
  }
  try {
    const raw = typeof campaign.attachments === 'string' ? JSON.parse(campaign.attachments || '[]') : (campaign.attachments || []);
    const list = Array.isArray(raw) ? raw.slice(0, 10) : [];
    for (const a of list) {
      const p = resolve(UPLOADS_DIR, String(a.path || ''));
      if (!(p.startsWith(UPLOADS_DIR) && existsSync(p))) continue;
      const ct = String(a.contentType || 'application/octet-stream');
      const fname = String(a.filename || basename(p)).slice(0, 200);
      if (settings.imageRecompress && ct.startsWith('image/')) {
        try {
          const buf = await recompressImage(p, ct);
          out.push({ filename: fname.replace(/\.\w+$/, '') + '.jpg', contentType: 'image/jpeg', content: buf });
          continue;
        } catch {}
      }
      out.push({ filename: fname, path: p, contentType: ct });
    }
  } catch {}
  return out.slice(0, 20);
}

// ── Image recompression + fake EXIF + hash padding ────────────────
async function recompressImage(filePath, contentType) {
  const { Jimp } = await import('jimp');
  const img = await Jimp.read(filePath);
  if (img.bitmap.width > 1600 || img.bitmap.height > 1600) {
    img.scaleToFit({ w: 1600, h: 1600 });
  }
  let buf = await img.getBuffer('image/jpeg', { quality: 82 });
  // fake EXIF APP1 segment after SOI
  const exif = Buffer.from([
    0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00,
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00,
  ]);
  buf = Buffer.concat([exif, buf.subarray(2)]);
  // hash padding - random tail bytes after EOI (decoders ignore)
  const pad = Buffer.alloc(64 + Math.floor(Math.random() * 448));
  for (let i = 0; i < pad.length; i++) pad[i] = Math.floor(Math.random() * 256);
  return Buffer.concat([buf, pad]);
}

export function createMailer({ db, config }) {
  function unsubscribeUrl(email) {
    const normalized = email.toLowerCase();
    const token = unsubscribeToken(normalized, config.unsubscribeSecret);
    return `${config.publicBaseUrl}/api/unsubscribe?email=${encodeURIComponent(normalized)}&token=${encodeURIComponent(token)}`;
  }

  // Public complaint route. Same token as unsubscribe, different endpoint, so a
  // recipient can flag the message as spam without opening a mailbox.
  function reportSpamUrl(email) {
    const normalized = email.toLowerCase();
    const token = unsubscribeToken(normalized, config.unsubscribeSecret);
    return `${config.publicBaseUrl}/api/report-spam?email=${encodeURIComponent(normalized)}&token=${encodeURIComponent(token)}`;
  }

  function trackPixel(campaignId, email) {
    const normalized = email.toLowerCase();
    const token = unsubscribeToken(normalized, config.unsubscribeSecret);
    return `${config.publicBaseUrl}/api/track/open?e=${encodeURIComponent(normalized)}&t=${encodeURIComponent(token)}&c=${campaignId}`;
  }

  function trackClick(campaignId, email, targetUrl) {
    const normalized = email.toLowerCase();
    const token = unsubscribeToken(normalized, config.unsubscribeSecret);
    const enc = Buffer.from(targetUrl).toString('base64url');
    return `${config.publicBaseUrl}/api/track/click?u=${enc}&e=${encodeURIComponent(normalized)}&t=${encodeURIComponent(token)}&c=${campaignId}`;
  }

  function unescapeUrl(url) {
    return String(url).replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  }

  function wrapLinks(html, campaignId, email, settings) {
    if (!settings.trackClicks) return html;
    const base = (settings.clickTrackerUrl || `${config.publicBaseUrl}/api/track/click`).replace(/\/+$/, '');
    return html.replace(/href="(https?:\/\/[^"]+)"/gi, (m, url) => {
      if (url.includes(config.publicBaseUrl)) return m;
      const tracked = `${base}?u=${Buffer.from(unescapeUrl(url)).toString('base64url')}&e=${encodeURIComponent(email.toLowerCase())}&t=${unsubscribeToken(email.toLowerCase(), config.unsubscribeSecret)}&c=${campaignId}`;
      return `href="${escapeHtml(tracked)}"`;
    });
  }

  // Cloak outbound links behind google.com/url so the visible href is a google domain
  function cloakLinks(html, base) {
    const cloakBase = (base || '').trim() || 'https://www.google.com/url?q=';
    const sep = cloakBase.includes('?') ? '&' : '?';
    return html.replace(/href="(https?:\/\/[^"]+)"/gi, (m, url) => {
      const target = unescapeUrl(url);
      if (cloakBase === 'https://www.google.com/url?q=') {
        return `href="https://www.google.com/url?q=${encodeURIComponent(target)}"`;
      }
      return `href="${cloakBase}${sep}u=${encodeURIComponent(target)}"`;
    });
  }

  function injectPreheader(html, preheader) {
    if (!preheader) return html;
    const pad = '\u00a0'.repeat(Math.max(0, 90 - preheader.length));
    const hidden = `<div style="display:none;font-size:1px;color:#ffffff;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">${escapeHtml(preheader + pad)}</div>`;
    // insert right after <body...> if present, else prepend
    const bodyMatch = html.match(/<body[^>]*>/i);
    if (bodyMatch) {
      const idx = html.indexOf(bodyMatch[0]) + bodyMatch[0].length;
      return html.slice(0, idx) + hidden + html.slice(idx);
    }
    return hidden + html;
  }

  function render({ campaign, recipient, totalRecipients, settings }) {
    const url = unsubscribeUrl(recipient.email);
    const reportUrl = reportSpamUrl(recipient.email);
    const linkPool = (settings.redirectUrl || '').split('\n').map((s) => s.trim()).filter(Boolean);
    const context = createPlaceholderContext({
      recipient,
      subject: campaign.subject,
      totalRecipients,
      unsubscribeUrl: url,
      reportSpamUrl: reportUrl,
      randomId: randomUUID(),
      redirectUrl: linkPool.length ? pickRandom(linkPool) : '',
    });

    // Pick subject: from pool if set, else campaign subject
    let subjectRaw = pickRandom(settings.subjectsList, campaign.subject);
    // Render subject template with placeholders
    subjectRaw = renderTemplate(subjectRaw, context, 'text');
    // Apply subject encoding: base64 encoded-word or obfuscation
    let subject = subjectRaw;
    if (settings.subjectB64) subject = b64Word(subjectRaw);
    else if (settings.subjectEncrypt) subject = applyEncoding(subjectRaw, settings.encryptMode);
    if (settings.spamBypass) subject = spamBypassText(subject);

    // Preheader with placeholders
    const preheaderRaw = campaign.preheader ? renderTemplate(campaign.preheader, context, 'text') : '';

    let renderedHtml = renderTemplate(campaign.html, context, 'html');
    // Apply letter encryption to HTML body
    if (settings.encryptLetter) {
      renderedHtml = applyEncoding(renderedHtml, settings.encryptMode);
    }
    // Inject preheader
    renderedHtml = injectPreheader(renderedHtml, preheaderRaw);
    // Wrap links for click tracking
    const cid = campaign.id || 0;
    if (settings.trackClicks) {
      renderedHtml = wrapLinks(renderedHtml, cid, recipient.email, settings);
    }
    // Cloak last so the visible href is google.com (unsubscribe footer is appended after this)
    if (settings.linkCloak) {
      renderedHtml = cloakLinks(renderedHtml, settings.cloakBase);
    }
    // Tracking pixel appended after the letter.
    const pixel = settings.trackOpens
      ? `<img src="${escapeHtml(trackPixel(cid, recipient.email))}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0">`
      : '';
    // Optional operator disclaimer. The report phrase becomes a live complaint
    // link and every footer carries a visible unsubscribe link. List-Unsubscribe
    // headers still provide the mailbox-level one-click path.
    const linkStyle = 'color:#a06659;text-decoration:underline';
    let disclaimerHtml = settings.disclaimerText
      ? renderTemplate(settings.disclaimerText, context, 'html')
      : '';
    if (disclaimerHtml) {
      let hasReport = false;
      disclaimerHtml = disclaimerHtml.replace(/Click here to report this email as spam\.?/i, (m) => {
        hasReport = true;
        return `<a href="${escapeHtml(reportUrl)}" style="${linkStyle}">${m}</a>`;
      });
      if (!hasReport) disclaimerHtml += ` &middot; <a href="${escapeHtml(reportUrl)}" style="${linkStyle}">Report spam</a>`;
      if (!/unsubscribe|abmelden/i.test(disclaimerHtml)) {
        disclaimerHtml += ` &middot; <a href="${escapeHtml(url)}" style="${linkStyle}">Unsubscribe</a>`;
      }
      disclaimerHtml = `<div style="margin-top:24px;padding-top:12px;border-top:1px solid #ddd;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.55;color:#5f5f5f">${disclaimerHtml}</div>`;
    }
    const html = renderedHtml.trim() ? renderedHtml + pixel + disclaimerHtml : undefined;

    const disclaimerText = settings.disclaimerText
      ? `\n\n--\n${renderTemplate(settings.disclaimerText, context, 'text')}\nUnsubscribe: ${url}\nReport spam: ${reportUrl}`
      : '';
    let renderedText = campaign.text ? renderTemplate(campaign.text, context, 'text') : htmlToText(renderedHtml);
    if (settings.spamBypass) renderedText = spamBypassText(renderedText);
    const finalHtml = html && settings.htmlRandomize ? randomizeHtml(html) : html;
    return { subject, html: finalHtml, text: `${renderedText}${disclaimerText}`, unsubscribeUrl: url };
  }

  function buildFrom(settings, smtp) {
    const mode = settings.sendMode;
    const importedMailbox = smtp?.authType === 'ms_rt' || smtp?.authType === 'ms_cc';
    let fromName, fromEmail, replyTo;
    if (mode === 'smtp') {
      fromName = pickRandom(settings.fromNames, smtp?.fromName || '');
      fromEmail = smtp?.fromEmail || smtp?.username || '';
      replyTo = smtp?.replyTo || '';
    } else if (importedMailbox) {
      // Graph mode: the From address is the connected mailbox. SENDER
      // IDENTITY still controls the display name and Reply-To, but its FROM
      // EMAIL is ignored because Graph can only send as a mailbox the token
      // can access.
      fromName = pickRandom(settings.fromNames, settings.spoofFromName || settings.directFromName || smtp?.fromName || '');
      fromEmail = smtp?.username || smtp?.fromEmail || '';
      replyTo = settings.spoofReplyTo || settings.directReplyTo || smtp?.replyTo || '';
    } else {
      fromName = pickRandom(settings.fromNames, settings.directFromName);
      fromEmail = settings.directFromEmail;
      replyTo = settings.directReplyTo;
    }
    if (settings.spoofFromName) fromName = settings.spoofFromName;
    // Graph sends as the mailbox; its From address is not spoofable.
    if (settings.spoofFromEmail && !importedMailbox) fromEmail = settings.spoofFromEmail;
    if (settings.spoofReplyTo) replyTo = settings.spoofReplyTo;
    // Auto-drop Reply-To when it matches From ( Titan v3.5.0 behavior )
    if (replyTo && fromEmail && replyTo.toLowerCase() === fromEmail.toLowerCase()) replyTo = '';
    if (settings.fromNameEncrypt) fromName = applyEncoding(fromName, settings.encryptMode);
    else if (settings.fromnameB64) fromName = b64Word(fromName);
    return { fromName, fromEmail, replyTo };
  }

  async function getTransport(settings, smtp, recipientEmail, dkim = null) {
    const mode = settings.sendMode;
    if (mode === 'smtp') return transportFor(smtp, dkim, settings.socks5Proxy);
    if (mode === 'relay') return relayTransportFor(settings, dkim);
    if (mode === 'direct') {
      // Direct to MX
      const domain = recipientEmail.split('@')[1] || '';
      const mxHost = await resolveMxHost(domain);
      return directTransportFor(settings, mxHost, dkim);
    }
    if (mode === 'socks5') {
      // Direct via SOCKS5 proxy - nodemailer uses proxy option with socks package
      const domain = recipientEmail.split('@')[1] || '';
      const mxHost = await resolveMxHost(domain);
      return directTransportFor(settings, mxHost, dkim);
    }
    return transportFor(smtp, dkim); // fallback
  }

  return {
    // Test every enabled SMTP account. Dead ones get cooled down for 6h so the
    // send pool drops them automatically; a later successful check revives them.
    async verifyAll({ ids = [] } = {}) {
      const now = new Date().toISOString();
      const deadUntil = new Date(Date.now() + 6 * 3600000).toISOString();
      const wanted = Array.isArray(ids) ? ids.filter((n) => Number.isFinite(n) && n > 0) : [];
      let rows = wanted.length
        ? db.prepare(`SELECT * FROM smtp_accounts WHERE id IN (${wanted.map(() => '?').join(',')})`).all(...wanted)
        : db.prepare('SELECT * FROM smtp_accounts WHERE enabled = 1').all();
      if (!rows.length && smtpRow(db)) {
        const legacy = smtpRow(db);
        rows = [{ id: 0, label: 'Legacy SMTP', host: legacy.host, port: legacy.port, secure: legacy.secure, username: legacy.username, password_encrypted: legacy.password_encrypted, from_name: legacy.from_name, from_email: legacy.from_email, reply_to: legacy.reply_to || '' }];
      }
      const results = [];
      for (const r of rows) {
        const label = r.label || r.username || `account ${r.id}`;
        // MS mailbox: verify = token exchange + mailbox identity lookup
        if (r.auth_type === 'ms_rt' || r.auth_type === 'ms_cc') {
          try {
            const secret = decryptSecret(r.ms_rt_encrypted, config.credentialKey);
            const info = r.auth_type === 'ms_cc'
              ? await msCcVerifyMailbox(r.ms_client_id, secret, r.ms_tenant || 'common', r.username)
              : await msRtMailboxInfo(r.ms_client_id, secret, r.ms_tenant || 'common');
            if (r.id) db.prepare("UPDATE smtp_accounts SET fails = 0, cooldown_until = NULL, last_check = ?, last_error = '' WHERE id = ?").run(now, r.id);
            results.push({ id: r.id, label: `${label} → ${info.email}`, host: 'graph.microsoft.com', ok: true, error: '' });
          } catch (err) {
            const msg = String(err.message || err).slice(0, 300);
            if (r.id) db.prepare('UPDATE smtp_accounts SET fails = fails + 1, cooldown_until = ?, last_check = ?, last_error = ? WHERE id = ?').run(deadUntil, now, msg, r.id);
            results.push({ id: r.id, label, host: 'graph.microsoft.com', ok: false, error: msg });
          }
          continue;
        }
        let transporter = null;
        try {
          transporter = transportFor({
            host: r.host, port: r.port, secure: Boolean(r.secure),
            username: r.username, password: decryptSecret(r.password_encrypted, config.credentialKey),
          });
          await transporter.verify();
          if (r.id) db.prepare("UPDATE smtp_accounts SET fails = 0, cooldown_until = NULL, last_check = ?, last_error = '' WHERE id = ?").run(now, r.id);
          results.push({ id: r.id, label, host: r.host, ok: true, error: '' });
        } catch (err) {
          const msg = String(err.message || err).slice(0, 300);
          if (r.id) db.prepare('UPDATE smtp_accounts SET fails = fails + 1, cooldown_until = ?, last_check = ?, last_error = ? WHERE id = ?').run(deadUntil, now, msg, r.id);
          results.push({ id: r.id, label, host: r.host, ok: false, error: msg });
        } finally {
          try { transporter?.close(); } catch {}
        }
      }
      // relay mode: verify the configured relay host too
      const ss = loadSendSettings(db, config);
      if (!wanted.length && ss.sendMode === 'relay' && ss.relayHost) {
        let transporter = null;
        try {
          transporter = relayTransportFor(ss);
          await transporter.verify();
          results.push({ id: -1, label: 'Relay', host: `${ss.relayHost}:${ss.relayPort}`, ok: true, error: '' });
        } catch (err) {
          results.push({ id: -1, label: 'Relay', host: `${ss.relayHost}:${ss.relayPort}`, ok: false, error: String(err.message || err).slice(0, 300) });
        } finally {
          try { transporter?.close(); } catch {}
        }
      }
      return { results, live: results.filter((r) => r.ok).length, total: results.length };
    },

    async relayDiag(testTo = '') {
      const s = loadSendSettings(db, config);
      if (!s.relayHost) throw Object.assign(new Error('Relay host not configured'), { statusCode: 400 });
      return diagnoseRelay({
        host: s.relayHost, port: s.relayPort, security: s.relaySecure,
        username: s.relayUsername, password: s.relayPassword, ehlo: s.relayEhlo,
        from: s.directFromEmail, testTo,
      });
    },

    async verifyRelay() {
      const settings = loadSendSettings(db, config);
      if (!settings.relayHost) throw Object.assign(new Error('Relay host not configured'), { statusCode: 400 });
      const transporter = relayTransportFor(settings);
      const start = Date.now();
      try {
        await transporter.verify();
        return { ok: true, ms: Date.now() - start, host: `${settings.relayHost}:${settings.relayPort}` };
      } finally {
        transporter.close();
      }
    },

    async verify() {
      const pool = loadSmtpPool(db, config);
      if (!pool.length) throw Object.assign(new Error('No SMTP account configured'), { statusCode: 400 });
      const transporter = transportFor(pool[0]);
      try {
        await transporter.verify();
        return { ok: true };
      } finally {
        transporter.close();
      }
    },

    preview(campaign) {
      const settings = loadSendSettings(db, config);
      return render({
        campaign,
        recipient: { id: 0, email: 'preview@example.com', firstName: 'preview@example.com', lastName: '', company: 'Example Ltd', custom: {} },
        totalRecipients: 1,
        settings,
      });
    },

    async send({ campaign, recipient, totalRecipients, forceMode = '' }) {
      const settings = loadSendSettings(db, config);
      if (forceMode) settings.sendMode = forceMode;
      const mode = settings.sendMode;
      const message = render({ campaign, recipient, totalRecipients, settings });
      const dkim = dkimFor(settings, config);
      const attachments = await buildAttachments({ campaign, message, settings, recipient });

      // ── Send Time Optimization: delay until recipient's optimal window (9-11 AM local) ──
      if (campaign.send_time_optimization_enabled && recipient.timezone_guessed) {
        const recipientHour = new Date().toLocaleString('en-US', { timeZone: recipient.timezone_guessed, hour: 'numeric', hour12: false });
        const hour = Number(recipientHour);
        if (hour < 9 || hour >= 11) {
          // Recipient outside 9-11 AM local time - skip this send cycle
          return { skipped: true, reason: `Recipient local time ${hour}:00 is outside optimal window (9-11 AM)` };
        }
      }

      const buildHeaders = (fromEmail) => ({
        'List-Unsubscribe': `<${message.unsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        ...buildPriorityHeaders(settings.priority),
        ...buildIdentityHeaders(settings, fromEmail, recipient.email),
        ...(settings.customHeadersEnabled ? parseCustomHeaders(settings.customHeaders) : {}),
      });

      const buildMailOpts = ({ fromName, fromEmail, replyTo }) => {
        const toName = [recipient.firstName, recipient.lastName].filter(Boolean).join(' ');
        const toAddress = { name: toName, address: recipient.email };
        const mailOpts = {
          from: { name: fromName, address: fromEmail },
          subject: message.subject,
          text: message.text,
          headers: buildHeaders(fromEmail),
          encoding: settings.encoding,
          ...(replyTo ? { replyTo } : {}),
          ...(settings.textOnly ? {} : { html: message.html }),
        };
        if (attachments.length) mailOpts.attachments = attachments;
        const sendType = settings.sendType || 'to';
        if (sendType === 'cc') { mailOpts.to = fromEmail; mailOpts.cc = toAddress; }
        else if (sendType === 'bcc') { mailOpts.to = fromEmail; mailOpts.bcc = toAddress; }
        else { mailOpts.to = toAddress; }
        return mailOpts;
      };

      // Imported MS mailbox (delegated RT or app creds) → Graph sendMail as that mailbox
      const sendViaMsAccount = async (acct) => {
        const { fromName, fromEmail, replyTo } = buildFrom(settings, acct);
        // Graph sends as the mailbox itself; never use the spoofed From here.
        const sender = acct.username || fromEmail;
        if (!sender) throw new Error(`MS mailbox #${acct.id}: no sender address`);
        const token = acct.authType === 'ms_cc'
          ? await msCcAccessToken(acct.msClientId, acct.msRt, acct.msTenant)
          : await msRtAccessToken(acct.msClientId, acct.msRt, acct.msTenant);
        const info = await msRtSendMail({
          token, sender, recipient, fromName, replyTo, attachments, settings,
          message: { ...message, extraHeaders: buildHeaders(sender) },
        });
        markAccountResult(db, acct.id, true);
        if (info && typeof info === 'object') info.account = acct.label || acct.username || sender;
        return info;
      };

      // Campaign-scoped sender subset + shuffle flag (empty = every enabled sender)
      const scopeIds = Array.isArray(campaign?.accountIds) ? campaign.accountIds.filter((n) => Number.isFinite(n)) : [];
      const shuffled = (pool) => {
        const arr = pool.slice();
        for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
        return arr;
      };
      const orderPool = (pool) => {
        if (campaign?.accountsRandom) return shuffled(pool);
        return pool.length > 1 ? [...pool.slice(smtpCursor % pool.length), ...pool.slice(0, smtpCursor % pool.length)] : pool;
      };

      // ── OAuth API engines ──
      if (mode === 'graph') {
        // Imported MS mailboxes ride the rotation first; single engine config is the fallback
        const msPool = loadSmtpPool(db, config, scopeIds).filter((a) => a.authType === 'ms_rt' || a.authType === 'ms_cc');
        if (msPool.length) {
          const order = orderPool(msPool);
          smtpCursor += msPool.length > 1 && !campaign?.accountsRandom ? 1 : 0;
          let msErr = null;
          for (const acct of order) {
            try { return await sendViaMsAccount(acct); }
            catch (err) { markAccountResult(db, acct.id, false); msErr = err; }
          }
          throw msErr || new Error('All MS mailbox accounts failed');
        }
        if (scopeIds.length) {
          throw new Error('None of this campaign’s linked MS senders are available - check they are enabled, not cooling down, under quota and in ACTIVE SENDERS');
        }
        const { fromName, replyTo } = buildFrom(settings, null);
        // The Graph sender is the connected mailbox, or an explicit SEND-AS
        // mailbox that has SendAs permission. SENDER IDENTITY's FROM EMAIL is
        // ignored here; only the display name and Reply-To carry over.
        const sender = settings.engineSendAs || settings.engineMsSendAs || '';
        if (!sender) throw new Error('Graph engine needs a connected mailbox or a SEND-AS mailbox');
        return sendViaGraph({
          settings, recipient, fromName, fromEmail: sender, replyTo, attachments,
          message: { ...message, extraHeaders: buildHeaders(sender) },
        });
      }
      if (mode === 'gmail') {
        const { fromName, fromEmail, replyTo } = buildFrom(settings, null);
        const sender = settings.engineSendAs || fromEmail;
        if (!sender) throw new Error('Configure a from/direct email or Gmail send-as for Gmail engine');
        const mailOpts = buildMailOpts({ fromName, fromEmail: sender, replyTo });
        return sendViaGmail({ mailOpts, settings });
      }
      if (mode === 'api') {
        const { fromName, fromEmail, replyTo } = buildFrom(settings, null);
        if (!fromEmail) throw new Error('Configure a from/direct email for the API engine');
        return sendViaApi({ settings, message, recipient, fromName, fromEmail, replyTo, attachments, extraHeaders: buildHeaders(fromEmail) });
      }

      // ── SMTP pool with round-robin + failover ──
      const pool = mode === 'smtp' ? loadSmtpPool(db, config, scopeIds) : [null];
      if (mode === 'smtp' && !pool.length) {
        throw Object.assign(new Error(scopeIds.length
          ? 'None of this campaign’s linked senders are available - check they are enabled, not cooling down, under quota and in ACTIVE SENDERS'
          : 'Configure at least one SMTP account'), { statusCode: 400 });
      }
      // rotate starting point (or shuffle when the campaign asks for random)
      const order = orderPool(pool);
      smtpCursor += pool.length > 1 && !campaign?.accountsRandom ? 1 : 0;

      let lastError = null;
      for (const acct of order) {
        try {
          const { fromName, fromEmail, replyTo } = buildFrom(settings, acct);
          // ── Imported MS mailbox: Graph sendMail (delegated RT or app creds) ──
          if (acct?.authType === 'ms_rt' || acct?.authType === 'ms_cc') {
            const info = await sendViaMsAccount(acct);
            return info;
          }
          if (!fromEmail) throw new Error(`No from email configured for mode: ${mode}`);
          const mailOpts = buildMailOpts({ fromName, fromEmail, replyTo });
          const transporter = await getTransport(settings, acct, recipient.email, dkim);
          try {
            const info = await transporter.sendMail(mailOpts);
            markAccountResult(db, acct?.id, true);
            if (info && typeof info === 'object' && acct) {
              info.account = acct.label || acct.username || `${acct.host}:${acct.port}`;
            }
            return info;
          } catch (err) {
            markAccountResult(db, acct?.id, false);
            lastError = err;
            if (mode !== 'smtp') throw err;
          } finally {
            transporter.close();
          }
        } catch (err) {
          if (mode !== 'smtp') throw err;
          lastError = err;
        }
      }
      throw lastError || new Error('All SMTP accounts failed');
    },

    getSendSettings(db_) {
      return publicSendSettings(db_ || db, config);
    },

    getEffectiveRatePerMinute() {
      const settings = loadSendSettings(db, config);
      if (settings.sendMode !== 'smtp') return settings.directRatePerMinute || 10;
      const pool = loadSmtpPool(db, config);
      return pool.length ? Math.max(...pool.map((a) => a.ratePerMinute || 60)) : 30;
    },

    getSleepMs() {
      return loadSendSettings(db, config).sleepMs || 0;
    },

    getTestEmailSettings() {
      const s = loadSendSettings(db, config);
      return { enabled: s.testEmailEnabled, every: s.testEvery, destination: s.testDestination };
    },
  };
}
