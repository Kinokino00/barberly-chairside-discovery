import { createClient } from "@supabase/supabase-js";

/** Server-only client: the secret key bypasses row level security. */
export function supabaseAdmin() {
  const url = process.env["VITE_SUPABASE_URL"]?.trim();
  const key = process.env["SUPABASE_SECRET_KEY"]?.trim();
  if (!url || !key) throw new Error("Missing VITE_SUPABASE_URL or SUPABASE_SECRET_KEY.");
  // With the publishable key, row level security silently hides every booking.
  if (key.startsWith("sb_publishable_")) {
    throw new Error("SUPABASE_SECRET_KEY holds the publishable key; it needs the sb_secret_ key.");
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
