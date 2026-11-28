import { pushEvent, listEvents } from './events.js';
import { decryptSecret, encryptSecret } from './crypto.js';
import { escapeHtml } from './placeholders.js';
import { recordActivity, studyCampaign, runBrain } from './ai-core.js';

// Events worth a Telegram message. Opens are included once per recipient by
// the tracker, so this stays useful instead of becoming a firehose.
const TG_KEYS = new Set(['campaign_start', 'campaign_queued', 'campaign_done', 'campaign_fail', 'open', 'click', 'bounce', 'unsubscribe', 'smtp_check', 'ai_task']);

function getInt(db, key) {
  return db.prepare('SELECT value FROM integrations WHERE key = ?').get(key)?.value || '';
}
function setInt(db, key, value) {
  db.prepare('INSERT INTO integrations (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
}

export function telegramStatus(db, config) {
  const enc = getInt(db, 'telegram_bot_token');
  const chatId = getInt(db, 'telegram_chat_id');
  return { configured: Boolean(enc && chatId), chatId };
}

export function saveTelegram(db, config, { botToken, chatId }) {
  if (typeof botToken === 'string' && botToken.trim()) {
    setInt(db, 'telegram_bot_token', encryptSecret(botToken.trim(), config.credentialKey));
  }
  if (chatId !== undefined) setInt(db, 'telegram_chat_id', String(chatId || '').trim().slice(0, 64));
  return telegramStatus(db, config);
}

export async function sendTelegram(db, config, text, { notifyOnFail = true } = {}) {
  const enc = getInt(db, 'telegram_bot_token');
  const chatId = getInt(db, 'telegram_chat_id');
  if (!enc || !chatId) return { ok: false, error: 'Telegram not configured' };
  let token;
  try { token = decryptSecret(enc, config.credentialKey); } catch { return { ok: false, error: 'Token decrypt failed - check CREDENTIAL_KEY' }; }
  try {
    const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true }),
      signal: AbortSignal.timeout(10000),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) return { ok: false, error: j.description || `HTTP ${r.status}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Rubicon report language. Tight lines, a left-edge marker, real numbers,
// no generic assistant emoji, no "AI summary" voice.
// ─────────────────────────────────────────────────────────────────────────────
const e = escapeHtml;
const RULE = '────────────────────';
const clock = () => new Date().toLocaleString('en-GB', { hour12: false });
const head = (label) => `◤ <b>RUBICON</b> · <b>${e(label)}</b>`;
const foot = () => `<i>Rubicon Email Suite</i>`;

function row(label, value) {
  return `<b>${e(label)}</b>  ${value}`;
}

function fmtStats(stats) {
  const map = {};
  for (const s of stats || []) map[s.status] = s.c;
  const sent = map.sent || 0, failed = map.failed || 0, queued = (map.queued || 0) + (map.sending || 0);
  const total = sent + failed + queued + (map.suppressed || 0);
  const rate = total ? Math.round((sent / total) * 100) : 0;
  return { sent, failed, queued, total, rate };
}

export function formatEvent(kind, d = {}) {
  switch (kind) {
    case 'campaign_start':
      return [
        head('CAMPAIGN STARTED'), RULE,
        row('Letter', `<b>${e(d.name)}</b>`),
        row('Subject', e(d.subject || '(no subject)')),
        row('Reach', `<b>${d.total ?? '?'}</b>`),
        row('Engine', e(String(d.engine || '-').toUpperCase())),
        row('Time', clock()), foot(),
      ].join('\n');
    case 'campaign_queued':
      return [
        head('CAMPAIGN QUEUED'), RULE,
        row('Letter', `<b>${e(d.name)}</b>`),
        row('Subject', e(d.subject || '(no subject)')),
        row('Deliveries', `<b>${d.total ?? '?'}</b>`),
        d.scheduledFor ? row('Starts', e(new Date(d.scheduledFor).toLocaleString('en-GB', { hour12: false }))) : row('Starts', 'now'),
        row('Time', clock()), foot(),
      ].join('\n');
    case 'campaign_done': {
      const s = fmtStats(d.stats);
      return [
        head('CAMPAIGN FINISHED'), RULE,
        row('Letter', `<b>${e(d.name)}</b>`),
        row('Sent', `<b>${s.sent}</b>`),
        row('Failed', `<b>${s.failed}</b>`),
        row('Left', `${s.queued}`),
        row('Accepted', `<b>${s.rate}%</b>`),
        row('Time', clock()), foot(),
      ].join('\n');
    }
    case 'campaign_fail':
      return [
        head('CAMPAIGN FAILED'), RULE,
        row('Letter', `<b>${e(d.name)}</b>`),
        row('Subject', e(d.subject || '(no subject)')),
        row('Cause', e(d.error || 'unknown error')),
        row('Time', clock()), foot(),
      ].join('\n');
    case 'open':
      return [
        head('LETTER OPENED'), RULE,
        row('Recipient', `<code>${e(d.email)}</code>`),
        row('Campaign', e(d.name || `#${d.campaignId ?? '?'}`)),
        row('Time', clock()), foot(),
      ].join('\n');
    case 'click':
      return [
        head('LINK CLICKED'), RULE,
        row('Recipient', `<code>${e(d.email)}</code>`),
        row('Target', `<code>${e(String(d.target || '').slice(0, 160))}</code>`),
        d.name ? row('Campaign', e(d.name)) : '',
        row('Time', clock()), foot(),
      ].filter(Boolean).join('\n');
    case 'bounce':
      return [
        head('BOUNCE'), RULE,
        row('Recipient', `<code>${e(d.email)}</code>`),
        row('Class', e(String(d.classification || d.kind || 'bounce').toUpperCase())),
        row('Reason', e(String(d.reason || '').slice(0, 300) || 'not given')),
        row('Time', clock()), foot(),
      ].join('\n');
    case 'unsubscribe':
      return [
        head('UNSUBSCRIBED'), RULE,
        row('Recipient', `<code>${e(d.email)}</code>`),
        row('Time', clock()), foot(),
      ].join('\n');
    case 'smtp_check':
      return d.ok
        ? [head('SENDER LIVE'), RULE, row('Account', e(d.label || d.host || 'account')), row('Host', e(d.host || '-')), row('Time', clock()), foot()].join('\n')
        : [head('SENDER DEAD'), RULE, row('Account', e(d.label || d.host || 'account')), row('Host', e(d.host || '-')), row('Cause', e(d.error || 'handshake failed')), row('Time', clock()), foot()].join('\n');
    case 'ai_task':
      return [
        head(d.error ? 'AUTOMATION FAILED' : 'AUTOMATION RAN'), RULE,
        row('Task', e(String(d.text || '').slice(0, 180))),
        row(d.error ? 'Cause' : 'Result', e(String(d.error || d.result || '-').slice(0, 500))),
        row('Time', clock()), foot(),
      ].join('\n');
    default:
      return `${head('EVENT')}\n${RULE}\n${e(d.message || kind)}\n${foot()}`;
  }
}

