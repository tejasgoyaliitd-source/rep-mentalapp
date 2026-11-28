import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export { isSupabaseConfigured } from "./config";

let client: SupabaseClient | null = null;

/** Browser Supabase client (anon key + the user's session; RLS does the scoping). */
export function getSupabaseClient(): SupabaseClient {
  if (!url || !anonKey) throw new Error("Supabase env vars are not set");
  client ??= createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
    },
  });
  return client;
}
