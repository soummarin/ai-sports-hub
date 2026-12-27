import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { alertKey, alertStatus } from "./notification-utils";
import { getEventDetail } from "./sports/hub.server";
import type { Sport } from "./sports/types";

export type AppNotification = {
  id: string;
  kind: "match_live" | "match_starting";
  title: string;
  message: string;
  sport: Sport;
  home: string;
  away: string;
  actionUrl: string;
  readAt: string | null;
  createdAt: string;
};

export const getNotifications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ items: AppNotification[] }> => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("notifications")
      .select(
        "id, kind, title, message, sport, home_team, away_team, action_url, read_at, created_at",
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(50);

    if (error) throw error;

    return {
      items: (data ?? []).map((row) => ({
        id: row.id,
        kind: row.kind === "match_live" ? "match_live" : "match_starting",
        title: row.title,
        message: row.message,
        sport: row.sport as Sport,
        home: row.home_team,
        away: row.away_team,
        actionUrl: row.action_url,
        readAt: row.read_at,
        createdAt: row.created_at,
      })),
    };
  });

/** The browser names an event; everything saved about it is looked up here. */
export const createMatchNotification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(z.object({ eventId: z.string().min(1).max(160) }))
  .handler(async ({ data, context }) => {
    const detail = await getEventDetail(data.eventId);
    const status = detail && alertStatus(detail.event, Date.now());
    if (!detail || !status) return { created: false };
    const { event } = detail;
    const live = status === "live";
    const { error } = await context.supabase.from("notifications").upsert(
      {
        user_id: context.userId,
        dedupe_key: alertKey(event.id, status),
        kind: live ? "match_live" : "match_starting",
        title: live ? `${event.title} is under way` : `${event.title} starts within 24 hours`,
        message: `${event.league}. You follow this ${event.sport === "f1" ? "sport" : "team"}.`,
        sport: event.sport,
        home_team: event.sides?.[0] ?? event.title,
        away_team: event.sides?.[1] ?? "",
        action_url: event.officialUrl,
      },
      { onConflict: "user_id,dedupe_key", ignoreDuplicates: true },
    );
    if (error) throw error;
    return { created: true };
  });

export const markNotificationRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", data.id)
      .eq("user_id", userId)
      .is("read_at", null);

    if (error) throw error;
    return { ok: true };
  });

export const markAllNotificationsRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", userId)
      .is("read_at", null);

    if (error) throw error;
    return { ok: true };
  });
