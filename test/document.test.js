import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFName } from 'pdf-lib';
import { buildAttachment } from '../server/app.js';

test('AI documents are real PDFs with a clickable button and metadata', async () => {
  const body = Array.from({ length: 70 }, (_, i) => `Line ${i + 1}: account detail and payment instruction.`).join('\n');
  const file = await buildAttachment({
    text: body,
    format: 'PDF',
    preset: 'invoice',
    filename: 'Invoice-Test.pdf',
    company: 'Rubicon Test Co',
    title: 'INVOICE',
    url: 'https://pay.example.com/inv/42',
    footerNote: 'Scanned for spam and viruses.',
  });
  assert.equal(file.contentType, 'application/pdf');
  const bytes = Buffer.from(file.data, 'base64');
  assert.equal(bytes.subarray(0, 4).toString(), '%PDF');

  const doc = await PDFDocument.load(bytes);
  assert.ok(doc.getPageCount() >= 2, 'long documents paginate instead of truncating');
  assert.equal(doc.getTitle(), 'INVOICE');
  assert.equal(doc.getAuthor(), 'Rubicon Test Co');
  assert.equal(doc.getCreator(), 'Rubicon Email Suite');

  const last = doc.getPages().at(-1);
  const annots = last.node.lookup(PDFName.of('Annots'));
  assert.ok(annots, 'the final page carries a link annotation');
  const annot = annots.lookup(0);
  assert.equal(String(annot.lookup(PDFName.of('Subtype'))), '/Link');
  assert.equal(annot.lookup(PDFName.of('F')).toString(), '4');
  assert.match(String(annot.lookup(PDFName.of('A')).lookup(PDFName.of('URI'))), /pay\.example\.com/);
});

test('document HTML uses the suite warm palette and the wired URL', async () => {
  const file = await buildAttachment({
    text: 'Hello [Firstname], your invoice is ready.',
    format: 'HTML',
    preset: 'invoice',
    filename: 'invoice.html',
    company: 'Rubicon Test Co',
    url: 'https://pay.example.com/inv/42',
  });
  const html = Buffer.from(file.data, 'base64').toString('utf8');
  assert.match(html, /#a06659/);
  assert.match(html, /#1b1d16/);
  assert.doesNotMatch(html, /#0b4f6c/);
  assert.match(html, /https:\/\/pay\.example\.com\/inv\/42/);
});

test('ICS documents carry the recipient-facing calendar fields', async () => {
  const file = await buildAttachment({
    text: 'Meeting on 2026-12-01 at 10:00 with the account team.',
    format: 'ICS',
    preset: 'calendar',
    filename: 'invite.ics',
    company: 'Rubicon Test Co',
    url: 'https://meet.example.com/room',
  });
  assert.equal(file.contentType, 'text/calendar');
  const ics = Buffer.from(file.data, 'base64').toString('utf8');
  assert.match(ics, /BEGIN:VCALENDAR/);
  assert.match(ics, /SUMMARY:/);
  assert.match(ics, /URL:https:\/\/meet\.example\.com\/room/);
});
