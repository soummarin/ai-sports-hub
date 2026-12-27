import { z } from "zod";

export const fantasyPlayerSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(2).max(60),
  position: z.enum(["GK", "DEF", "MID", "FWD"]),
});
export const fantasyDraftSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    roster: z.array(fantasyPlayerSchema).max(15),
    captainId: z.string().uuid().nullable(),
  })
  .superRefine((draft, ctx) => {
    const ids = draft.roster.map((p) => p.id);
    const names = draft.roster.map((p) => p.name.toLowerCase());
    if (new Set(ids).size !== ids.length || new Set(names).size !== names.length)
      ctx.addIssue({ code: "custom", message: "Each player can appear only once." });
    if (draft.roster.length ? !ids.includes(draft.captainId ?? "") : draft.captainId !== null)
      ctx.addIssue({ code: "custom", message: "Choose a captain from your squad." });
  });
export type FantasyPlayer = z.infer<typeof fantasyPlayerSchema>;
export type FantasyDraft = z.infer<typeof fantasyDraftSchema>;
