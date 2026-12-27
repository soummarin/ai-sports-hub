import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./config";
import type { Database } from "./types";

function createBrowserClient() {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Supabase is not configured. See .env.example.");
  return createClient<Database>(config.url, config.key, {
    auth: { persistSession: true, autoRefreshToken: true },
  });
}

let client: ReturnType<typeof createBrowserClient> | undefined;

/** Created on first use, so pages without account features work unconfigured. */
export const supabase = new Proxy({} as ReturnType<typeof createBrowserClient>, {
  get(_, prop, receiver) {
    client ??= createBrowserClient();
    return Reflect.get(client, prop, receiver);
  },
});
