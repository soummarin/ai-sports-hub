import { createMiddleware } from "@tanstack/react-start";
import { supabase } from "./client";
import { isSupabaseConfigured } from "./config";

export async function getAuthHeaders(): Promise<Record<string, string>> {
  if (!isSupabaseConfigured()) return {};
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Registered globally in src/start.ts so every server function call from the
// browser carries the signed-in user's token.
export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(async ({ next }) =>
  next({ headers: await getAuthHeaders() }),
);
