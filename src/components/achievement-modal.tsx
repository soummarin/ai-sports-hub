import { Check, Lock } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Achievement } from "@/lib/achievements";

type Props = {
  achievement: Achievement;
  onClose: () => void;
};

export function AchievementModal({ achievement: a, onClose }: Props) {
  const pct = a.progress
    ? Math.min(100, Math.round((a.progress.current / a.progress.goal) * 100))
    : a.unlocked
      ? 100
      : 0;
  const remaining = a.progress ? Math.max(0, a.progress.goal - a.progress.current) : 0;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md space-y-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`grid size-14 place-items-center rounded-sm text-2xl font-mono ${
                a.unlocked ? "bg-accent/20 text-accent" : "bg-secondary text-muted-foreground"
              }`}
            >
              {a.unlocked ? a.icon : <Lock className="size-5" />}
            </div>
            <div>
              <p className="mono-label text-accent">{a.unlocked ? "UNLOCKED" : "LOCKED"}</p>
              <DialogTitle className="mt-1 text-xl font-bold leading-tight">{a.title}</DialogTitle>
              <DialogDescription className="text-xs">{a.desc}</DialogDescription>
            </div>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">{a.detail}</p>

        {a.progress && (
          <div className="space-y-2 rounded-sm border border-border bg-background p-4">
            <div className="flex items-center justify-between">
              <span className="mono-label">Progress</span>
              <span className="font-mono text-[11px] text-accent">
                {a.progress.current} / {a.progress.goal}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-secondary">
              <div className="h-full bg-accent transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="font-mono text-[10px] text-muted-foreground">
              {a.unlocked
                ? "Complete · badge granted"
                : remaining === 1
                  ? "1 step to unlock"
                  : `${remaining} steps to unlock`}
            </p>
          </div>
        )}

        {a.unlocked && (
          <div className="flex items-center gap-2 rounded-sm border border-accent/30 bg-accent/5 px-3 py-2 text-xs text-accent">
            <Check className="size-3.5" />
            Earned. This badge is now showing on your profile.
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
