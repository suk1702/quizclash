"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

/** Returns the browser client, or null in local mode (no env vars). */
export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(url!, key!, {
      auth: { persistSession: true, autoRefreshToken: true },
      realtime: { params: { eventsPerSecond: 20 } },
    });
  }
  return client;
}

let sessionPromise: Promise<string | null> | null = null;

/**
 * Signs in anonymously (once per browser) so friends can play with just a
 * nickname. Returns the auth user id, or null in local mode / on failure.
 */
export function ensureAnonymousUser(displayName: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return Promise.resolve(null);
  sessionPromise ??= (async () => {
    try {
      const { data } = await sb.auth.getSession();
      let uid = data.session?.user.id ?? null;
      if (!uid) {
        const { data: signIn, error } = await sb.auth.signInAnonymously({
          options: { data: { display_name: displayName } },
        });
        if (error) throw error;
        uid = signIn.user?.id ?? null;
      }
      if (uid) await sb.from("profiles").upsert({ id: uid, display_name: displayName });
      return uid;
    } catch (e) {
      console.warn("[quizclash] Anonymous sign-in failed; continuing locally.", e);
      sessionPromise = null;
      return null;
    }
  })();
  return sessionPromise;
}
