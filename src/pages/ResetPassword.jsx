import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLang } from '../lib/i18n.jsx';
import { adoptRecoveryLink, changePassword } from '../lib/session.js';
import LanguageSwitcher from '../components/LanguageSwitcher.jsx';
import './Login.css';

export default function ResetPassword() {
  const { t } = useLang();
  const navigate = useNavigate();
  const [state, setState] = useState('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    document.title = t('rp_page_title');
  }, [t]);

  useEffect(() => {
    let alive = true;
    adoptRecoveryLink().then((ok) => {
      if (alive) setState(ok ? 'ready' : 'invalid');
      // Keep the tokens out of the address bar once they are in the session.
      if (ok && window.location.hash) window.history.replaceState(null, '', '/reset-password');
    });
    return () => {
      alive = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError(t('ac_pw_short'));
      return;
    }
    if (password !== confirm) {
      setError(t('ac_pw_mismatch'));
      return;
    }
    setBusy(true);
    try {
      await changePassword(password);
      setDone(true);
    } catch (err) {
      setError(t('ac_pw_fail'));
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
            <h2 className="login-title">{t('rp_title')}</h2>
            <p className="login-sub">{t('rp_sub')}</p>

            {state === 'checking' ? <p className="login-sub">{t('rp_checking')}</p> : null}

            {state === 'invalid' ? (
              <>
                <p className="auth-error">{t('rp_invalid')}</p>
                <p className="login-sub">
                  <Link className="ls-link" to="/login">
                    {t('rp_back')}
                  </Link>
                </p>
              </>
            ) : null}

            {state === 'ready' ? (
              <form className="auth-form" onSubmit={handleSubmit}>
                <label className="auth-field">
                  <span className="auth-label">{t('ac_pw_new')}</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </label>
                <label className="auth-field">
                  <span className="auth-label">{t('ac_pw_confirm')}</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    required
                  />
                </label>
                {error ? (
                  <p className="auth-error" role="alert">
                    {error}
                  </p>
                ) : null}
                {done ? <p className="auth-done">{t('ac_pw_done')}</p> : null}
                <button type="submit" className="auth-submit" disabled={busy || done}>
                  {busy ? t('ac_pw_saving') : t('ac_pw_save')}
                </button>
                {done ? (
                  <button type="button" className="auth-submit" onClick={() => navigate('/', { replace: true })}>
                    {t('rp_continue')}
                  </button>
                ) : null}
              </form>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}
