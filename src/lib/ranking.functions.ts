import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { participationPoints } from "./ranking-utils";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const row = z
  .object({
    handle: z.string(),
    rank: z.number().nullable(),
    score: z.number(),
    predictions: z.number(),
    debates: z.number(),
  })
  .refine(
    (entry) => entry.score === participationPoints(entry.predictions, entry.debates),
    "Invalid participation total",
  );
const result = z.object({
  items: z.array(
    z
      .object({
        handle: z.string(),
        rank: z.number().nullable(),
        score: z.number(),
        predictions: z.number(),
        debates: z.number(),
        isMe: z.boolean(),
      })
      .refine(
        (entry) => entry.score === participationPoints(entry.predictions, entry.debates),
        "Invalid participation total",
      ),
  ),
  total: z.number(),
  me: row.nullable(),
});
export type RankingResult = z.infer<typeof result>;
export const getRanking = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z
      .object({
        sport: z.enum(["all", "football", "f1", "nba", "ufc"]),
        page: z.number().int().min(1).max(100000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: rows, error } = await context.supabase.rpc("get_participation_ranking", {
      selected_sport: data.sport,
      page_number: data.page,
    });
    if (error) throw error;
    return result.parse(rows);
  });
export const getRankingMembership = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("ranking_members")
      .select("handle")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  });
export const joinRanking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("ranking_members")
      .upsert({ user_id: context.userId }, { onConflict: "user_id", ignoreDuplicates: true });
    if (error) throw error;
    return { ok: true };
  });
export const getRankingEntries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("ranking_entries")
      .select("catalog_id,choice")
      .eq("user_id", context.userId)
      .order("catalog_id")
      .limit(100);
    if (error) throw error;
    return data ?? [];
  });
export const saveRankingEntry = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) =>
    z
      .object({
        catalogId: z.string().regex(/^(prediction|debate)-\d+$/),
        choice: z.enum(["agree", "a", "b"]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("ranking_entries")
      .upsert(
        { user_id: context.userId, catalog_id: data.catalogId, choice: data.choice },
        { onConflict: "user_id,catalog_id", ignoreDuplicates: true },
      );
    if (error) throw error;
    return { ok: true };
  });
