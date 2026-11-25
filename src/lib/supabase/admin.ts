import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { localSupabaseFetch, requireSupabaseOrigin, supabaseUrl } from "./env";

/**
 * Service client (secret key): Auth admin (create users at migration, end sessions, delete users) and the private
 * `cv-files` bucket. Server only — a test fails if a "use client" file imports this module.
 */
let client: { url: string; key: string; instance: SupabaseClient } | undefined;

export function supabaseAdmin(): SupabaseClient {
  const url = requireSupabaseOrigin(supabaseUrl());
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl() || !key) throw new Error("Supabase admin is not configured (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY)");
  if (client?.url !== url || client.key !== key) {
    client = { url, key, instance: createClient(url, key, {
      global: { fetch: localSupabaseFetch },
      auth: { persistSession: false, autoRefreshToken: false },
    }) };
  }
  return client.instance;
}
