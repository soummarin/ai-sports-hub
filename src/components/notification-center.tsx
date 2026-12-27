import { Bell, CheckCheck, ExternalLink, Radio } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "@/hooks/use-auth";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications.functions";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function relativeTime(iso: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function NotificationCenter() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fetchNotifications = useServerFn(getNotifications);
  const readOne = useServerFn(markNotificationRead);
  const readAll = useServerFn(markAllNotificationsRead);
  const userId = user?.id;

  const notificationsQuery = useQuery({
    queryKey: ["notifications", userId],
    queryFn: () => fetchNotifications(),
    enabled: Boolean(userId),
    refetchInterval: 60_000,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["notifications", userId] });

  const markReadMutation = useMutation({
    mutationFn: readOne,
    onSuccess: invalidate,
  });
  const markAllMutation = useMutation({
    mutationFn: readAll,
    onSuccess: invalidate,
  });

  if (!userId) return null;

  const items = notificationsQuery.data?.items ?? [];
  const unread = items.filter((item) => !item.readAt).length;

  return (
    <Popover onOpenChange={(open) => open && notificationsQuery.refetch()}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative grid size-8 shrink-0 place-items-center rounded-sm border border-border text-muted-foreground transition-colors hover:border-accent hover:text-foreground"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          title="Match notifications"
        >
          <Bell className="size-3.5" />
          {unread > 0 && (
            <span className="absolute -right-1.5 -top-1.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 font-mono text-[8px] font-bold leading-4 text-accent-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        className="w-[min(24rem,calc(100vw-2rem))] rounded-sm p-0"
      >
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <p className="mono-label text-accent">Event alerts</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {unread
                ? `${unread} unread notification${unread === 1 ? "" : "s"}`
                : "You're all caught up"}
            </p>
          </div>
          {unread > 0 && (
            <button
              type="button"
              onClick={() => markAllMutation.mutate({})}
              disabled={markAllMutation.isPending}
              className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider text-muted-foreground hover:text-accent disabled:opacity-50"
            >
              <CheckCheck className="size-3" /> Mark all read
            </button>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto">
          {notificationsQuery.isPending ? (
            <p className="px-4 py-8 text-center font-mono text-[10px] text-muted-foreground">
              Loading alerts…
            </p>
          ) : notificationsQuery.isError ? (
            <div className="px-4 py-8 text-center">
              <p className="text-xs text-muted-foreground">Alerts couldn't load.</p>
              <button
                type="button"
                onClick={() => notificationsQuery.refetch()}
                className="mt-3 font-mono text-[10px] uppercase tracking-wider text-accent"
              >
                Try again
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <Radio className="mx-auto size-5 text-muted-foreground" />
              <p className="mt-3 text-sm font-semibold">No match alerts yet</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                While the app is open, it adds an alert here when a favorite plays within 24 hours.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <a
                key={item.id}
                href={item.actionUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  if (!item.readAt) markReadMutation.mutate({ data: { id: item.id } });
                }}
                className={`group flex gap-3 border-b border-border px-4 py-3 transition-colors last:border-b-0 hover:bg-secondary/60 ${
                  item.readAt ? "opacity-65" : "bg-accent/[0.035]"
                }`}
              >
                <span
                  className={`mt-1.5 size-1.5 shrink-0 rounded-full ${item.readAt ? "bg-border" : "bg-accent"}`}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex items-start justify-between gap-3">
                    <span className="text-xs font-semibold leading-snug">{item.title}</span>
                    <ExternalLink className="mt-0.5 size-3 shrink-0 text-muted-foreground group-hover:text-accent" />
                  </span>
                  <span className="mt-1 block text-[11px] leading-relaxed text-muted-foreground">
                    {item.message}
                  </span>
                  <span className="mt-2 block font-mono text-[9px] uppercase tracking-wider text-muted-foreground">
                    {item.sport} · {relativeTime(item.createdAt)}
                  </span>
                </span>
              </a>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
