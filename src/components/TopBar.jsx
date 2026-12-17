import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import { useLang } from '../lib/i18n.jsx';
import { getRole, getMemberName, signOut } from '../lib/session.js';
import { supabase } from '../lib/supabase.js';
import './TopBar.css';

export default function TopBar() {
  const { t } = useLang();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const boxRef = useRef(null);

  const isAgent = getRole() === 'agent';
  const memberName = getMemberName();
  const initial = (memberName || '?').trim().slice(0, 1).toUpperCase();

  const tabs = [
    { to: '/listings', key: 'ls_nav_listings' },
    { to: '/buildings', key: 'ls_nav_buildings' },
    ...(isAgent ? [] : [{ to: '/agents', key: 'ls_nav_agents' }]),
    { to: '/feed', key: 'ls_nav_posts' },
  ];

  // "/" also renders the listings page, so it has to light up the same tab.
  const isActive = (to) => {
    if (to === '/listings') return pathname === '/' || pathname.startsWith('/listings');
    return pathname === to || pathname.startsWith(to + '/');
  };

  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => {
      if (alive && data.user) setEmail(data.user.email || '');
    });
    return () => {
      alive = false;
    };
  }, []);

  // Close the profile menu on outside click and on Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  async function handleLogout() {
    setOpen(false);
    await signOut();
    navigate('/login');
  }

  return (
    <header className="tb">
      <div className="tb-inner">
        <Link to="/listings" className="tb-brand">
          <span className="tb-logo">蜂</span>
          <span className="tb-brand-text">
            <span className="tb-brand-name">{t('ls_brand_name')}</span>
            <span className="tb-brand-sub">MOYA</span>
          </span>
        </Link>

        <nav className="tb-nav">
          {tabs.map((tab) => (
            <Link
              key={tab.to}
              to={tab.to}
              className={'tb-tab' + (isActive(tab.to) ? ' tb-tab-active' : '')}
            >
              {t(tab.key)}
            </Link>
          ))}
        </nav>

        <div className="tb-right" ref={boxRef}>
          <button
            type="button"
            className={'tb-profile' + (open ? ' tb-profile-open' : '')}
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span className="tb-avatar">{initial}</span>
            <span className="tb-profile-name">{memberName || t('ac_nav')}</span>
            <svg className="tb-chevron" viewBox="0 0 24 24" aria-hidden="true">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </button>

          {open ? (
            <div className="tb-menu" role="menu">
              <div className="tb-menu-head">
                <span className="tb-avatar tb-avatar-lg">{initial}</span>
                <span className="tb-menu-id">
                  <span className="tb-menu-name">{memberName || t('ac_nav')}</span>
                  <span className="tb-menu-mail">{email}</span>
                </span>
              </div>
              <span className="tb-menu-role">{isAgent ? t('ac_role_agent') : t('ac_role_owner')}</span>

              <Link to="/account" className="tb-menu-item" role="menuitem" onClick={() => setOpen(false)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="8" r="3.4" />
                  <path d="M4 21v-1a7 7 0 0 1 14 0v1" />
                </svg>
                {t('ac_title')}
              </Link>

              <div className="tb-menu-lang">
                <span className="tb-menu-lang-label">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3 12h18" />
                    <path d="M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18z" />
                  </svg>
                  {t('tb_language')}
                </span>
                <LanguageSwitcher />
              </div>

              <button type="button" className="tb-menu-item tb-menu-logout" role="menuitem" onClick={handleLogout}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                {t('ls_logout')}
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
