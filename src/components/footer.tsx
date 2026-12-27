import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

const links = [
  { to: "/football", label: "Football" },
  { to: "/f1", label: "F1" },
  { to: "/nba", label: "NBA" },
  { to: "/ufc", label: "UFC" },
  { to: "/predictions", label: "Predictions" },
  { to: "/debates", label: "Debates" },
  { to: "/chat", label: "Sports GPT" },
];

export function Footer() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
          <div className="space-y-2 text-center sm:text-left">
            <p className="font-display text-sm font-bold tracking-tight">
              ULTIMATE FAN <span className="text-accent">AI</span>
            </p>
            <p className="max-w-xs text-xs text-muted-foreground">
              A portfolio project: real sports data, a grounded AI assistant and a tested F1 model.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-4 gap-y-2">
            {links.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                className="text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-8 border-t border-border pt-4 text-center">
          <p className="mx-auto max-w-3xl text-[11px] leading-relaxed text-muted-foreground">
            Formula 1 data from{" "}
            <Source href="https://github.com/jolpica/jolpica-f1">Jolpica F1</Source> (CC BY-NC-SA
            4.0). Bundesliga data from{" "}
            <Source href="https://www.openligadb.de">OpenLigaDB (www.openligadb.de)</Source>,
            licensed under{" "}
            <Source href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</Source>. Premier
            League fixtures from{" "}
            <Source href="https://github.com/openfootball">openfootball</Source> (public domain).
            Not affiliated with any league or team.
          </p>
        </div>
      </div>
    </footer>
  );
}

function Source({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} className="underline underline-offset-2 hover:text-foreground">
      {children}
    </a>
  );
}
