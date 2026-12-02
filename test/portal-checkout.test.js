import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import Fastify from 'fastify';
import { createPortal, openPortalDatabase } from '../server/portal.js';

async function mockBtcpay(t) {
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    if (request.method === 'POST' && url.pathname === '/api/v1/stores/store-1/invoices') {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ id: 'inv-1', checkoutLink: 'https://pay.test/inv-1' }));
      return;
    }
    if (request.method === 'GET' && url.pathname === '/api/v1/stores/store-1/invoices/inv-1') {
      response.writeHead(200, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ id: 'inv-1', status: 'Settled' }));
      return;
    }
    response.writeHead(404, { 'content-type': 'application/json' });
    response.end('{}');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

test('checkout creates an invoice and releases a license when settled', async (t) => {
  const btcpayUrl = await mockBtcpay(t);
  const db = openPortalDatabase(':memory:');
  const tenants = { ensure() { return {}; } };
  const config = {
    publicBaseUrl: 'https://mailer.test',
    btcpayUrl,
    btcpayStoreId: 'store-1',
    btcpayApiKey: 'api-key',
  };
  const portal = createPortal({ db, config, tenants });
  const app = Fastify();
  portal.register(app);
  t.after(async () => { await app.close(); db.close(); });

  const now = new Date().toISOString();
  db.prepare("INSERT INTO users (id, email, name, created_at) VALUES ('u1', 'one@example.com', 'One', ?)").run(now);
  const session = portal.createSession('u1');
  const cookie = `rbc_session=${session}`;

  const checkout = await app.inject({
    method: 'POST',
    url: '/api/public/checkout',
    headers: { cookie, 'content-type': 'application/json' },
    payload: { plan: 'weekly' },
  });
  assert.equal(checkout.statusCode, 200);
  assert.equal(checkout.json().checkoutLink, 'https://pay.test/inv-1');

  const orderId = checkout.json().orderId;
  const status = await app.inject({ method: 'GET', url: `/api/public/order/${orderId}`, headers: { cookie } });
  assert.equal(status.statusCode, 200);
  const body = status.json();
  assert.equal(body.status, 'paid');
  assert.match(body.license.key, /^RBC-/);
  assert.equal(body.license.plan, 'weekly');
});
