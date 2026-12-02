import { loadConfig } from './config.js';
import { openDatabase } from './db.js';
import { createMailer } from './mailer.js';
import { createWorker } from './queue.js';
import { createApp } from './app.js';
import { createEmitter } from './telegram.js';
import { createTenantManager } from './tenant.js';
import { createPortal, openPortalDatabase } from './portal.js';

const config = loadConfig();
const db = openDatabase(config.databasePath);
const mailer = createMailer({ db, config });
const emit = createEmitter({ db, config });
const worker = createWorker({ db, mailer, emit });
const tenants = createTenantManager({ config, defaultServices: { db, mailer, worker, emit } });
const portalDb = openPortalDatabase(config.portalDatabasePath);
const portal = createPortal({ db: portalDb, config, tenants });
const app = await createApp({
  db: tenants.db,
  config,
  mailer: tenants.mailer,
  worker: tenants.worker,
  emit: tenants.emit,
  portal,
  tenants,
});

await app.listen({ host: config.host, port: config.port });
worker.start();

let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  await worker.stop();
  await app.close();
  tenants.close();
  portalDb.close();
  db.close();
}

process.on('SIGINT', async () => {
  await close();
  process.exit(0);
});
process.on('SIGTERM', async () => {
  await close();
  process.exit(0);
});
