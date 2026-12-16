import { Link, useLocation, useNavigate } from 'react-router-dom';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import { useLang } from '../lib/i18n.jsx';
import { getRole, getMemberName, signOut } from '../lib/session.js';
import './AppShell.css';

const ICONS = {
  listings: (
    <>
      <path d="M3 21h18" />
      <path d="M5 21V8l7-5 7 5v13" />
      <path d="M9 21v-7h6v7" />
    </>
  ),
  buildings: (
    <>
      <rect x="3" y="4" width="8" height="17" rx="1.5" />
      <rect x="13" y="9" width="8" height="12" rx="1.5" />
      <path d="M6 8h2M6 12h2M6 16h2M16 13h2M16 17h2" />
    </>
  ),
  agents: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M2.5 20v-1.4A5.6 5.6 0 0 1 8 13h2a5.6 5.6 0 0 1 5.5 5.6V20" />
      <path d="M16 5.5a3.2 3.2 0 0 1 0 6" />
      <path d="M18 20v-1.4a5.6 5.6 0 0 0-3-5" />
    </>
  ),
  posts: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="11" r="2" />
      <path d="M21 16l-5-5-9 8" />
    </>
  ),
  account: (
    <>
      <circle cx="12" cy="8" r="3.4" />
      <path d="M4 21v-1a7 7 0 0 1 14 0v1" />
    </>
  ),
};

export default function AppShell({ children }) {
  const { t } = useLang();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isAgent = getRole() === 'agent';
  const memberName = getMemberName();

  const nav = [
    { to: '/listings', key: 'ls_nav_listings', icon: 'listings' },
    { to: '/buildings', key: 'ls_nav_buildings', icon: 'buildings' },
    ...(isAgent ? [] : [{ to: '/agents', key: 'ls_nav_agents', icon: 'agents' }]),
    { to: '/feed', key: 'ls_nav_posts', icon: 'posts' },
  ];

  const isActive = (to) => pathname === to || (to !== '/' && pathname.startsWith(to));

  async function handleLogout() {
    await signOut();
    navigate('/login');
  }

  return (
    <div className="app-shell">
      <aside className="app-side">
        <Link to="/listings" className="app-brand">
          <span className="app-brand-logo">蜂</span>
          <span className="app-brand-text">
            <span className="app-brand-name">{t('ls_brand_name')}</span>
            <span className="app-brand-sub">MOYA</span>
          </span>
        </Link>

        <nav className="app-nav">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={'app-nav-link' + (isActive(item.to) ? ' app-nav-active' : '')}
              title={t(item.key)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {ICONS[item.icon]}
              </svg>
              <span className="app-nav-label">{t(item.key)}</span>
            </Link>
          ))}
        </nav>

        <div className="app-side-foot">
          <Link
            to="/account"
            className={'app-nav-link' + (isActive('/account') ? ' app-nav-active' : '')}
            title={t('ac_nav')}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {ICONS.account}
            </svg>
            <span className="app-nav-label">{t('ac_nav')}</span>
          </Link>
          <div className="app-side-user">
            <span className="app-avatar">{(memberName || '?').trim().slice(0, 1).toUpperCase()}</span>
            <span className="app-user-text">
              <span className="app-user-name">{memberName || t('ac_nav')}</span>
              <span className="app-user-role">{isAgent ? t('ac_role_agent') : t('ac_role_owner')}</span>
            </span>
          </div>
          <div className="app-side-actions">
            <LanguageSwitcher />
            <button type="button" className="app-logout" onClick={handleLogout}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              <span>{t('ls_logout')}</span>
            </button>
          </div>
        </div>
      </aside>

      <div className="app-body">{children}</div>
    </div>
  );
}
