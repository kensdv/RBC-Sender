// Inbox readiness: the pre-send gate that keeps a letter out of the spam folder.
// It reads the actual draft, the actual engine and the actual list - no guesses.

const SPAM_WORDS = [
  'free', 'winner', 'winning', 'won', 'prize', 'cash', 'money', 'credit', 'loan',
  'debt', 'refinance', 'bankruptcy', 'viagra', 'casino', 'poker', 'gambling',
  'guarantee', 'guaranteed', '100%', 'risk-free', 'no obligation', 'limited time',
  'act now', "don't delete", 'urgent', 'priority', 'confidential', 'secret',
  'income', 'profit', 'investment', 'earn', 'make money', 'fast cash', 'easy money',
  'work from home', 'opportunity', 'offer expires', 'trial', 'subscription',
  'click here', 'this is not spam', 'you have been selected', 'congratulations',
  'bonus', 'discount', 'cheap', 'affordable', 'lowest price', 'bargain', 'clearance',
  'sale', 'gift', 'free gift', 'xxx', 'adult', 'porn', 'sex', 'hot', 'sexy', 'naked', 'nude',
];

const stripTags = (html) => String(html || '')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/gi, ' ')
  .replace(/&[a-z]+;/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const check = (id, label, ok, detail, weight = 5, fix = '') => ({ id, label, ok, detail, weight, fix });

export function scoreInbox(db, { subject = '', html = '', text = '', campaignId = null } = {}) {
  const settings = db.prepare(`SELECT send_mode, dkim_enabled, dkim_domain, dkim_selector, dkim_key_encrypted,
      track_opens, track_clicks, warmup_enabled, max_per_hour, max_per_day, parallel_sends
    FROM send_settings WHERE id = 1`).get() || {};
  const sendMode = settings.send_mode || 'smtp';
  const providerSigned = ['graph', 'gmail', 'api'].includes(sendMode)
    || /(sendgrid|mailgun|amazonaws|ses|postmark|brevo|sparkpost|mandrill|gmail|google|outlook|office365|zoho|mailjet)/i
      .test(db.prepare('SELECT host FROM smtp_accounts WHERE enabled = 1').all().map((a) => a.host || '').join(' '));

  const htmlText = stripTags(html);
  const bodyText = String(text || '').trim() || htmlText;
  const haystack = `${subject}\n${bodyText}\n${htmlText}`.toLowerCase();
  const checks = [];
  const warnings = [];
  const blockers = [];

  // ── Subject ────────────────────────────────────────────────────────────────
  const subj = String(subject || '').trim();
  checks.push(check('subject', 'Subject line exists', subj.length > 0, subj ? `${subj.length} chars` : 'No subject - campaigns cannot queue without one.', 10, 'Write a specific subject with a real benefit.'));
  if (!subj) blockers.push('Subject is empty.');
  else {
    if (subj.length > 90) { checks.push(check('subject-length', 'Subject length', false, `${subj.length} chars - mobile truncates after ~40.`, 5, 'Aim for 35-68 characters.')); warnings.push('Subject is too long for mobile inboxes.'); }
    else checks.push(check('subject-length', 'Subject length', true, `${subj.length} chars`, 4));

    const caps = subj.replace(/[^A-Za-z]/g, '');
    if (caps.length > 5 && caps === caps.toUpperCase()) { checks.push(check('subject-caps', 'No ALL CAPS subject', false, 'The whole subject is upper-case.', 7, 'Use sentence case.')); warnings.push('ALL CAPS subject reads as shouting.'); }
    else checks.push(check('subject-caps', 'No ALL CAPS subject', true, 'Sentence case', 4));

    const bangs = (subj.match(/!/g) || []).length;
    if (bangs > 1) { checks.push(check('subject-bangs', 'Restrained punctuation', false, `${bangs} exclamation marks.`, 4, 'Keep one at most.')); warnings.push('Too many exclamation marks in the subject.'); }
    else checks.push(check('subject-bangs', 'Restrained punctuation', true, 'Calm punctuation', 3));

    if (/re:|fw:|fwd:/i.test(subj)) warnings.push('A fake Re:/Fwd: prefix can help opens, but only use it when the thread is real.');
  }

  // ── Content ────────────────────────────────────────────────────────────────
  const found = SPAM_WORDS.filter((w) => haystack.includes(w));
  const hardTriggers = found.filter((w) => ['free', 'act now', 'guarantee', '100%', 'risk-free', 'winner', 'cash', 'viagra', 'casino', 'click here'].includes(w));
  if (hardTriggers.length) {
    checks.push(check('spam-words', 'Spam lexicon', false, `Hard triggers: ${hardTriggers.join(', ')}.`, Math.min(15, hardTriggers.length * 4), 'Replace or remove the flagged words.'));
    warnings.push(`Spam-trigger words: ${hardTriggers.join(', ')}.`);
  } else if (found.length) {
    checks.push(check('spam-words', 'Spam lexicon', true, `Soft words only: ${found.slice(0, 6).join(', ')}.`, 6));
  } else checks.push(check('spam-words', 'Spam lexicon', true, 'No trigger words found.', 8));

  const words = bodyText.split(/\s+/).filter(Boolean).length;
  checks.push(check('body-length', 'Enough substance', words >= 40, `${words} words`, 5, 'A real letter usually needs 40+ words.'));
  if (words < 40) warnings.push('The letter is very short - receivers see thin content as risky.');

  const placeholder = /\[(firstname|lastname|company|first_name|last_name)\]|\+\+rbc_/i.test(`${subject} ${html} ${text}`);
  checks.push(check('personalisation', 'Real personalisation', placeholder, placeholder ? 'Placeholders present' : 'No personalisation tokens', 4, 'Use [Firstname] or [Company] where the data exists.'));
  if (!placeholder && words > 80) warnings.push('No personalisation tokens - the letter reads like a blast.');

  const images = (String(html).match(/<img\b/gi) || []).length;
  const links = (String(html).match(/<a\b/gi) || []).length;
  const visibleText = htmlText.length;
  if (images > 0 && visibleText < 180) {
    checks.push(check('image-text', 'Text survives blocked images', false, `${images} image(s), only ${visibleText} chars of text.`, 10, 'Add real text; never send an image-only letter.'));
    warnings.push('Image-heavy letter - many inboxes block images by default.');
  } else checks.push(check('image-text', 'Text survives blocked images', true, `${images} image(s), ${visibleText} chars of text`, 6));

  if (links > 12) {
    checks.push(check('links', 'Link count', false, `${links} links - link-heavy mail looks promotional.`, 5, 'Keep links under 10 and make one the primary CTA.'));
    warnings.push('Too many links.');
  } else checks.push(check('links', 'Link count', true, `${links} link(s)`, 4));

  if (!String(text || '').trim() && html) {
    checks.push(check('plain-text', 'Plain-text twin', false, 'HTML only - no text part.', 7, 'Add a plain-text body; multipart mail scores better.'));
    warnings.push('No plain-text alternative.');
  } else checks.push(check('plain-text', 'Plain-text twin', true, text ? 'Text part present' : 'Text body only', 6));

  if (!/\bunsubscribe\b/i.test(`${html} ${text}`) && !/\bpreferences\b/i.test(`${html} ${text}`)) {
    // List-Unsubscribe headers are always sent, so this is a soft warning.
    checks.push(check('unsubscribe', 'Visible opt-out', false, 'No visible unsubscribe line (headers still sent).', 4, 'Add a quiet unsubscribe line for trust.'));
    warnings.push('No visible unsubscribe line.');
  } else checks.push(check('unsubscribe', 'Visible opt-out', true, 'Unsubscribe path present', 5));

  // ── Authentication ─────────────────────────────────────────────────────────
  if (providerSigned) {
    checks.push(check('dkim', 'Domain authentication', true, `${sendMode.toUpperCase()} signs with the provider DKIM.`, 12));
  } else if (settings.dkim_enabled && settings.dkim_key_encrypted) {
    checks.push(check('dkim', 'Domain authentication', true, `DKIM ${settings.dkim_domain || ''} ${settings.dkim_selector ? `(${settings.dkim_selector})` : ''}`, 12));
  } else {
    checks.push(check('dkim', 'Domain authentication', false, 'DKIM is not signing this mail.', 15, 'Generate a DKIM key and publish the TXT record.'));
    warnings.push('DKIM missing - the strongest inbox signal is absent.');
    if (sendMode === 'direct' || sendMode === 'socks5') blockers.push('Direct MX without DKIM will land in spam.');
  }

  // ── Audience + pacing ──────────────────────────────────────────────────────
  const globalList = db.prepare(`SELECT COUNT(*) total,
      SUM(CASE WHEN consent_confirmed = 1 AND suppressed = 0 AND valid_syntax = 1 THEN 1 ELSE 0 END) sendable
      FROM recipients`).get();
  const campaignList = campaignId
    ? db.prepare(`SELECT COUNT(*) total,
        SUM(CASE WHEN r.consent_confirmed = 1 AND r.suppressed = 0 AND r.valid_syntax = 1 THEN 1 ELSE 0 END) sendable
        FROM deliveries d JOIN recipients r ON r.id = d.recipient_id WHERE d.campaign_id = ?`).get(Number(campaignId))
    : null;
  // A draft has no deliveries yet; fall back to the real audience.
  const list = campaignList?.total ? campaignList : globalList;
  const sendable = list?.sendable || 0;
  checks.push(check('audience', 'Sendable audience', sendable > 0, `${sendable} sendable of ${list?.total || 0}`, 8, 'Import confirmed, unsuppressed contacts.'));
  if (!sendable) blockers.push('No sendable recipients.');

  const hourCap = Number(settings.max_per_hour) || 0;
  if (hourCap > 0 && sendable > hourCap) {
    warnings.push(`The list (${sendable}) is larger than the hourly cap (${hourCap}) - delivery will span multiple hours.`);
  }
  if (settings.warmup_enabled) checks.push(check('warmup', 'Warm-up active', true, 'Volume ramps automatically.', 6));
  else if (sendable > 200) warnings.push('Warm-up is off and the audience is large - ramp volume on a new domain.');

  // ── Score ──────────────────────────────────────────────────────────────────
  const totalWeight = checks.reduce((n, c) => n + c.weight, 0) || 1;
  const earned = checks.reduce((n, c) => n + (c.ok ? c.weight : 0), 0);
  let score = Math.round((earned / totalWeight) * 100);
  if (blockers.length) score = Math.min(score, 49);
  score = Math.max(0, Math.min(100, score));
  const grade = score >= 90 ? 'INBOX READY' : score >= 75 ? 'STRONG' : score >= 60 ? 'NEEDS WORK' : score >= 40 ? 'RISKY' : 'DO NOT SEND';

  return {
    score, grade, checks, warnings, blockers,
    spamWords: found.slice(0, 20),
    stats: { words, images, links, sendable, total: list?.total || 0, sendMode },
  };
}
