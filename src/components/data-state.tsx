import { AlertTriangle, Info } from "lucide-react";
import type { ReactNode } from "react";

export function LoadingBlock({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <div role="status" className="space-y-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-9 animate-pulse rounded-sm bg-secondary" />
      ))}
    </div>
  );
}

export function EmptyBlock({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm"
    >
      <AlertTriangle className="size-4 shrink-0 text-destructive" aria-hidden />
      <p className="flex-1">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-sm border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:border-accent"
      >
        Try again
      </button>
    </div>
  );
}

export function Notices({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-1.5 rounded-md border border-border bg-elev-1 p-4 text-xs text-muted-foreground">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {item}
        </li>
      ))}
    </ul>
  );
}
