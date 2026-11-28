import { DEFAULT_AI_RULES } from './default-ai-rules.js';

// ─────────────────────────────────────────────────────────────────────────────
// Rubicon core memory.
// The constitution and everything the machine learns live here, on the server.
// The panel can read them, never edit them. That is the point.
// ─────────────────────────────────────────────────────────────────────────────

export const CORE_RULES = DEFAULT_AI_RULES;

const nowIso = () => new Date().toISOString();
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 1000) / 10 : 0);

export function listMemory(db, limit = 30) {
  try {
    return db.prepare('SELECT id, key, kind, title, detail, weight, updated_at FROM ai_memory ORDER BY weight DESC, updated_at DESC LIMIT ?').all(limit);
  } catch { return []; }
}

// The rules every AI call receives. Core + what this sender taught the machine.
export function getCoreRules(db) {
  const learned = listMemory(db, 12);
  if (!learned.length) return CORE_RULES;
  const lines = learned.map((m) => `- [${m.kind}] ${m.title}: ${m.detail}`).join('\n');
  return `${CORE_RULES}\n\nMACHINE MEMORY - learned from this sender's own campaigns, bounces and errors. Treat as standing rules:\n${lines}`;
}

export function remember(db, { key, kind = 'lesson', title, detail, weight = 1 }) {
  if (!key || !title) return null;
  const at = nowIso();
  db.prepare(`
    INSERT INTO ai_memory (key, kind, title, detail, weight, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET
      kind = excluded.kind, title = excluded.title, detail = excluded.detail,
      weight = excluded.weight, updated_at = excluded.updated_at
  `).run(String(key).slice(0, 160), String(kind).slice(0, 30), String(title).slice(0, 300), String(detail || '').slice(0, 2000), clamp(Number(weight) || 1, 0, 100), at, at);
  return key;
}

