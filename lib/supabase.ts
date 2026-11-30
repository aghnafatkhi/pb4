import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Klien dibuat malas supaya build/prerender tidak gagal saat env belum
// diatur (mis. deployment Preview tanpa NEXT_PUBLIC_SUPABASE_*).
let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL dan NEXT_PUBLIC_SUPABASE_ANON_KEY harus diatur.');
  }
  if (!client) {
    client = createClient(url, anonKey, {
      realtime: { params: { eventsPerSecond: 20 } },
    });
  }
  return client;
}
