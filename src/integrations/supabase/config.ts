/** Public Supabase settings. Both values are safe to ship to the browser. */
export function getSupabaseConfig() {
  const server = typeof process === "undefined" ? undefined : process.env;
  const url = import.meta.env?.VITE_SUPABASE_URL || server?.["SUPABASE_URL"];
  const key =
    import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY || server?.["SUPABASE_PUBLISHABLE_KEY"];
  return url && key ? { url: String(url), key: String(key) } : null;
}

export const isSupabaseConfigured = () => getSupabaseConfig() !== null;
