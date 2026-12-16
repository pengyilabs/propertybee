import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLang } from '../lib/i18n.jsx';
import { signIn, requestPasswordReset } from '../lib/session.js';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import './Login.css';

export default function LoginPage() {
  const { t } = useLang();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('signin');
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.title = t('login_page_title');
  }, [t]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err && err.message === 'NO_MEMBERSHIP' ? t('err_no_membership') : t('err_invalid'));
      setBusy(false);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(t('forgot_error'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-page">
      <div className="shell">
        <aside className="brand-panel">
          <img className="brand-photo" src="/images/listings/villa1.jpg" alt="" />
          <div className="brand-veil"></div>
          <div className="brand-top">
            <div className="brand-logo">蜂</div>
            <h1 className="brand-name">{t('brand_name')}</h1>
            <div className="brand-sub">AI Real Estate Workspace</div>
          </div>
          <p className="brand-tagline">{t('brand_tagline')}</p>
          <div className="brand-foot">{t('brand_foot')}</div>
        </aside>

        <main className="login-panel">
          <div className="login-card">
            <div className="lang-row">
              <LanguageSwitcher />
            </div>

            <span className="login-eyebrow">{t('eyebrow')}</span>
            <h2 className="login-title">{mode === 'forgot' ? t('forgot_title') : t('title')}</h2>
            <p className="login-sub">{mode === 'forgot' ? t('forgot_hint') : t('sub')}</p>

            {mode === 'signin' ? (
              <form className="auth-form" onSubmit={handleSubmit}>
                <label className="auth-field">
                  <span className="auth-label">{t('field_email')}</span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                  />
                </label>

                <label className="auth-field">
                  <span className="auth-label">{t('field_password')}</span>
                  <input
                    type="password"
                    name="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                  />
                </label>

                {error ? (
                  <p className="auth-error" role="alert">
                    {error}
                  </p>
                ) : null}

                <button type="submit" className="auth-submit" disabled={busy}>
                  {busy ? t('signing_in') : t('sign_in')}
                </button>

                <p className="auth-alt">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setSent(false);
                      setError('');
                    }}
                  >
                    {t('forgot_link')}
                  </button>
                </p>
              </form>
            ) : (
              <form className="auth-form" onSubmit={handleReset}>
                <label className="auth-field">
                  <span className="auth-label">{t('field_email')}</span>
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                  />
                </label>

                {sent ? <p className="auth-notice">{t('forgot_sent')}</p> : null}
                {error ? (
                  <p className="auth-error" role="alert">
                    {error}
                  </p>
                ) : null}

                {!sent ? (
                  <button type="submit" className="auth-submit" disabled={busy}>
                    {busy ? t('forgot_sending') : t('forgot_send')}
                  </button>
                ) : null}

                <p className="auth-alt">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signin');
                      setSent(false);
                      setError('');
                    }}
                  >
                    {t('forgot_back')}
                  </button>
                </p>
              </form>
            )}

            <p className="login-note">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" />
                <line x1="12" y1="11" x2="12" y2="16" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <span>{t('note')}</span>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
