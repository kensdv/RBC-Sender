# RBC Sender

A self-hosted email sending platform. Fastify + SQLite backend, React dashboard, bulk campaigns with scheduling, throttling, warmup, tracking, and multiple delivery engines.

## Features

- **Compose** - HTML / paste / block editor / plain-text bodies, 90+ email-safe letter templates (25 built-in plus curated imports), full placeholder system (`++rbc_*++`, `[Firstname]`, `[AbmeldeLink]`, …), attachments (eml/docx/pdf/ics auto-generated from the letter), live desktop/mobile preview. **BEST LETTER FOR AUDIENCE** rotates the vault: every hit returns a different letter that still matches the goal and audience
- **Visual editor** — full-screen Thunderbird-style message wireframe: parse the real HTML, select and drag blocks, edit text in place, style blocks, add buttons/links, save assets and edit any block with AI. Every change writes real HTML, so the live preview is the final render
- **Recipients** — CSV import with column mapping, consent confirmation, suppression list, per-recipient custom fields
- **Engines** — authenticated SMTP, direct MX (port 25), open relay, SOCKS/HTTP proxy, Microsoft Graph API, Gmail API with one-click OAuth connect
- **SMTP pool** — multiple accounts with round-robin rotation, per-account rate limits, cooldowns and failover
- **Sending rules** — day/time schedule windows in your timezone, rolling hourly/daily caps, warmup ramp
- **Deliverability tooling** — open pixel + click tracking, link cloaking (google.com or your own redirect base), preheader injection, HTML randomization, spam-word bypass, base64 subject/from-name encoding, custom headers, DKIM signing, List-Unsubscribe headers
- **Dashboard** — KPIs, campaign progress, engine status, live DNS deliverability checks (SPF / DKIM / DMARC / PTR / port 25), recent suppressions
- **Documents** — real vector PDFs (embedded page layout, clickable URI button, metadata, multi-page flow) plus TXT/CSV/HTML/ICS. Presets include invoice, statement, notice, quote, receipt, agreement, report, calendar invite, ACH notice, payment options and direct deposit. PDF preview shows the final page; ICS preview shows the recipient's calendar card.
- **Inbox gate** — a pre-send score for subject, spam lexicon, text/image balance, links, personalisation, plain-text twin, opt-out, DKIM and audience; hard blockers stop the queue
- **Rubicon AI core memory** — a server-owned constitution plus lessons learned from this sender's campaigns, bounces and errors. Internal to the server; the panel shows only what the machine learned
- **Smart notifications** - a notification bar at the top left replaces the AI button: a one-time grand audit, auto suggestions, and live activity for sends, SMTP tests, imports, sorts, opens, clicks, dead SMTP and bounces. Soft chime with an on/off switch; per-item X and clear-all
- **Automation** — cron on this server, no outside service: daily audit, SMTP health sweep, bounce sweep, weekly Telegram report, DKIM guard and list hygiene. Presets install in one click; free-text tasks are translated by the configured AI
- **Rubicon Telegram reports** — tight, branded operator reports (health index, real numbers, one next action), not generic assistant prose

## Requirements

- Node.js 20+
- npm

## Setup

```bash
git clone https://github.com/<you>/rbc-sender.git
cd rbc-sender
npm install
```

### 1. Environment

```bash
cp .env.example .env
```

Edit `.env`:

