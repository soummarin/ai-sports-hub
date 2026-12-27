import { Link } from "@tanstack/react-router";

interface Props {
  to: "/football" | "/f1" | "/nba" | "/ufc";
  label: string;
  tagline: string;
  code: string;
  image: string;
}

export function SportTile({ to, label, tagline, code, image }: Props) {
  return (
    <Link
      to={to}
      className="group relative aspect-square overflow-hidden rounded-sm border border-border bg-card"
    >
      <img
        src={image}
        alt=""
        loading="lazy"
        className="absolute inset-0 size-full object-cover opacity-50 grayscale transition-all duration-700 group-hover:scale-105 group-hover:opacity-70 group-hover:grayscale-0"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-background/10" />
      <div className="absolute inset-0 flex flex-col justify-between p-4">
        <span className="font-mono text-[10px] text-muted-foreground transition-colors group-hover:text-accent">
          [{code}]
        </span>
        <div>
          <h4 className="text-base font-semibold">{label}</h4>
          <span className="mono-label">{tagline}</span>
        </div>
      </div>
    </Link>
  );
}
