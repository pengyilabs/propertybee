// Session cache. The real identity lives in Supabase auth; this module mirrors
// it into sessionStorage so pages can read role and member id synchronously
// during render, exactly like the previous demo session did.
import { supabase } from './supabase.js';
import { getContext, resetContext } from './store.js';

function cache(ctx) {
  try {
    sessionStorage.setItem('pp-role', ctx.role);
    sessionStorage.setItem('pp-agent-id', ctx.memberId);
    sessionStorage.setItem('pp-member-name', ctx.displayName || '');
    sessionStorage.setItem('pp-company-id', ctx.companyId);
  } catch (e) {}
}

function clearCache() {
  try {
    sessionStorage.removeItem('pp-role');
    sessionStorage.removeItem('pp-agent-id');
    sessionStorage.removeItem('pp-member-name');
    sessionStorage.removeItem('pp-company-id');
  } catch (e) {}
}

// Resolves the current login to a membership. Returns null when signed out or
// when the user has no team_members row yet (i.e. not invited).
export async function bootstrapSession() {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) {
    clearCache();
    return null;
  }
  const ctx = await getContext();
  if (!ctx) {
    clearCache();
    return null;
  }
  cache(ctx);
  return ctx;
}

export async function signIn(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  resetContext();
  const ctx = await bootstrapSession();
  if (!ctx) {
    await supabase.auth.signOut();
    throw new Error('NO_MEMBERSHIP');
  }
  return ctx;
}

export async function signOut() {
  await supabase.auth.signOut();
  resetContext();
  clearCache();
}

// Used by the account page. Supabase re-hashes and stores the new password and
// keeps the current session valid.
export async function changePassword(nextPassword) {
  const { error } = await supabase.auth.updateUser({ password: nextPassword });
  if (error) throw error;
}

// Sends the recovery email. The link comes back to /reset-password with the
// tokens in the URL hash, which that page turns into a session.
export async function requestPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + '/reset-password',
  });
  if (error) throw error;
}

// Recovers the session from a recovery link. Returns false when the URL has
// no usable tokens (expired or already-consumed link).
export async function adoptRecoveryLink() {
  const hash = window.location.hash.replace(/^#/, '');
  const params = new URLSearchParams(hash);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (accessToken && refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });
    return !error;
  }
  const code = new URLSearchParams(window.location.search).get('code');
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    return !error;
  }
  // Already signed in (or the session was restored from storage).
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return !!session;
}

export function getRole() {
  try {
    return sessionStorage.getItem('pp-role') || 'owner';
  } catch (e) {
    return 'owner';
  }
}

export function getAgentId() {
  try {
    return sessionStorage.getItem('pp-agent-id') || '';
  } catch (e) {
    return '';
  }
}

export function getMemberName() {
  try {
    return sessionStorage.getItem('pp-member-name') || '';
  } catch (e) {
    return '';
  }
}
