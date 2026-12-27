import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { useFavorites } from "@/hooks/use-favorites";
import { alertKey, alertStatus, involvesFavorite } from "@/lib/notification-utils";
import { createMatchNotification } from "@/lib/notifications.functions";
import { alertEventsQuery } from "@/lib/sports/sports.functions";

/** While the app is open, saves an alert when a favorite plays soon or has kicked off. */
export function FavoriteAlerts() {
  const { user } = useAuth();
  const { list } = useFavorites();
  const client = useQueryClient();
  const handled = useRef(new Set<string>());
  const { data: events } = useQuery({
    ...alertEventsQuery,
    enabled: Boolean(user) && list.length > 0,
  });

  useEffect(() => {
    if (!user || !events) return;
    for (const event of events.filter((e) => involvesFavorite(list, e))) {
      const status = alertStatus(event, Date.now());
      if (!status) continue;
      const key = `${user.id}:${alertKey(event.id, status)}`;
      if (handled.current.has(key)) continue;
      handled.current.add(key);
      if (status === "live") toast(`${event.title} is under way`, { description: event.league });
      createMatchNotification({ data: { eventId: event.id } })
        .then(() => client.invalidateQueries({ queryKey: ["notifications", user.id] }))
        .catch(() => handled.current.delete(key));
    }
  }, [client, events, list, user]);

  return null;
}
