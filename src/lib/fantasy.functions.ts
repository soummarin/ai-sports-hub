import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { fantasyDraftSchema } from "./fantasy";

export const getFantasyDraft = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("fantasy_drafts")
      .select("name,roster,captain_id,updated_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      ...fantasyDraftSchema.parse({
        name: data.name,
        roster: data.roster,
        captainId: data.captain_id,
      }),
      updatedAt: data.updated_at,
    };
  });

export const saveFantasyDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => fantasyDraftSchema.parse(input))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("fantasy_drafts").upsert(
      {
        user_id: context.userId,
        name: data.name,
        roster: data.roster,
        captain_id: data.captainId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (error) throw error;
    return { ok: true };
  });