| Variable | Purpose |
|---|---|
| `PORT` / `HOST` | Server bind (default `3000` / `127.0.0.1`) |
| `DASHBOARD_TOKEN` | Bearer token for the API/UI login — **set a long random value** |
| `CREDENTIAL_KEY` | Encryption key for stored secrets (SMTP passwords, OAuth tokens, DKIM keys). **Set a long random value and keep it safe — changing it makes stored secrets unreadable** |
| `WEBHOOK_TOKEN` | Token for the inbound bounce webhook |
| `DATABASE_PATH` | SQLite file location for the owner workspace (default `./data/mailer.db`) |
| `PORTAL_DATABASE_PATH` | Accounts, sessions, orders and licenses (default `./data/portal.db`) |
| `TENANTS_PATH` | One folder per customer workspace (default `./data/tenants`) |
| `PORTAL_DEMO` | Set to `1` to issue a license without BTCPay, for testing the flow |
| `BTCPAY_URL` | BTCPay Server base URL, for example `https://pay.example.com` |
| `BTCPAY_STORE_ID` | Store ID from BTCPay Server |
| `BTCPAY_API_KEY` | Greenfield API key with invoice create/view permission |
| `BTCPAY_WEBHOOK_SECRET` | Webhook secret from the BTCPay store |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth client for customer login |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_BOT_USERNAME` | Bot for the Telegram login widget |
| `PUBLIC_BASE_URL` | Public URL of this server — **required for tracking pixels/links to work for real recipients** |

### Self-serve checkout

When the portal variables are present, `/` becomes a customer portal:

1. A visitor signs in with Google or Telegram, or pastes an existing license.
2. They pick a plan. The server creates a BTCPay invoice and redirects to checkout.
3. The BTCPay webhook marks the order paid and generates a license.
4. The portal shows the license in a copyable popup and opens that customer's empty workspace.

Each customer gets `data/tenants/<user id>/mailer.db`. The owner workspace stays in `DATABASE_PATH` and is still opened with `DASHBOARD_TOKEN`.

- BTCPay webhook URL: `PUBLIC_BASE_URL/api/public/btcpay/webhook` (enable `InvoiceSettled` and `InvoiceProcessing`)
- Google redirect URL: `PUBLIC_BASE_URL/api/auth/google/callback`
- Telegram widget redirect: `PUBLIC_BASE_URL/api/auth/telegram/callback`

Generate secrets:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 2. Build the client

```bash
npm run build
```

### 3. Run

```bash
npm start          # production
npm run dev        # server with reload (if configured)
npm test           # unit tests
```

Open `http://127.0.0.1:3000` and log in with your `DASHBOARD_TOKEN`.

## Send modes — setup per engine

Pick one in **SETTINGS → SEND TYPE**. Each has different requirements.

### SMTP AUTH (most common)

Authenticated submission through a mailbox provider. You need: host, port, security mode, username, password, and a from-address the provider allows.

| Provider | Host | Port | Security | Notes |
|---|---|---|---|---|
| Gmail | `smtp.gmail.com` | 587 | STARTTLS | needs an **App Password** (Google Account → Security → 2-Step Verification → App passwords). plain account password fails with 535 |
| Outlook / M365 | `smtp.office365.com` | 587 | STARTTLS | needs SMTP AUTH enabled on the mailbox (M365 admin → Users → mailbox → Mail → Manage email apps). legacy auth tenants fail 535 |
| Yahoo | `smtp.mail.yahoo.com` | 465 | SSL | needs an app password |
| iCloud | `smtp.mail.me.com` | 587 | STARTTLS | needs app-specific password |
| Zoho | `smtp.zoho.com` | 587 | STARTTLS | SMTP must be enabled in mail settings |
| cPanel/hosting | `mail.yourdomain.com` | 587 or 465 | STARTTLS/SSL | the mailbox created in cPanel → Email Accounts |
| SendGrid | `smtp.sendgrid.net` | 587 | STARTTLS | user = `apikey`, pass = API key |
| Mailgun | `smtp.mailgun.org` | 587 | STARTTLS | user = `postmaster@mg.yourdomain` |
| AWS SES | `email-smtp.<region>.amazonaws.com` | 587 | STARTTLS | SMTP credentials from SES console (NOT your AWS key) |
| Brevo/SMTP2GO/Postmark/etc | see QUICK GUIDES in the EMAIL tab | | | presets prefill host/port/security |

