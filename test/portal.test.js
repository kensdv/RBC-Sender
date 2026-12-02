import test from 'node:test';
import assert from 'node:assert/strict';
import { createPortal, openPortalDatabase } from '../server/portal.js';

function fixture() {
  const db = openPortalDatabase(':memory:');
  const tenants = {
    ensured: [],
    ensure(id) { this.ensured.push(id); return { id }; },
  };
  const portal = createPortal({ db, config: { publicBaseUrl: 'https://mailer.test' }, tenants });
  const now = new Date().toISOString();
  db.prepare("INSERT INTO users (id, email, name, created_at) VALUES ('u1', 'one@example.com', 'One', ?)").run(now);
  const user = db.prepare("SELECT * FROM users WHERE id = 'u1'").get();
  return { db, tenants, portal, user };
}

test('a paid plan creates a license and a private tenant', (t) => {
  const { db, tenants, portal, user } = fixture();
  t.after(() => db.close());
  const license = portal.ensureLicense(user, 'monthly', 'order-1');
  assert.match(license.key, /^RBC-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(license.plan, 'monthly');
  assert.equal(license.credits, 140);
  assert.ok(license.expires_at);
  assert.deepEqual(tenants.ensured, ['u1']);
  assert.equal(portal.licenseActive(license), true);
});

test('a license key resolves to its owner', (t) => {
  const { db, portal, user } = fixture();
  t.after(() => db.close());
  const license = portal.ensureLicense(user, 'lifetime');
  assert.equal(license.expires_at, null);
  const found = portal.userFromLicense(license.key.toLowerCase());
  assert.equal(found.id, 'u1');
  assert.equal(portal.licenseForUser('u1').key, license.key);
});

test('renewing extends an active license instead of replacing the key', (t) => {
  const { db, portal, user } = fixture();
  t.after(() => db.close());
  const first = portal.ensureLicense(user, 'weekly');
  const second = portal.ensureLicense(user, 'weekly');
  assert.equal(second.key, first.key);
  assert.equal(second.credits, 60);
  assert.ok(new Date(second.expires_at) > new Date(first.expires_at));
});
