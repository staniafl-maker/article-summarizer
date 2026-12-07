// Supabase client for SERVER code only. It uses the secret key, which can add rows.
// The key has no NEXT_PUBLIC_ prefix, so Next.js never sends it to the browser.
import { createClient } from "@supabase/supabase-js";

export type Summary = {
  id: number;
  url: string;
  summary: string;
  created_at: string;
};

export function getDb() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL or SUPABASE_SECRET_KEY is not set on the server.");
  return createClient(url, key, { auth: { persistSession: false } });
}
