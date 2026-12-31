import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

// Initialize client strictly from environment variables (never hardcode project URLs or keys)
export const supabase = createClient(
  supabaseUrl || 'https://unconfigured.supabase.invalid',
  supabaseAnonKey || 'unconfigured-anon-key'
);

export { createClient };
