// Rubicon automation: cron on this server, no outside service.
// Tasks are rows in ai_tasks. A task either names a built-in operation
// (audit, verify_accounts, bounce_sweep, weekly_report, dkim_check, hygiene_scan)
// or carries free text that the suite's own AI translates into API actions.

export const PRESETS = [
  {
    key: 'daily_audit',
    name: 'Daily inbox audit',
    cron: '0 9 * * *',
    preset: 'audit',
    text: 'Audit the sender and post the health index to notifications.',
    description: 'Every morning at 09:00: score auth, list, reputation and engagement, learn from the last campaign and raise suggestions.',
  },
  {
    key: 'smtp_health',
    name: 'SMTP health sweep',
    cron: '0 */6 * * *',
    preset: 'verify_accounts',
    text: 'Verify every sender in the pool and cool down dead accounts.',
    description: 'Every six hours: handshake every enabled mailbox. Dead senders are cooled down before a campaign finds them.',
  },
  {
    key: 'bounce_sweep',
    name: 'Bounce sweep',
    cron: '15 * * * *',
    preset: 'bounce_sweep',
    text: 'Classify new bounces and suppress hard failures.',
    description: 'Hourly: classify bounce reasons, suppress hard failures and remember the pattern.',
  },
  {
    key: 'weekly_report',
    name: 'Weekly Telegram report',
    cron: '0 8 * * 1',
    preset: 'weekly_report',
    text: 'Send the weekly Rubicon report to Telegram.',
    description: 'Monday 08:00: one branded report with sends, opens, clicks, bounces, health index and the next action.',
  },
  {
    key: 'dkim_guard',
    name: 'DKIM guard',
    cron: '30 7 * * *',
    preset: 'dkim_check',
    text: 'Check that DKIM is enabled and the DNS record resolves.',
    description: 'Daily: confirm signing is on and the selector still resolves. Raises a notification only when something is wrong.',
  },
  {
    key: 'list_hygiene',
    name: 'Weekly list hygiene',
    cron: '0 10 * * 0',
    preset: 'hygiene_scan',
    text: 'Scan the list for duplicates, role addresses and invalid syntax.',
    description: 'Sunday 10:00: report duplicate groups, role mailboxes and invalid addresses before the next campaign.',
  },
];

const FIELDS = [
  { min: 0, max: 59 }, // minute
  { min: 0, max: 23 }, // hour
  { min: 1, max: 31 }, // day of month
  { min: 1, max: 12 }, // month
  { min: 0, max: 6 },  // day of week (0 Sunday)
];

function parseField(raw, { min, max }) {
  const out = new Set();
  for (const part of String(raw || '').split(',')) {
    const piece = part.trim();
    if (!piece) return null;
    const [rangePart, stepPart] = piece.split('/');
    const step = stepPart === undefined ? 1 : Number(stepPart);
    if (!Number.isInteger(step) || step < 1) return null;
    let lo, hi;
    if (rangePart === '*') { lo = min; hi = max; }
    else if (rangePart.includes('-')) {
      const [a, b] = rangePart.split('-').map(Number);
      lo = a; hi = b;
    } else {
      lo = Number(rangePart); hi = rangePart === '*' ? max : lo;
    }
    if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < min || hi > max || lo > hi) return null;
    for (let n = lo; n <= hi; n += step) out.add(n);
  }
  return out.size ? out : null;
}

export function parseCron(expr) {
  const parts = String(expr || '').trim().split(/\s+/);
  if (parts.length !== 5) return null;
  const sets = parts.map((p, i) => parseField(p, FIELDS[i]));
  if (sets.some((s) => !s)) return null;
  return sets;
}

function cronMatches(sets, date) {
  const [min, hour, dom, mon, dow] = sets;
  if (!min.has(date.getMinutes()) || !hour.has(date.getHours()) || !mon.has(date.getMonth() + 1)) return false;
  const dayOk = dom.has(date.getDate());
  const weekOk = dow.has(date.getDay());
  // Standard cron: if both day fields are restricted, either may match.
  const domStar = sets[2].size === 31;
  const dowStar = sets[4].size === 7;
  if (domStar && dowStar) return true;
  if (domStar) return weekOk;
  if (dowStar) return dayOk;
  return dayOk || weekOk;
}

export function nextCron(expr, from = new Date()) {
  const sets = parseCron(expr);
  if (!sets) return null;
  const d = new Date(from.getTime());
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 1);
  const limit = 366 * 24 * 60;
  for (let i = 0; i < limit; i++) {
    if (cronMatches(sets, d)) return d.toISOString();
    d.setMinutes(d.getMinutes() + 1);
  }
  return null;
}

export function describeCron(expr) {
  const parts = String(expr || '').trim().split(/\s+/);
  if (parts.length !== 5) return '';
  const [m, h, dom, mon, dow] = parts;
  if (m === '0' && h === '9' && dom === '*' && mon === '*' && dow === '*') return 'Daily at 09:00';
  if (m === '0' && h === '*/6' && dom === '*' && mon === '*' && dow === '*') return 'Every 6 hours';
  if (m === '15' && h === '*' && dom === '*' && mon === '*' && dow === '*') return 'Hourly at :15';
  if (m === '0' && h === '8' && dom === '*' && mon === '*' && dow === '1') return 'Mondays at 08:00';
  if (m === '30' && h === '7' && dom === '*' && mon === '*' && dow === '*') return 'Daily at 07:30';
  if (m === '0' && h === '10' && dom === '*' && mon === '*' && dow === '0') return 'Sundays at 10:00';
  return `Cron ${expr}`;
}

export function nextRun(task, from = new Date()) {
  if (task?.cron) return nextCron(task.cron, from);
  const base = task?.run_at ? new Date(task.run_at) : from;
  if (task?.repeat === 'daily') return new Date(base.getTime() + 86400000).toISOString();
  if (task?.repeat === 'weekly') return new Date(base.getTime() + 7 * 86400000).toISOString();
  if (task?.repeat === 'hourly') return new Date(base.getTime() + 3600000).toISOString();
  return null;
}

export function installPreset(db, key, { runAt = null } = {}) {
  const preset = PRESETS.find((p) => p.key === key);
  if (!preset) return null;
  const existing = db.prepare("SELECT id FROM ai_tasks WHERE preset = ? AND status != 'done' LIMIT 1").get(preset.preset);
  if (existing) return { id: existing.id, existing: true };
  const at = nextCron(preset.cron, new Date()) || new Date(Date.now() + 60000).toISOString();
  const runAtValue = runAt || at;
  const now = new Date().toISOString();
  const r = db.prepare(`
    INSERT INTO ai_tasks (name, text, run_at, repeat, cron, preset, status, last_result, created_at, updated_at)
    VALUES (?, ?, ?, '', ?, ?, 'pending', '', ?, ?)
  `).run(preset.name, preset.text, runAtValue, preset.cron, preset.preset, now, now);
  return { id: Number(r.lastInsertRowid), existing: false, runAt: runAtValue };
}

export function presetFor(presetKey) {
  return PRESETS.find((p) => p.preset === presetKey) || null;
}
