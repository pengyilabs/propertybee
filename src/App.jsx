import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import LoginPage from './pages/Login.jsx';
import AgentFeed from './pages/AgentFeed.jsx';
import Listings from './pages/Listings.jsx';
import Buildings from './pages/Buildings.jsx';
import Agents from './pages/Agents.jsx';
import Account from './pages/Account.jsx';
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

function RequireAuth({ children, status }) {
  if (status === 'loading') return <div style={LOADING_STYLE} />;
  if (status !== 'in') return <Navigate to="/login" replace />;
  return children;
}

// M5 roles: the agent roster page is owner-only.
function RequireOwner({ children }) {
  if (getRole() === 'agent') return <Navigate to="/listings" replace />;
  return children;
}

export default function App() {
  const status = useBootstrapped();

  return (
    <Routes>
      <Route path="/login" element={status === 'in' ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route
        path="/"
        element={
          <RequireAuth status={status}>
            <Listings />
          </RequireAuth>
        }
      />
      <Route
        path="/listings"
        element={
          <RequireAuth status={status}>
            <Listings />
          </RequireAuth>
        }
      />
      <Route
        path="/buildings"
        element={
          <RequireAuth status={status}>
            <Buildings />
          </RequireAuth>
        }
      />
      <Route path="/dashboard" element={<Navigate to="/" replace />} />
      <Route
        path="/account"
        element={
          <RequireAuth status={status}>
            <Account />
          </RequireAuth>
        }
      />
      <Route
        path="/feed"
        element={
          <RequireAuth status={status}>
            <AgentFeed />
          </RequireAuth>
        }
      />
      <Route
        path="/agents"
        element={
          <RequireAuth status={status}>
            <RequireOwner>
              <Agents />
            </RequireOwner>
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
