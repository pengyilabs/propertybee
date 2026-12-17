import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import LoginPage from './pages/Login.jsx';
import AgentFeed from './pages/AgentFeed.jsx';
import Listings from './pages/Listings.jsx';
import Buildings from './pages/Buildings.jsx';
import Agents from './pages/Agents.jsx';
import Account from './pages/Account.jsx';
import Planner from './pages/Planner.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import AppShell from './components/AppShell.jsx';
import { bootstrapSession, getRole } from './lib/session.js';
import { supabase } from './lib/supabase.js';

const LOADING_STYLE = { minHeight: '100vh', background: '#0f1115' };

// Holds the router until Supabase has told us who is signed in, so pages never
// render against an empty session and bounce to /login by mistake. Sign-in and
// sign-out elsewhere in the app arrive through the auth listener.
function useBootstrapped() {
  const [state, setState] = useState('loading');
  useEffect(() => {
    let alive = true;
    bootstrapSession()
      .then((ctx) => {
        if (alive) setState(ctx ? 'in' : 'out');
      })
      .catch(() => {
        if (alive) setState('out');
      });

    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') setState('out');
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        bootstrapSession()
          .then((ctx) => {
            if (alive) setState(ctx ? 'in' : 'out');
          })
          .catch(() => {});
      }
    });

    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);
  return state;
}

// Signed-in pages share the sidebar shell. The agent roster is owner-only.
function Authed({ status, ownerOnly, children }) {
  if (status === 'loading') return <div style={LOADING_STYLE} />;
  if (status !== 'in') return <Navigate to="/login" replace />;
  if (ownerOnly && getRole() === 'agent') return <Navigate to="/listings" replace />;
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  const status = useBootstrapped();

  return (
    <Routes>
      <Route path="/login" element={status === 'in' ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route
        path="/"
        element={
          <Authed status={status}>
            <Listings />
          </Authed>
        }
      />
      <Route
        path="/listings"
        element={
          <Authed status={status}>
            <Listings />
          </Authed>
        }
      />
      <Route
        path="/buildings"
        element={
          <Authed status={status}>
            <Buildings />
          </Authed>
        }
      />
      <Route path="/dashboard" element={<Navigate to="/" replace />} />
      <Route
        path="/feed"
        element={
          <Authed status={status}>
            <AgentFeed />
          </Authed>
        }
      />
      <Route
        path="/agents"
        element={
          <Authed status={status} ownerOnly>
            <Agents />
          </Authed>
        }
      />
      <Route
        path="/planner"
        element={
          <Authed status={status}>
            <Planner />
          </Authed>
        }
      />
      <Route
        path="/account"
        element={
          <Authed status={status}>
            <Account />
          </Authed>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
