import { createClient } from '@supabase/supabase-js';

// The publishable key is safe to ship in the bundle: every table and bucket is
// protected by row-level security, so the key alone grants nothing.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://lmbodozfedjkhdtqoluw.supabase.co';
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_29ElEMfuKGEN17Calv0plg_mam42pDz';

export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
