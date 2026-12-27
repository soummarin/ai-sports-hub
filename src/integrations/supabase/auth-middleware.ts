import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "./config";
import type { Database } from "./types";

/** A client that acts as the caller, so row-level security always applies. */
function clientForToken(token?: string) {
  const config = getSupabaseConfig();
  if (!config) throw new Error("Accounts are not configured on this server.");
  return createClient<Database>(config.url, config.key, {
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : {},
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export const createAnonymousClient = () => clientForToken();

/** Returns the verified caller, or null when signed out or the token is invalid. */
export async function getRequestUser(request: Request) {
  const token = /^Bearer (.+)$/.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token || !getSupabaseConfig()) return null;
  const supabase = clientForToken(token);
  const { data, error } = await supabase.auth.getClaims(token);
  if (error || !data?.claims?.sub) return null;
  return { supabase, userId: data.claims.sub };
}

export const requireSupabaseAuth = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const user = await getRequestUser(getRequest());
    if (!user) throw new Error("Unauthorized: please sign in.");
    return next({ context: user });
  },
);
