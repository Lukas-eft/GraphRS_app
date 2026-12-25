import { createClient } from '@supabase/supabase-js';

const envUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const envKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

if (!envUrl || !envKey) {
  console.warn(
    '[Graph.rs(a)] VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY is missing. ' +
      'If you forked or self-host this project, configure your own Supabase project in .env ' +
      'instead of relying on the default fallback.'
  );
}

// Keep fallback active only until hosting environment variables are verified everywhere.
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
