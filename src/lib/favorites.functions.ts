import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanFavorites, type CloudFavorites } from "./favorites";

export const getFavorites = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<CloudFavorites> => {
    const { data, error } = await context.supabase
      .from("user_favorites")
      .select("items, updated_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw error;
    return { items: cleanFavorites(data?.items), updatedAt: data?.updated_at ?? null };
  });

export const saveFavorites = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((data: { items: unknown }) => {
    if (!Array.isArray(data?.items)) throw new Error("items must be an array");
    return { items: cleanFavorites(data.items) };
  })
  .handler(async ({ data, context }) => {
    const { data: saved, error } = await context.supabase
      .from("user_favorites")
      .upsert(
        { user_id: context.userId, items: data.items, updated_at: new Date().toISOString() },
        { onConflict: "user_id" },
      )
      .select("updated_at")
      .single();
    if (error) throw error;
    return { updatedAt: saved.updated_at };
  });
