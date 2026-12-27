import { useState } from "react";
import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { LogOut, Menu, Search, X } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { useStoredAvatar } from "@/components/avatar-uploader";
import { NotificationCenter } from "@/components/notification-center";
import logoMark from "@/assets/logo-mark.png";

const tabs = [
  { to: "/", label: "Feed" },
  { to: "/football", label: "Football" },
  { to: "/f1", label: "Formula 1" },
  { to: "/nba", label: "NBA" },
  { to: "/ufc", label: "UFC" },
  { to: "/calendar", label: "Calendar" },
  { to: "/predictions", label: "Predictions" },
  { to: "/debates", label: "Debates" },
  { to: "/fantasy", label: "Fantasy" },
  { to: "/leaderboard", label: "Leaderboard" },
] as const;

export function TopNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const avatar = useStoredAvatar();

  const initials = (user?.email?.[0] ?? "?").toUpperCase();

  const menu = user
    ? [...tabs, { to: "/profile", label: "Profile" } as const]
    : [...tabs, { to: "/onboarding", label: "Pick favorites" } as const];

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
      toast.error("Could not sign out. Please try again.");
      return;
    }
    setMobileOpen(false);
    navigate({ to: "/" });
  };

  return (
    <nav
      aria-label="Main"
      className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-md"
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link
            to="/"
            className="group flex items-center gap-2.5"
            onClick={() => setMobileOpen(false)}
          >
            <span className="relative grid size-8 place-items-center">
              <span className="absolute inset-0 rounded-md bg-accent/15 blur-md transition-opacity opacity-60 group-hover:opacity-100" />
              <img
                src={logoMark}
                alt="Ultimate Fan AI"
                width={32}
                height={32}
                className="relative size-7 object-contain drop-shadow-[0_0_8px_color-mix(in_oklab,var(--accent)_50%,transparent)] transition-transform group-hover:scale-105"
              />
            </span>
            <span className="font-display text-sm font-bold tracking-tight leading-none">
              ULTIMATE FAN <span className="text-accent">AI</span>
            </span>
          </Link>
          <div className="hidden items-center gap-1 xl:flex">
            {tabs.map((tab) => {
              const active = tab.to === "/" ? pathname === "/" : pathname.startsWith(tab.to);
              return (
                <Link
                  key={tab.to}
                  aria-current={active ? "page" : undefined}
                  to={tab.to}
                  className={`rounded-sm px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/search"
            className="grid size-8 place-items-center rounded-sm border border-border text-muted-foreground transition-colors hover:border-accent hover:text-foreground"
            aria-label="Search"
            title="Search"
          >
            <Search className="size-3.5" />
          </Link>
          <Link
            to="/chat"
            className="hidden items-center gap-2 rounded-sm border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent transition-colors hover:bg-accent/20 sm:flex"
          >
            <span className="size-1.5 rounded-full bg-accent" />
            Sports GPT
          </Link>
          <NotificationCenter />
          {user ? (
            <div className="hidden items-center gap-1 sm:flex">
              <Link
                to="/profile"
                className="grid size-8 place-items-center overflow-hidden rounded-full border border-accent/40 bg-accent/10 text-[10px] font-bold text-accent transition-transform hover:scale-105"
                aria-label="Profile"
                title={user.email ?? "Profile"}
              >
                {avatar ? <img src={avatar} alt="" className="size-full object-cover" /> : initials}
              </Link>

              <button
                onClick={signOut}
                className="grid size-8 place-items-center rounded-sm border border-border text-muted-foreground hover:text-foreground"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="size-3.5" />
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="hidden rounded-sm border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:border-accent sm:block"
            >
              Sign in
            </Link>
          )}
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            onClick={() => setMobileOpen((v) => !v)}
            className="grid size-9 place-items-center rounded-sm border border-border text-muted-foreground hover:text-foreground xl:hidden"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div
          id="mobile-menu"
          onKeyDown={(event) => event.key === "Escape" && setMobileOpen(false)}
          className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-border xl:hidden"
        >
          <div className="mx-auto max-w-7xl space-y-1 px-4 py-3 sm:px-6">
            {menu.map((tab) => {
              const active = tab.to === "/" ? pathname === "/" : pathname.startsWith(tab.to);
              return (
                <Link
                  key={tab.to}
                  aria-current={active ? "page" : undefined}
                  to={tab.to}
                  onClick={() => setMobileOpen(false)}
                  className={`block rounded-sm px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-secondary text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
            <div className="flex items-center gap-2 pt-2">
              <Link
                to="/chat"
                onClick={() => setMobileOpen(false)}
                className="flex flex-1 items-center justify-center gap-2 rounded-sm border border-accent/30 bg-accent/10 py-2 text-xs font-semibold text-accent"
              >
                <span className="size-1.5 rounded-full bg-accent" />
                Sports GPT
              </Link>
              {user ? (
                <button
                  onClick={signOut}
                  className="flex-1 rounded-sm border border-border bg-card py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  Sign out
                </button>
              ) : (
                <Link
                  to="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-sm border border-border bg-card py-2 text-center text-xs font-semibold hover:border-accent"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
