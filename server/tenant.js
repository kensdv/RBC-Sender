import { AsyncLocalStorage } from 'node:async_hooks';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { openDatabase } from './db.js';
import { createMailer } from './mailer.js';
import { createWorker } from './queue.js';
import { createEmitter } from './telegram.js';

// One sender per customer, one SQLite file per sender. The proxies below make
// the existing request handlers tenant-aware without touching every db.prepare.
export function createTenantManager({ config, defaultServices, logger = console }) {
  const als = new AsyncLocalStorage();
  const cache = new Map();
  const root = resolve(config.tenantsPath || './data/tenants');
  const base = defaultServices;

  function ensure(id) {
    if (!id || id === 'default') return base;
    const existing = cache.get(id);
    if (existing) return existing;
    const dir = join(root, id);
    mkdirSync(dir, { recursive: true });
    const db = openDatabase(join(dir, 'mailer.db'));
    const mailer = createMailer({ db, config });
    const emit = createEmitter({ db, config });
    const worker = createWorker({ db, mailer, emit, logger });
    worker.start();
    const services = { id, db, mailer, emit, worker };
    cache.set(id, services);
    return services;
  }

  function current() {
    return als.getStore() || base;
  }

  const db = new Proxy({}, {
    get(_target, prop) {
      const target = current().db;
      const value = target[prop];
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });

  const mailer = new Proxy({}, {
    get(_target, prop) {
      const target = current().mailer;
      const value = target[prop];
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });

  const worker = new Proxy({}, {
    get(_target, prop) {
      const target = current().worker;
      const value = target[prop];
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });

  function emit(...args) {
    return current().emit(...args);
  }

  return {
    db,
    mailer,
    worker,
    emit,
    ensure,
    enter(services) {
      als.enterWith(services || base);
    },
    current,
    defaultServices: base,
    close() {
      for (const services of cache.values()) {
        try { services.worker.stop(); } catch {}
        try { services.db.close(); } catch {}
      }
      cache.clear();
    },
  };
}
