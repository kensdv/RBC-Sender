import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../server/db.js';
import { runBrain, ensureAuditNotification, studyCampaign, getCoreRules } from '../server/ai-core.js';
import { scoreInbox } from '../server/inbox.js';
import { nextCron, parseCron, installPreset, nextRun } from '../server/automation.js';

test('the one-time audit is written once and carries a real health index', () => {
  const db = openDatabase(':memory:');
  const first = ensureAuditNotification(db);
  const second = ensureAuditNotification(db);
  const rows = db.prepare("SELECT * FROM notifications WHERE dedupe_key = 'audit:first'").all();
  assert.equal(rows.length, 1);
  assert.equal(first.id, second.id);
  assert.ok(first.snapshot.health >= 0 && first.snapshot.health <= 100);
  assert.match(rows[0].body, /RBC HEALTH INDEX/);
  db.close();
});

test('the brain learns from state and raises deduplicated suggestions', () => {
  const db = openDatabase(':memory:');
  const result = runBrain(db);
  assert.ok(result.snapshot.health >= 0);
  assert.ok(result.memory.length >= 1);
  const first = db.prepare("SELECT COUNT(*) c FROM notifications WHERE kind = 'suggestion'").get().c;
  assert.ok(first >= 1);
  runBrain(db);
  const second = db.prepare("SELECT COUNT(*) c FROM notifications WHERE kind = 'suggestion'").get().c;
  assert.equal(second, first, 'suggestions are deduplicated');
  const rules = getCoreRules(db);
  assert.match(rules, /RUBICON CONSTITUTION/);
  assert.match(rules, /MACHINE MEMORY/);
  db.close();
});

test('a campaign study remembers the outcome and can suggest a subject fix', () => {
  const db = openDatabase(':memory:');
  const now = new Date().toISOString();
  db.prepare("INSERT INTO campaigns (id, name, subject, status, created_at, updated_at) VALUES (1, 'Test', 'Hello', 'completed', ?, ?)").run(now, now);
  db.prepare("INSERT INTO recipients (id, email, consent_confirmed, created_at, updated_at) VALUES (1, 'a@example.com', 1, ?, ?)").run(now, now);
  db.prepare("INSERT INTO deliveries (campaign_id, recipient_id, status, sent_at) VALUES (1, 1, 'sent', ?)").run(now);
  const result = studyCampaign(db, 1);
  assert.equal(result.sent, 1);
  assert.equal(result.openRate, 0);
  assert.ok(db.prepare("SELECT 1 FROM ai_memory WHERE key = 'campaign:1'").get());
  db.close();
});

test('inbox gate scores a clean letter above a spammy one and blocks empty sends', () => {
  const db = openDatabase(':memory:');
  const bad = scoreInbox(db, { subject: 'FREE CASH WINNER!!!', html: '<p>act now, guaranteed money</p>', text: '' });
  const good = scoreInbox(db, {
    subject: 'Your March statement is ready',
    html: `<table width="600"><tr><td><p>Hello [Firstname], your statement for [Company] is ready.</p><p>${'Details and next steps. '.repeat(20)}</p><a href="https://example.com/statement">View statement</a><p><a href="https://example.com/unsubscribe">Unsubscribe</a></p></td></tr></table>`,
    text: `Hello [Firstname], your statement is ready. ${'Details and next steps. '.repeat(20)} Unsubscribe: https://example.com/unsubscribe`,
  });
  assert.ok(good.score > bad.score, `${good.score} should beat ${bad.score}`);
  assert.ok(good.checks.length > 5);
  const empty = scoreInbox(db, { subject: '', html: '', text: '' });
  assert.ok(empty.blockers.length >= 1);
  assert.equal(empty.grade, 'DO NOT SEND');
  db.close();
});

test('cron parses, schedules and installs a preset once', () => {
  assert.equal(parseCron('0 9 * * *').length, 5);
  assert.equal(parseCron('bad cron'), null);
  const next = nextCron('0 9 * * *', new Date('2026-01-01T08:00:00Z'));
  assert.ok(next && new Date(next).getHours() >= 9);
  assert.equal(nextRun({ run_at: '2026-01-01T00:00:00Z', repeat: 'daily' }, new Date('2026-01-01T00:00:00Z')), '2026-01-02T00:00:00.000Z');

  const db = openDatabase(':memory:');
  const first = installPreset(db, 'daily_audit');
  const second = installPreset(db, 'daily_audit');
  assert.equal(first.existing, false);
  assert.equal(second.existing, true);
  assert.equal(first.id, second.id);
  const row = db.prepare('SELECT cron, preset, name FROM ai_tasks WHERE id = ?').get(first.id);
  assert.equal(row.cron, '0 9 * * *');
  assert.equal(row.preset, 'audit');
  assert.ok(row.name);
  db.close();
});
