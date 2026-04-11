import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let cached: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  if (cached) return cached;
  cached = createClient(url, anonKey, {
    auth: { persistSession: false },
  });
  return cached;
}

export type ResumeRecord = {
  id?: string;
  applicant_name: string | null;
  applicant_email: string | null;
  applicant_phone: string | null;
  resume_text: string;
  resume_hash: string;
  target_site_id: string | null;
  target_site_name: string | null;
  converted_result: unknown;
  original_filename: string | null;
  file_type: string | null;
};
