import test from 'node:test';
import assert from 'node:assert/strict';
import { msRtListContacts } from '../server/mailer.js';

function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function text(body, status = 200) {
  return new Response(String(body), { status, headers: { 'content-type': 'text/plain' } });
}

function withFetch(t, handler) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  t.after(() => { globalThis.fetch = original; });
}

test('contacts keep given/surname/company and every email address', async (t) => {
  withFetch(t, async (url) => {
    const u = String(url);
    if (u.includes('login.microsoftonline.com')) return json({ access_token: 'tok', expires_in: 3600 });
    if (u.includes('/me?$select=mail,userPrincipalName')) return json({ mail: 'me@example.com' });
    if (u.endsWith('/contacts/$count')) return text('1');
    if (u.includes('/contacts?')) {
      return json({ value: [{
        displayName: 'Jane Q. Doe',
        givenName: 'Jane',
        surname: 'Doe',
        companyName: 'Acme',
        emailAddresses: [{ address: 'jane@example.com' }, { address: 'jane@acme.test' }],
      }] });
    }
    throw new Error(`unexpected fetch ${u}`);
  });

  const { contacts, total } = await msRtListContacts('client', 'rt-one', 'common', null, 'me@example.com');
  assert.equal(total, 1);
  assert.equal(contacts.length, 2);
  assert.deepEqual(contacts.map((c) => c.email).sort(), ['jane@acme.test', 'jane@example.com']);
  for (const c of contacts) {
    assert.equal(c.firstName, 'Jane');
    assert.equal(c.lastName, 'Doe');
    assert.equal(c.company, 'Acme');
  }
});

test('empty contacts fall through to people, splitting the display name', async (t) => {
  withFetch(t, async (url) => {
    const u = String(url);
    if (u.includes('login.microsoftonline.com')) return json({ access_token: 'tok', expires_in: 3600 });
    if (u.includes('/me?$select=mail,userPrincipalName')) return json({ mail: 'me@example.com' });
    if (u.endsWith('/contacts/$count')) return text('0');
    if (u.includes('/contacts?')) return json({ value: [] });
    if (u.includes('/people?')) {
      return json({ value: [{ displayName: 'Jane Doe', scoredEmailAddresses: [{ address: 'jane@example.com' }] }] });
    }
    throw new Error(`unexpected fetch ${u}`);
  });

  const { contacts } = await msRtListContacts('client', 'rt-two', 'common', null, 'me@example.com');
  assert.equal(contacts.length, 1);
  assert.equal(contacts[0].firstName, 'Jane');
  assert.equal(contacts[0].lastName, 'Doe');
  assert.equal(contacts[0].company, '');
});

test('a shared mailbox never silently imports the signed-in admin contacts', async (t) => {
  const calls = [];
  withFetch(t, async (url) => {
    const u = String(url);
    calls.push(u);
    if (u.includes('login.microsoftonline.com')) return json({ access_token: 'tok', expires_in: 3600 });
    if (u.includes('/me?$select=mail,userPrincipalName')) return json({ mail: 'admin@example.com' });
    if (u.includes('/users/tom%40example.com/contacts/$count')) return text('0');
    if (u.includes('/users/tom%40example.com/contacts?')) return json({}, 403);
    if (u.includes('/users/tom%40example.com/people?')) return json({}, 403);
    if (u.includes('/users/tom%40example.com/messages?')) return json({}, 403);
    if (u.includes('/me/contacts')) return json({ value: [{ displayName: 'Admin Only', emailAddresses: [{ address: 'admin@example.com' }] }] });
    throw new Error(`unexpected fetch ${u}`);
  });

  await assert.rejects(
    () => msRtListContacts('client', 'rt-three', 'common', null, 'tom@example.com'),
    /Contacts\.Read\.Shared/
  );
  assert.equal(calls.some((u) => u.includes('/me/contacts')), false);
});
