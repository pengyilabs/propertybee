import { useEffect, useState } from 'react';
import { useLang } from '../lib/i18n.jsx';
import TopBar from '../components/TopBar.jsx';
import { changePassword, getRole, getMemberName } from '../lib/session.js';
import { getCompany } from '../lib/store.js';
import { supabase } from '../lib/supabase.js';
import './Account.css';

export default function Account() {
  const { t } = useLang();
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const memberName = getMemberName();
  const role = getRole();

  useEffect(() => {
    document.title = t('ac_page_title');
  }, [t]);

  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (alive && data.user) setEmail(data.user.email || '');
    });
    getCompany().then((c) => {
      if (alive) setCompany(c);
    });
    return () => {
      alive = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setDone(false);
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
      setPassword('');
      setConfirm('');
    } catch (err) {
      setError(t('ac_pw_fail'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ac-page">
      <TopBar />
      <main className="ac-main">
        <header className="ac-head">
          <h1 className="ac-title">{t('ac_title')}</h1>
          <p className="ac-sub">{t('ac_sub')}</p>
        </header>

        <section className="ac-card">
          <dl className="ac-facts">
            <div className="ac-fact">
              <dt>{t('ac_signed_in_as')}</dt>
              <dd>
                {memberName || email}
                <span className="ac-tag">{role === 'owner' ? t('ac_role_owner') : t('ac_role_agent')}</span>
              </dd>
            </div>
            <div className="ac-fact">
              <dt>{t('ac_company')}</dt>
              <dd>{company ? company.name : '—'}</dd>
            </div>
          </dl>
        </section>

        <section className="ac-card">
          <h2 className="ac-section-title">{t('ac_pw_section')}</h2>
          <p className="ac-hint">{t('ac_pw_hint')}</p>
          <form className="ac-form" onSubmit={handleSubmit}>
            <label className="ac-field">
              <span className="ac-label">{t('ac_pw_new')}</span>
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </label>
            <label className="ac-field">
              <span className="ac-label">{t('ac_pw_confirm')}</span>
              <input
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </label>
            {error ? (
              <p className="ac-error" role="alert">
                {error}
              </p>
            ) : null}
            {done ? <p className="ac-done">{t('ac_pw_done')}</p> : null}
            <button type="submit" className="ac-submit" disabled={busy}>
              {busy ? t('ac_pw_saving') : t('ac_pw_save')}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
