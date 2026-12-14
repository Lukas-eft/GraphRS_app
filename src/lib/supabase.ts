import { createClient } from '@supabase/supabase-js';

const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const envKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

if ((!envUrl || !envKey) && import.meta.env.DEV) {
  console.warn(
    '[Graph.rs(a)] VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY is not set in .env; falling back to default GraphRS project config.'
  );
}

export const supabaseUrl = envUrl || 'https://qmokfuflfsxsalsaqksg.supabase.co';
export const supabaseKey =
  envKey || 'sb_publishable_CkBb4NNuSFvbMjrLQm0YAA_fMZb_IOi';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