**Test order that saves time:** `[ TEST ]` verifies the socket+login only. `[ SEND TEST ]` fires a real message through the whole engine — if TEST passes but SEND TEST fails, the problem is downstream (relay rules, from-address policy), not credentials.

Common failures: `535` = wrong user/pass or provider blocks SMTP auth · `EAUTH` = same · `connection timeout` = wrong host/port or provider firewall · `self signed certificate` = wrong security mode for the port.

### DIRECT MX

Sends straight to each recipient's MX on port 25 — no SMTP account needed, but **your server's outbound port 25 must be open** (many VPS/cloud providers block it by default — request removal or use a provider that allows it). You must set a from-address; SPF/DKIM/DMARC on your domain are mandatory or everything lands in spam. The sidebar shows a live `PORT 25` check — if it says BLOCKED, this mode won't work.

### RELAY / PROXY

Unauthenticated relay through a server you control (e.g. your own Postfix). Set RELAY HOST + PORT, FROM EMAIL. Your relay must accept mail from this server's IP — that's what the sidebar **IP** (click to copy) is for: whitelist it in Postfix `mynetworks` or your provider's relay ACL.

**Postfix on Linux (dnf-based):**

```bash
sudo dnf install -y postfix
sudo systemctl enable --now postfix
```

`/etc/postfix/main.cf`:

```
myhostname = mail.yourdomain.com
mydestination = $myhostname, localhost.$mydomain, localhost
mynetworks = 127.0.0.0/8 <RBC-SENDER-IP>/32
inet_interfaces = all
```

`/etc/postfix/master.cf` — uncomment the `-o smtpd_relay_restrictions` line in the `smtp inet` block so it accepts relay from `mynetworks`. Then:

```bash
sudo systemctl restart postfix
# test from the sender machine
swaks --to you@gmail.com --from you@yourdomain.com --server <RDP-IP>
```