// One branded report for the daily audit / weekly digest.
export function formatDigest(snapshot) {
  const c = snapshot?.counts || {};
  const health = snapshot?.health ?? 0;
  const mark = health >= 70 ? '●' : health >= 45 ? '◐' : '○';
  return [
    head('OPERATIONS REPORT'), RULE,
    row('Health', `<b>${mark} ${health}/100</b>`),
    row('Contacts', `${c.confirmed || 0} confirmed / ${c.recipients || 0}`),
    row('Sent', `<b>${c.sent || 0}</b>`),
    row('Open', `${snapshot?.openRate || 0}%`),
    row('Click', `${snapshot?.clickRate || 0}%`),
    row('Bounce', `${snapshot?.bounceRate || 0}%`),
    row('Complaint', `${snapshot?.complaintRate || 0}%`),
    row('Senders', `${c.accountsLive || 0} live / ${c.accounts || 0}`),
    row('DKIM', snapshot?.dkim?.enabled && snapshot?.dkim?.configured ? 'ON' : 'MISSING'),
    RULE,
    `<i>Next: ${e(nextAction(snapshot))}</i>`,
    foot(),
  ].join('\n');
}

export function nextAction(s) {
  if (!s) return 'run the audit';
  if (!s.dkim?.configured) return 'set up DKIM';
  if ((s.counts?.accountsDead || 0) > 0) return 'clean the sender pool';
  if ((s.bounceRate || 0) > 3) return 'clean the list';
  if ((s.openRate || 0) < 15 && (s.counts?.sent || 0) >= 50) return 'rewrite the subject';
  if ((s.counts?.queued || 0) > 0) return 'watch the live queue';
  return 'send the next campaign';
}

// Single entry point: live console, activity log, notification stream, Telegram.
export function createEmitter({ db, config }) {
  return function emit(kind, data = {}) {
    pushEvent(kind, data);
    try {
      db.prepare('INSERT INTO activity_log (ts, kind, data_json) VALUES (?, ?, ?)')
        .run(Date.now(), kind, JSON.stringify(data ?? {}));
      db.prepare('DELETE FROM activity_log WHERE id NOT IN (SELECT id FROM activity_log ORDER BY id DESC LIMIT 2000)').run();
    } catch { /* activity logging must never break a send */ }
    try { recordActivity(db, kind, data); } catch { /* notifications are best-effort */ }
    // A finished campaign is the best moment to learn. Study it, then refresh
    // the suggestion board so the notification bell is already current.
    if (kind === 'campaign_done' && data?.campaignId) {
      try { studyCampaign(db, data.campaignId); runBrain(db); } catch { /* learning is best-effort */ }
    }
    if (!TG_KEYS.has(kind)) return;
    if (kind === 'smtp_check' && data.ok) return; // only dead senders are worth a ping
    const text = formatEvent(kind, data);
    sendTelegram(db, config, text).then((res) => {
      if (!res.ok) pushEvent('telegram_fail', { error: res.error });
    }).catch(() => {});
  };
}

export { listEvents };