export function notify(db, { kind = 'info', title, body = '', tone = 'info', dedupe = '', action = null, source = 'rubicon_ai' }) {
  if (!title) return null;
  const at = nowIso();
  const actionJson = action ? JSON.stringify(action) : '';
  try {
    if (dedupe) {
      const existing = db.prepare('SELECT id FROM notifications WHERE dedupe_key = ?').get(String(dedupe).slice(0, 200));
      if (existing) return existing.id;
    }
    const r = db.prepare(`
      INSERT INTO notifications (source, kind, title, body, tone, dedupe_key, action_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(source, String(kind).slice(0, 40), String(title).slice(0, 300), String(body || '').slice(0, 4000), String(tone).slice(0, 20), dedupe ? String(dedupe).slice(0, 200) : null, actionJson, at);
    db.prepare('DELETE FROM notifications WHERE id NOT IN (SELECT id FROM notifications ORDER BY id DESC LIMIT 400)').run();
    return Number(r.lastInsertRowid);
  } catch { return null; }
}

// Turn real send activity into the notification stream the panel listens to.
const ACTIVITY = {
  send_ok: (d) => ({ kind: 'send', tone: 'success', title: `Letter delivered${d.email ? ` to ${d.email}` : ''}`, body: [d.name && `Campaign: ${d.name}`, d.subject && `Subject: ${d.subject}`].filter(Boolean).join('\n') }),
  send_fail: (d) => ({ kind: 'send_fail', tone: 'error', title: `Send failed${d.email ? ` - ${d.email}` : ''}`, body: String(d.error || 'The engine rejected the message.').slice(0, 600) }),
  test_send: (d) => ({ kind: 'test_send', tone: 'success', title: `Test SMTP accepted${d.to ? ` for ${d.to}` : ''}`, body: String(d.mode || d.response || 'The active engine accepted the test message.').slice(0, 400) }),
  smtp_check: (d) => d.ok
    ? { kind: 'smtp_ok', tone: 'success', title: `SMTP live: ${d.label || d.host || 'account'}`, body: [d.host, d.campaignId && `Campaign #${d.campaignId}`].filter(Boolean).join(' · ') }
    : { kind: 'smtp_dead', tone: 'error', title: `SMTP dead: ${d.label || d.host || 'account'}`, body: String(d.error || 'Handshake failed. The account was cooled down.').slice(0, 600) },
  open: (d) => ({ kind: 'open', tone: 'info', title: `Opened${d.email ? ` by ${d.email}` : ''}`, body: d.name ? `Campaign: ${d.name}` : 'Tracking pixel fired.' }),
  click: (d) => ({ kind: 'click', tone: 'success', title: `Link clicked${d.email ? ` by ${d.email}` : ''}`, body: String(d.target || '').slice(0, 500) }),
  bounce: (d) => ({ kind: 'bounce', tone: 'error', title: `Bounce${d.email ? `: ${d.email}` : ''}`, body: [d.classification && `Class: ${d.classification}`, d.reason && String(d.reason).slice(0, 500)].filter(Boolean).join('\n') }),
  unsubscribe: (d) => ({ kind: 'unsubscribe', tone: 'warning', title: `Unsubscribed${d.email ? `: ${d.email}` : ''}`, body: 'Removed from future sends.' }),
  sorter: (d) => {
    if (d.clean == null && d.total == null && d.duplicates == null) return null;
    return { kind: 'sort', tone: 'success', title: 'List sorted', body: [d.clean != null && `${d.clean} clean`, d.duplicates != null && `${d.duplicates} duplicates`, d.invalid != null && `${d.invalid} invalid`].filter(Boolean).join(' · ') };
  },
  sort_done: (d) => ({ kind: 'sort', tone: 'success', title: 'List sorted', body: [d.clean != null && `${d.clean} clean`, d.duplicates != null && `${d.duplicates} duplicates`, d.invalid != null && `${d.invalid} invalid`].filter(Boolean).join(' · ') }),
  import: (d) => ({ kind: 'import', tone: 'success', title: `Contacts imported${d.list ? ` to ${d.list}` : ''}`, body: `${d.imported ?? 0} added${d.merged ? `, ${d.merged} merged` : ''}${d.errors ? `, ${d.errors} rejected` : ''}.` }),
  campaign_start: (d) => ({ kind: 'campaign', tone: 'info', title: `Campaign started${d.name ? `: ${d.name}` : ''}`, body: `${d.total ?? '?'} recipients · ${d.engine || 'engine'}` }),
  campaign_done: (d) => ({ kind: 'campaign', tone: 'success', title: `Campaign finished${d.name ? `: ${d.name}` : ''}`, body: (d.stats || []).map((s) => `${s.status}: ${s.c}`).join(' · ') }),
  campaign_fail: (d) => ({ kind: 'campaign', tone: 'error', title: `Campaign failed${d.name ? `: ${d.name}` : ''}`, body: String(d.error || '').slice(0, 600) }),
  ai_task: (d) => ({ kind: 'automation', tone: d.error ? 'error' : 'success', title: `Automation ${d.error ? 'failed' : 'ran'}${d.text ? `: ${String(d.text).slice(0, 100)}` : ''}`, body: String(d.error || d.result || '').slice(0, 1000) }),
};

export function recordActivity(db, kind, data = {}) {
  const make = ACTIVITY[kind];
  if (!make) return null;
  const n = make(data || {});
  if (!n) return null;
  // Activity notifications are real events, not suggestions; no dedupe.
  return notify(db, { ...n, source: 'rubicon_ai' });
}

// ─────────────────────────────────────────────────────────────────────────────
// The audit: one honest picture of the sender, built from real rows.
// ─────────────────────────────────────────────────────────────────────────────
export function auditSnapshot(db) {
  const one = (sql, ...p) => { try { return db.prepare(sql).get(...p) || {}; } catch { return {}; } };
  const all = (sql, ...p) => { try { return db.prepare(sql).all(...p) || []; } catch { return []; } };

  const settings = one('SELECT send_mode, dkim_enabled, dkim_domain, dkim_selector, dkim_key_encrypted, track_opens, track_clicks, warmup_enabled, warmup_started_at, max_per_hour, max_per_day, timezone, parallel_sends FROM send_settings WHERE id = 1');
  const counts = {
    recipients: one('SELECT COUNT(*) c FROM recipients').c || 0,
    confirmed: one('SELECT COUNT(*) c FROM recipients WHERE consent_confirmed = 1').c || 0,
    suppressed: one('SELECT COUNT(*) c FROM recipients WHERE suppressed = 1').c || 0,
    invalid: one('SELECT COUNT(*) c FROM recipients WHERE valid_syntax = 0').c || 0,
    campaigns: one('SELECT COUNT(*) c FROM campaigns').c || 0,
    sent: one("SELECT COUNT(*) c FROM deliveries WHERE status = 'sent'").c || 0,
    failed: one("SELECT COUNT(*) c FROM deliveries WHERE status = 'failed'").c || 0,
    queued: one("SELECT COUNT(*) c FROM deliveries WHERE status IN ('queued','sending')").c || 0,
    bounces: one('SELECT COUNT(*) c FROM bounces').c || 0,
    complaints: one("SELECT COUNT(*) c FROM bounces WHERE kind = 'complaint' OR classification = 'complaint'").c || 0,
    opens: one("SELECT COUNT(*) c FROM tracking_events WHERE kind = 'open'").c || 0,
    clicks: one("SELECT COUNT(*) c FROM tracking_events WHERE kind = 'click'").c || 0,
    accounts: one('SELECT COUNT(*) c FROM smtp_accounts').c || 0,
    accountsLive: one('SELECT COUNT(*) c FROM smtp_accounts WHERE enabled = 1').c || 0,
    accountsDead: one("SELECT COUNT(*) c FROM smtp_accounts WHERE enabled = 1 AND fails > 0 AND (cooldown_until IS NULL OR cooldown_until > datetime('now'))").c || 0,
  };
  const openRate = pct(counts.opens, counts.sent);
  const clickRate = pct(counts.clicks, counts.sent);
  const bounceRate = pct(counts.bounces, counts.sent);
  const complaintRate = pct(counts.complaints, counts.sent);

  const recent = all(`SELECT c.id, c.name, c.subject, c.status,
      SUM(CASE WHEN d.status = 'sent' THEN 1 ELSE 0 END) AS sent,
      SUM(CASE WHEN d.status = 'failed' THEN 1 ELSE 0 END) AS failed
    FROM campaigns c LEFT JOIN deliveries d ON d.campaign_id = c.id
    GROUP BY c.id ORDER BY c.id DESC LIMIT 5`);
  const accounts = all('SELECT id, label, host, enabled, fails, cooldown_until, last_error FROM smtp_accounts ORDER BY fails DESC, id LIMIT 8');
  const topBounce = all("SELECT classification, COUNT(*) c FROM bounces GROUP BY classification ORDER BY c DESC LIMIT 4");

  // Health index: auth, list, engine, engagement, reputation. 0-100.
  const providerSigned = ['graph', 'gmail', 'api'].includes(settings.send_mode || 'smtp');
  let health = 40;
  if (settings.dkim_key_encrypted) health += 10;
  if (settings.dkim_enabled) health += 10;
  if (providerSigned) health += 5;
  if (counts.accountsLive > 0) health += 10;
  if (counts.suppressed > 0) health += 3;
  if (counts.confirmed > 0) health += 4;
  if (openRate >= 20) health += 8; else if (openRate >= 10) health += 4;
  if (bounceRate <= 2) health += 8; else if (bounceRate <= 5) health += 3; else health -= 6;
  if (complaintRate > 0.3) health -= 10;
  if (counts.accountsDead > 0) health -= Math.min(12, counts.accountsDead * 4);
  health = clamp(Math.round(health), 0, 100);

  return {
    at: nowIso(), settings, counts, openRate, clickRate, bounceRate, complaintRate,
    recent, accounts, topBounce, health,
    dkim: { enabled: Boolean(settings.dkim_enabled), configured: Boolean(settings.dkim_key_encrypted), domain: settings.dkim_domain || '' },
    engine: settings.send_mode || 'smtp',
  };
}

export function auditText(s) {
  const c = s.counts;
  const lines = [
    `RBC HEALTH INDEX ${s.health}/100`,
    `List: ${c.recipients} contacts · ${c.confirmed} confirmed · ${c.suppressed} suppressed`,
    `Mail: ${c.sent} sent · ${c.failed} failed · ${c.queued} queued`,
    `Engagement: ${s.openRate}% open · ${s.clickRate}% click`,
    `Reputation: ${s.bounceRate}% bounce · ${s.complaintRate}% complaint`,
    `Engine: ${String(s.engine).toUpperCase()} · ${c.accountsLive}/${c.accounts} senders live`,
    `Auth: DKIM ${s.dkim.enabled && s.dkim.configured ? 'ON' : 'MISSING'}${s.dkim.domain ? ` (${s.dkim.domain})` : ''}`,
  ];
  if (s.topBounce.length) lines.push(`Bounce mix: ${s.topBounce.map((b) => `${b.classification || 'unknown'} ${b.c}`).join(' · ')}`);
  return lines.join('\n');
}

export function ensureAuditNotification(db) {
  const s = auditSnapshot(db);
  const id = notify(db, {
    kind: 'audit',
    tone: s.health >= 70 ? 'success' : s.health >= 45 ? 'warning' : 'error',
    title: `Grand audit complete - RBC Health ${s.health}/100`,
    body: `${auditText(s)}\n\nThis is the one-time audit of everything this sender has done. Future suggestions arrive as the machine learns.`,
    dedupe: 'audit:first',
    action: { type: 'run_audit' },
  });
  return { id, snapshot: s };
}

// ─────────────────────────────────────────────────────────────────────────────
// Learning + suggestions. Pure server-side reasoning; no external service.
// ─────────────────────────────────────────────────────────────────────────────
export function runBrain(db) {
  const s = auditSnapshot(db);
  const learned = [];
  const suggested = [];

  const add = (key, kind, title, detail, weight = 1) => {
    remember(db, { key, kind, title, detail, weight });
    learned.push(title);
  };
  const suggest = (dedupe, kind, title, body, tone, action) => {
    const id = notify(db, { kind, title, body, tone, dedupe: `sug:${dedupe}`, action });
    if (id) suggested.push(title);
  };

  // Authentication
  const providerSigned = ['graph', 'gmail', 'api'].includes(s.engine);
  if (!s.dkim.configured && !providerSigned) {
    add('lesson:dkim', 'auth', 'DKIM is missing', `The ${s.engine} engine sends unsigned mail. Receivers cannot verify the domain, so inbox placement suffers.`, 9);
    suggest('dkim', 'suggestion', 'DKIM is not set up', 'Generate a DKIM key and publish the TXT record. Until then every letter is unsigned. This is the highest-leverage fix on the board.', 'warning', { type: 'open_dkim' });
  } else if (s.dkim.configured && !s.dkim.enabled && !providerSigned) {
    add('lesson:dkim-off', 'auth', 'DKIM key exists but signing is off', 'The key is stored but the engine is not signing. Turn DKIM on in SETTINGS.', 7);
    suggest('dkim-off', 'suggestion', 'DKIM key is idle', 'A key is stored but signing is disabled. Enable DKIM before the next campaign.', 'warning', { type: 'open_dkim' });
  } else {
    add('lesson:dkim-ok', 'auth', 'DKIM is healthy', 'Local signing is configured and enabled.', 3);
  }

  // Sender health
  if (s.counts.accountsDead > 0) {
    add('lesson:smtp-dead', 'error', 'Dead senders are still in the pool', `${s.counts.accountsDead} enabled account(s) are failing or cooling down. Preflight will drop them, but the pool should be cleaned.`, 8);
    suggest('smtp-dead', 'suggestion', `${s.counts.accountsDead} sender(s) need attention`, s.accounts.filter((a) => a.fails > 0).slice(0, 4).map((a) => `${a.label || a.host || `#${a.id}`}: ${a.last_error || 'failing'}`).join('\n') || 'Verify the pool and replace dead mailboxes.', 'error', { type: 'goto', tab: 'smtp' });
  } else if (s.counts.accounts > 0) {
    add('lesson:smtp-ok', 'engine', 'Sender pool is live', `${s.counts.accountsLive} enabled sender(s), no cooldowns.`, 3);
  }

  // Errors the sender actually made - learned verbatim, not guessed.
  const errors = db.prepare("SELECT error, COUNT(*) c FROM deliveries WHERE status = 'failed' AND error IS NOT NULL AND error <> '' GROUP BY error ORDER BY c DESC LIMIT 3").all();
  for (const err of errors) {
    const text = String(err.error || '').slice(0, 220);
    add(`error:${text.slice(0, 80)}`, 'error', 'Repeated send failure', `${err.c} delivery attempt(s) failed with: ${text}`, Math.min(10, 4 + err.c));
  }
  if (errors.length) {
    suggest('send-errors', 'suggestion', 'Repeated send failures need a cause', errors.map((e) => `${e.c}x ${String(e.error).slice(0, 160)}`).join('\n'), 'error', { type: 'goto', tab: 'campaign' });
  }

  // Reputation
  if (s.bounceRate > 3) {
    add('lesson:bounce-rate', 'reputation', 'Bounce rate is above 3%', `${s.bounceRate}% of deliveries bounced. Clean the list and stop retrying hard bounces.`, 8);
    suggest('bounce-rate', 'suggestion', `Bounce rate ${s.bounceRate}%`, 'Above 3% starts to damage reputation. Run list hygiene, suppress hard bounces and send the next campaign only to engaged tiers.', 'warning', { type: 'goto', tab: 'bounces' });
  }
  if (s.complaintRate > 0.1) {
    add('lesson:complaint-rate', 'reputation', 'Complaint rate is high', `${s.complaintRate}% complaints. Tighten consent and add a visible unsubscribe path.`, 10);
    suggest('complaint-rate', 'suggestion', `Complaint rate ${s.complaintRate}%`, 'Receivers watch complaints closely. Slow down, target engaged contacts only, and check the unsubscribe path.', 'error', { type: 'goto', tab: 'bounces' });
  }

  // Engagement
  if (s.counts.sent >= 50 && s.openRate < 15) {
    add('lesson:open-rate', 'engagement', 'Open rate is weak', `${s.openRate}% across ${s.counts.sent} sends. Subject and sender identity need work.`, 6);
    suggest('open-rate', 'suggestion', `Open rate ${s.openRate}%`, 'Try a shorter, specific subject and send inside the recipient morning window. Rubicon can draft variants from the letter.', 'info', { type: 'goto', tab: 'compose' });
  }
  if (s.counts.sent >= 20 && s.counts.opens === 0) {
    add('lesson:no-opens', 'tracking', 'No opens recorded', 'Either tracking is off, the public base URL is localhost, or the letters are not reaching inboxes.', 7);
    suggest('no-opens', 'suggestion', 'No opens recorded', 'Check that tracking is on and PUBLIC_BASE_URL is a public address. Then verify inbox placement with a test send.', 'warning', { type: 'goto', tab: 'delivery' });
  }

  // List hygiene
  const unverified = Math.max(0, s.counts.recipients - s.counts.confirmed);
  if (unverified > 0) {
    suggest('unverified', 'suggestion', `${unverified} contact(s) are unconfirmed`, 'Unconfirmed addresses cannot be queued. Confirm consent or remove them before the next campaign.', 'info', { type: 'goto', tab: 'recipients' });
  }
  if (s.counts.suppressed > 0) {
    add('lesson:suppression', 'list', 'Suppression is working', `${s.counts.suppressed} address(es) are suppressed and will not be sent to.`, 2);
  }

  // Automation
  const tasks = db.prepare("SELECT COUNT(*) c FROM ai_tasks WHERE status = 'pending'").get()?.c || 0;
  if (!tasks) {
    suggest('automation', 'suggestion', 'No automation is armed', 'Arm the daily audit and the SMTP health check so the suite watches itself. Automation runs on this server, no outside service.', 'info', { type: 'goto', tab: 'campaign' });
  } else {
    add('lesson:automation', 'automation', 'Automation is armed', `${tasks} scheduled task(s) are waiting.`, 2);
  }

  // The one-time audit is always present, never repeated.
  ensureAuditNotification(db);

  return { snapshot: s, learned, suggested, memory: listMemory(db, 20) };
}

// Lightweight study of a finished campaign: compares it to the sender's average.
export function studyCampaign(db, campaignId) {
  const id = Number(campaignId);
  if (!Number.isFinite(id)) return null;
  const c = db.prepare('SELECT id, name, subject FROM campaigns WHERE id = ?').get(id);
  if (!c) return null;
  const d = db.prepare(`SELECT
      SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) sent,
      SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) failed
    FROM deliveries WHERE campaign_id = ?`).get(id) || {};
  const opens = db.prepare("SELECT COUNT(*) c FROM tracking_events WHERE campaign_id = ? AND kind = 'open'").get(id)?.c || 0;
  const clicks = db.prepare("SELECT COUNT(*) c FROM tracking_events WHERE campaign_id = ? AND kind = 'click'").get(id)?.c || 0;
  const sent = d.sent || 0;
  if (!sent) return null;
  const openRate = pct(opens, sent);
  const clickRate = pct(clicks, sent);
  const avg = db.prepare(`SELECT AVG(rate) r FROM (
      SELECT CAST(COUNT(*) AS REAL) / NULLIF((SELECT COUNT(*) FROM deliveries WHERE campaign_id = t.campaign_id AND status = 'sent'), 0) * 100 AS rate
      FROM tracking_events t WHERE t.kind = 'open' GROUP BY t.campaign_id
    )`).get()?.r || 0;
  const key = `campaign:${id}`;
  const detail = `${c.name || `#${id}`}: ${sent} sent, ${openRate}% open, ${clickRate}% click${d.failed ? `, ${d.failed} failed` : ''}. Sender average open ${Math.round(avg * 10) / 10}%.`;
  remember(db, { key, kind: 'campaign', title: `Campaign ${openRate >= avg ? 'beat' : 'missed'} the average`, detail, weight: openRate >= avg ? 4 : 6 });
  if (openRate < 10 && sent >= 25) {
    notify(db, {
      kind: 'suggestion', tone: 'warning', dedupe: `sug:campaign:${id}`,
      title: `Campaign #${id} opened at only ${openRate}%`,
      body: `The subject or sender identity did not land. Ask Rubicon for subject variants and compare against the best line in the vault.`,
      action: { type: 'goto', tab: 'compose' },
    });
  }
  return { campaignId: id, sent, openRate, clickRate, averageOpen: Math.round(avg * 10) / 10 };
}