If Postfix only accepts authenticated relay, this app's RELAY mode won't work — use SMTP AUTH mode pointed at the same Postfix instead (add SASL per the guide in the app's EMAIL tab).

### PROXY

Same as DIRECT MX but tunnels through an HTTP/SOCKS4/SOCKS5 proxy — set `socks5://user:pass@host:port` in PROXY field. Only helps if your IP is blocked, not if port 25 is blocked upstream.

### GMAIL API

Sends through Gmail's API as yourself — no app password, no SMTP. One-time Google Cloud setup:

1. console.cloud.google.com → new project → enable **Gmail API**
2. OAuth consent screen → External → add yourself as test user
3. Credentials → Create OAuth client ID → **Web application**
4. Authorized redirect URIs → `https://your-domain/api/engine/gmail/callback`
5. Paste CLIENT ID + CLIENT SECRET in SETTINGS → send mode GMAIL API → SAVE → **CONNECT GOOGLE ACCOUNT**

### GRAPH API (Microsoft 365 / Outlook)

Azure portal → App registrations → new registration → API permissions → Microsoft Graph → **Mail.Send** (Application) → Grant admin consent. Copy Tenant ID + Client ID + Client Secret into SETTINGS → GRAPH API. Send-as must be a real mailbox UPN in that tenant.

### Delegated Graph (Microsoft account connect)

Same Azure app registration, but with **delegated** permissions: `Mail.Send` + `Contacts.Read` (delegated). Set CLIENT ID + CLIENT SECRET + TENANT ID in SETTINGS → GRAPH API → **CONNECT MICROSOFT ACCOUNT** → sign in with the mailbox you want to send from. Stores a refresh token and auto-fills the send-as address. Also enables **PULL MS CONTACTS** in the MAIL LIST tab to import Outlook contacts as recipients.

## Deliverability — PTR, SPF, DKIM

If you're sending from your own IP (DIRECT MX, RELAY, or your own SMTP server), set these to avoid spam filtering:

### PTR (Reverse DNS)

Contact your VPS/RDP provider and request a PTR record for your IP pointing to a domain you own.

- Example: IP `1.2.3.4` → PTR `mail.yourdomain.com`
- Most providers let you set this in their panel or via support ticket
- Verify: `nslookup 1.2.3.4` should return `mail.yourdomain.com`

### SPF (Sender Policy Framework)

Add a TXT record to your domain's DNS (`@` root):

```
v=spf1 ip4:YOUR_IP_HERE -all
```

Replace `YOUR_IP_HERE` with your actual server IP. The `-all` means only this IP is authorized to send from your domain.

### DKIM (DomainKeys Identified Mail)

Use the app's built-in DKIM feature:

1. Go to **SETTINGS → DKIM SIGNING** → toggle ENABLE
2. Fill **DKIM DOMAIN** (e.g., `yourdomain.com`)
3. Fill **SELECTOR** (e.g., `mail` or `default`)
4. Generate a key pair on your machine:

```bash
openssl genrsa -out private.key 2048
openssl rsa -in private.key -pubout -out public.key
```

5. Paste the **PRIVATE KEY** (the whole `-----BEGIN PRIVATE KEY-----` block) into the app
6. The app will show DNS records to publish under **DNS RECORDS TO PUBLISH**
7. Add those TXT records to your DNS (e.g., `mail._domainkey.yourdomain.com`)

Verification order: PTR first (provider), SPF second (DNS), DKIM third (app + DNS).

## Rubicon AI, core memory and automation

The AI is not a blank chat box. Every call receives the **Rubicon Constitution** — the one rule is that a letter is judged by the inbox it reaches, not by how clever it reads — plus everything the machine has learned from this sender's own deliveries.

- **Core memory is internal.** `server/default-ai-rules.js` holds the hardened constitution; `server/ai-core.js` adds learned lessons from campaigns, bounces, dead SMTP and repeated errors. The raw rules stay on the server; SETTINGS → AI ASSISTANT shows only the learned lessons, and the model is told never to reveal them.
- **The machine learns.** Every completed campaign is compared with the sender's average open rate. Bounce classes, complaint rates, sender failures and repeated send errors become memory. Suggestions are deduplicated so the bell does not repeat itself.
- **One audit, once.** The first audit is written to notifications exactly once and never re-fired.
- **Inbox gate.** `POST /api/preflight` (and the spam checker) scores a draft out of 100. Queueing runs the same gate; blockers such as a missing subject, an empty audience or Direct MX without DKIM stop the campaign.
- **Automation.** `server/automation.js` runs a small five-field cron on this server. Built-in presets: daily audit, SMTP health sweep, bounce sweep, weekly Telegram report, DKIM guard and weekly list hygiene. `ai_tasks` also accepts free-text tasks; the AI resolves names to ids and executes through the same validated API.
- **Telegram.** Reports use the Rubicon format: `◤ RUBICON · EVENT`, a rule, labelled values, and one next action. No generic assistant voice.

## First campaign walkthrough

1. **EMAIL tab** — pick a send mode. For SMTP: use a quick guide preset (Gmail app password, M365, hosting provider) or fill host/port/user/pass manually, then `[ TEST ]` to verify and `[ SEND TEST ]` to fire a real message.
2. **MAIL LIST tab** — import any list: CSV with an `email` column, or a plain txt of addresses (one per line / comma / colon separated — auto-detected). Optional columns: `first_name`, `last_name`, `company`. Tick the consent box and confirm.
3. **LETTER tab** — pick a template or write your own. Placeholders resolve per recipient. Set subject + preheader, choose body mode, attach files if needed. The right pane previews live.
4. **SETTINGS tab** — sender identity, tracking toggles, link cloak base, anti-fingerprint options, sending hours/limits/warmup.
5. **SEND tab** — queue the campaign, watch progress on DASHBOARD. Schedule windows and caps are enforced server-side.

## OAuth engines

- **Gmail API** — Google Cloud → enable Gmail API → OAuth consent screen → Web OAuth client → add redirect URI `http://127.0.0.1:3000/api/engine/gmail/callback` (or `PUBLIC_BASE_URL` equivalent) → paste client ID/secret in SETTINGS → CONNECT GOOGLE ACCOUNT.
- **Graph API** — Azure app registration with `Mail.Send` application permission + admin consent; tenant ID, client ID/secret in SETTINGS.

## Deployment

The app is a **stateful Node server** (Fastify + SQLite + a background send queue). It cannot run on static hosts.

### Quick install on Windows RDP

```powershell
# PowerShell as Administrator
Set-ExecutionPolicy Bypass -Scope Process -Force
.\install.ps1
```

The installer handles everything: Chocolatey, Git, Node 22, repo clone, `.env` generation, npm build, PM2 process manager, Caddy reverse proxy, and NSSM service registration. Re-running it pulls latest changes and restarts cleanly.

### Manual setup (any OS)

```bash
npm install
npm run build
npm start
```

Set in `.env`:

```
HOST=0.0.0.0
PORT=3000
PUBLIC_BASE_URL=https://your-domain.com
```

### Caddy reverse proxy (Windows)

Caddy handles HTTP→HTTPS or plain HTTP proxying to the Node process on `:3000`.

```powershell
# Install Caddy + NSSM
choco install caddy nssm -y

# Write Caddyfile
@"
:80 {
    reverse_proxy localhost:3000
    encode gzip
    header {
        -Server
        X-Frame-Options DENY
        X-Content-Type-Options nosniff
    }
}
"@ | Set-Content C:\Caddy\Caddyfile

# Register as Windows service
$caddyExe = (Get-Command caddy).Source
nssm install CaddyRBC "$caddyExe" "run --config `"C:\Caddy\Caddyfile`" --adapter caddyfile"
nssm set CaddyRBC AppDirectory C:\Caddy
nssm set CaddyRBC Start SERVICE_AUTO_START
netsh advfirewall firewall add rule name="Caddy HTTP" protocol=TCP dir=in action=allow localport=80
Start-Service CaddyRBC
```

**Traffic chain:** Cloudflare (orange cloud) → Caddy `:80` → Node `:3000`

No cloudflared needed — Cloudflare proxies to the RDP's public IP on port 80.

### PM2 process manager

```powershell
npm install -g pm2
pm2 start ecosystem.config.cjs --only rbc-api --update-env
pm2 save
pm2 startup  # registers auto-start on Windows boot
```

### Cloudflare DNS setup

In the Cloudflare dashboard for your domain:

| Record | Name | Value | Proxy |
|--------|------|-------|-------|
| A | `@` | `<RDP public IP>` | Orange cloud ON |
| A | `mail` | `<RDP public IP>` | Orange cloud ON |

- `@` → dashboard URL (`https://yourdomain.com`)
- `mail` → email tracking/unsubscribe base (`PUBLIC_BASE_URL` in `.env`)

### Useful commands

```powershell
pm2 logs rbc-api              # live log stream
pm2 restart rbc-api           # restart node server
pm2 status                    # process table
Get-Service CaddyRBC          # caddy service status
Restart-Service CaddyRBC      # reload caddy
Get-Service cloudflared       # tunnel status (if using tunnel instead of CF proxy)
```

## Project layout

```
server/    Fastify API, SQLite layer, mailer engines, queue worker, placeholders
client/    React + Vite dashboard (builds to client/dist)
test/      unit tests
data/      SQLite database (gitignored)
```

## Notes

- This tool is intended for sending to recipients who have consented (the consent gate is enforced at import). Comply with CAN-SPAM/GDPR and your mailbox provider's terms.
- `PUBLIC_BASE_URL` unset = tracking links point at localhost and will not work for external recipients.
