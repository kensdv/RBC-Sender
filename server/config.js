import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { deriveSecret } from './crypto.js';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

function required(name, minimumLength = 1) {
  const value = process.env[name] || '';
  if (value.length < minimumLength) {
    throw new Error(`${name} must contain at least ${minimumLength} characters`);
  }
  return value;
}

export function loadConfig() {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 3000);
  const publicBaseUrl = new URL(process.env.PUBLIC_BASE_URL || `http://${host}:${port}`);
  if (!['http:', 'https:'].includes(publicBaseUrl.protocol) || publicBaseUrl.username || publicBaseUrl.password) {
    throw new Error('PUBLIC_BASE_URL must be an HTTP(S) URL without embedded credentials');
  }
  const credentialKey = Buffer.from(required('CREDENTIAL_KEY'), 'base64');
  if (credentialKey.length !== 32) {
    throw new Error('CREDENTIAL_KEY must be a base64-encoded 32-byte key');
  }
  const webhookToken = process.env.WEBHOOK_TOKEN || '';
  if (webhookToken && webhookToken.length < 24) throw new Error('WEBHOOK_TOKEN must contain at least 24 characters when configured');
  return {
    host,
    port,
    publicBaseUrl: publicBaseUrl.toString().replace(/\/$/, ''),
    dashboardToken: required('DASHBOARD_TOKEN', 24),
    credentialKey,
    unsubscribeSecret: deriveSecret(credentialKey, 'unsubscribe-tokens'),
    webhookToken: process.env.WEBHOOK_TOKEN || '',
    databasePath: process.env.DATABASE_PATH === ':memory:' ? ':memory:' : resolve(process.env.DATABASE_PATH || './data/mailer.db'),
    portalDatabasePath: resolve(process.env.PORTAL_DATABASE_PATH || './data/portal.db'),
    tenantsPath: resolve(process.env.TENANTS_PATH || './data/tenants'),
    portalDemo: process.env.PORTAL_DEMO === '1',
    btcpayUrl: (process.env.BTCPAY_URL || '').replace(/\/$/, ''),
    btcpayStoreId: process.env.BTCPAY_STORE_ID || '',
    btcpayApiKey: process.env.BTCPAY_API_KEY || '',
    btcpayWebhookSecret: process.env.BTCPAY_WEBHOOK_SECRET || '',
    googleClientId: process.env.GOOGLE_CLIENT_ID || '',
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
    telegramBotUsername: (process.env.TELEGRAM_BOT_USERNAME || '').replace(/^@/, ''),
  };
}
