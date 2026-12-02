import { useEffect, useRef, useState } from 'react';
import { RbcLogo } from './components/Chrome.jsx';

function money(value) {
  return `$${Number(value).toLocaleString('en-US')}`;
}

function formatDate(value) {
  if (!value) return 'No expiry';
  return new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function Portal({ onToken }) {
  const [config, setConfig] = useState(null);
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [license, setLicense] = useState(null);
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState('');
  const [email, setEmail] = useState('');
  const tgRef = useRef(null);
  const params = new URLSearchParams(window.location.search);
  const orderId = params.get('order');
  const selectedPlan = params.get('plan') || '';

  useEffect(() => {
    let alive = true;
    Promise.all([
      fetch('/api/public/plans', { credentials: 'same-origin' }).then((r) => r.json()),
      fetch('/api/public/me', { credentials: 'same-origin' }).then((r) => r.json()),
    ]).then(([nextConfig, nextMe]) => {
      if (!alive) return;
      setConfig(nextConfig);
      setMe(nextMe);
    }).catch(() => {
      if (alive) setError('Could not reach the server. Refresh and try again.');
    }).finally(() => {
      if (alive) setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!config?.telegram || !tgRef.current) return;
    const host = tgRef.current;
    host.innerHTML = '';
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.setAttribute('data-telegram-login', config.telegramBot);
    script.setAttribute('data-size', 'large');
    script.setAttribute('data-radius', '10');
    script.setAttribute('data-userpic', 'false');
    script.setAttribute('data-request-access', 'write');
    script.setAttribute('data-auth-url', `${window.location.origin}/api/auth/telegram/callback`);
    host.appendChild(script);
    return () => { host.innerHTML = ''; };
  }, [config]);

  useEffect(() => {
    if (!orderId) return;
    let alive = true;
    let timer;
    async function poll() {
      try {
        const response = await fetch(`/api/public/order/${encodeURIComponent(orderId)}`, { credentials: 'same-origin' });
        const data = await response.json().catch(() => ({}));
        if (!alive) return;
        if (response.ok && data.status === 'paid' && data.license) {
          setLicense(data.license);
          setMe((current) => (current ? { ...current, license: data.license } : current));
          return;
        }
        timer = setTimeout(poll, 3500);
      } catch {
        if (alive) timer = setTimeout(poll, 5000);
      }
    }
    poll();
    return () => { alive = false; clearTimeout(timer); };
  }, [orderId]);

  async function startCheckout(plan) {
    if (!me?.user) {
      document.getElementById('portal-auth')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setError('Sign in first, then pick a plan.');
      return;
    }
    setBusy(plan);
    setError('');
    try {
      const response = await fetch('/api/public/checkout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Checkout failed');
      if (!data.checkoutLink) throw new Error('Payment link missing');
      window.location.href = data.checkoutLink;
    } catch (err) {
      setError(err.message);
      setBusy('');
    }
  }

  async function openEmail(event) {
    event.preventDefault();
    setBusy('email');
    setError('');
    try {
      const response = await fetch('/api/auth/email', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Could not sign in');
      if (data.token) {
        onToken(data.token);
        return;
      }
      setMe({ user: data.user, license: data.license });
      setBusy('');
      document.querySelector('.portal-plans')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      setError(err.message);
      setBusy('');
    }
  }

  async function openLicense(event) {
    event.preventDefault();
    setBusy('license');
    setError('');
    try {
      const response = await fetch('/api/auth/license', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ key: code }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'License not found');
      onToken(data.token);
    } catch (err) {
      setError(err.message);
      setBusy('');
    }
  }

  async function copyLicense() {
    if (!license?.key) return;
    try {
      await navigator.clipboard.writeText(license.key);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Copy failed. Select the key and copy it manually.');
    }
  }

  function openSender() {
    if (license?.key) onToken(license.key);
  }

  const plans = config?.plans || [];
  const active = me?.license?.active;

  return (
    <div className="portal">
      <header className="portal-top">
        <a className="portal-brand" href="/">
          <RbcLogo size={44} />
          <span>RUBICON<small>EMAIL SUITE</small></span>
        </a>
        <div className="portal-top-right">
          {me?.user ? (
            <>
              <span className="portal-user">{me.user.name || me.user.email || 'Signed in'}</span>
              <a className="portal-link" href="/api/auth/logout">Sign out</a>
            </>
          ) : (
            <a className="portal-link" href="#portal-auth">Sign in</a>
          )}
        </div>
      </header>

      <main className="portal-main">
        <section className="portal-hero">
          <span className="portal-kick">Self-hosted email, without the setup call</span>
          <h1>One key. Your own sender. No waiting on a human.</h1>
          <p>
            Sign in, pay in Bitcoin, and your workspace is created on the spot. Your contacts, campaigns,
            senders and letters live in your own slice, separate from every other customer.
          </p>
          <div className="portal-points">
            <span>Private database per customer</span>
            <span>Instant license</span>
            <span>15 send engines</span>
            <span>Rubicon AI included</span>
          </div>
        </section>

        <section className="portal-plans" aria-label="Plans">
          {loading && <p className="portal-muted">Loading plans...</p>}
          {plans.map((plan) => (
            <article key={plan.id} className={`portal-plan${plan.id === 'monthly' ? ' featured' : ''}${selectedPlan === plan.id ? ' selected' : ''}`}>
              {plan.id === 'monthly' && <span className="portal-tag">Most popular</span>}
              <h2>{plan.label}</h2>
              <strong className="portal-amount">{money(plan.amount)}</strong>
              <span className="portal-note">{plan.note}</span>
              <ul>
                <li>{plan.credits == null ? 'Unlimited AI credits' : `${plan.credits} AI credits`}</li>
                <li>Every feature included</li>
                <li>Your own empty workspace</li>
              </ul>
              <button
                type="button"
                className={`portal-buy${plan.id === 'monthly' ? ' primary' : ''}`}
                disabled={busy === plan.id || (config && !config.btcpay && !config.demo)}
                onClick={() => startCheckout(plan.id)}
              >
                {busy === plan.id ? 'Opening checkout...' : me?.user ? (config?.demo && !config?.btcpay ? 'Demo pay' : 'Pay with Bitcoin') : 'Sign in to buy'}
              </button>
            </article>
          ))}
          {config && !config.btcpay && !config.demo && <p className="portal-muted">Bitcoin checkout is being configured. License codes still work below.</p>}
          {config?.demo && !config?.btcpay && <p className="portal-muted">Demo mode: plans issue a license immediately so you can test the flow.</p>}
        </section>

        <section className="portal-auth" id="portal-auth">
          <div className="portal-auth-card">
            <h2>{me?.user ? 'Your account' : 'Sign in or create an account'}</h2>
            {me?.user ? (
              <p className="portal-muted">Signed in as {me.user.email || me.user.name || 'your account'}.</p>
            ) : (
              <p className="portal-muted">Use Google or Telegram. The same account keeps your license and workspace.</p>
            )}

            {!me?.user && (
              <>
                <div className="portal-auth-buttons">
                  <a className={`portal-auth-btn google${config && !config.google ? ' disabled' : ''}`} href={config?.google ? '/api/auth/google' : '#'}>
                    <span className="portal-g">G</span> Continue with Google
                  </a>
                  <div className={`portal-auth-btn telegram${config && !config.telegram ? ' disabled' : ''}`} ref={tgRef}>
                    {!config?.telegram && <><span className="portal-tg">TG</span> Continue with Telegram</>}
                  </div>
                </div>
                <form className="portal-email" onSubmit={openEmail}>
                  <label htmlFor="portal-email">Or continue with email</label>
                  <div>
                    <input
                      id="portal-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      placeholder="you@yourdomain.com"
                      autoComplete="email"
                    />
                    <button type="submit" disabled={busy === 'email' || !email.trim()}>
                      {busy === 'email' ? 'Opening...' : 'Continue'}
                    </button>
                  </div>
                </form>
              </>
            )}

            {active && (
              <div className="portal-active">
                <div>
                  <span className="portal-muted">Active license</span>
                  <code>{me.license.key}</code>
                  <span className="portal-muted">{me.license.plan} · {formatDate(me.license.expiresAt)}</span>
                </div>
                <div className="portal-active-actions">
                  <button type="button" className="portal-buy" onClick={() => setLicense(me.license)}>Show license</button>
                  <button type="button" className="portal-buy primary" onClick={openSender}>Open my sender</button>
                </div>
              </div>
            )}

            {!active && (
              <form className="portal-code" onSubmit={openLicense}>
                <label htmlFor="portal-license">Already have a license?</label>
                <div>
                  <input
                    id="portal-license"
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    placeholder="RBC-XXXX-XXXX-XXXX-XXXX"
                    autoComplete="off"
                  />
                  <button type="submit" disabled={busy === 'license' || !code.trim()}>
                    {busy === 'license' ? 'Checking...' : 'Open'}
                  </button>
                </div>
              </form>
            )}

            {error && <p className="portal-error">{error}</p>}
          </div>
        </section>
      </main>

      <footer className="portal-foot">
        <span>Rubicon Email Suite</span>
        <span>Bitcoin only. Sales final once a working license is issued.</span>
      </footer>

      {license && (
        <div className="portal-modal" role="dialog" aria-modal="true" aria-label="Your license">
          <div className="portal-modal-card">
            <span className="portal-kick">Payment received</span>
            <h2>Your sender is ready.</h2>
            <p>Keep this license. It opens your workspace and is the only code tied to your data.</p>
            <div className="portal-license-box">
              <code>{license.key}</code>
              <button type="button" onClick={copyLicense}>{copied ? 'Copied' : 'Copy'}</button>
            </div>
            <p className="portal-muted">{license.plan} · {formatDate(license.expiresAt)}</p>
            <div className="portal-modal-actions">
              <button type="button" className="portal-buy primary" onClick={openSender}>Open my sender</button>
              <button type="button" className="portal-buy" onClick={() => setLicense(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
