import { createFileRoute } from "@tanstack/react-router";
import { SportHub } from "@/components/sport-hub";
import hero from "@/assets/hero-f1.jpg";

export const Route = createFileRoute("/f1")({
  head: () => ({
    meta: [
      { title: "Formula 1 — Ultimate Fan AI" },
      {
        name: "description",
        content:
          "Formula 1 championship standings, race results and calendar from the Jolpica open data API.",
      },
      { property: "og:title", content: "Formula 1 — Ultimate Fan AI" },
      {
        property: "og:description",
        content:
          "Formula 1 championship standings, race results and calendar from the Jolpica open data API.",
      },
    ],
  }),
  component: () => (
    <SportHub
      sport="f1"
      title="Formula 1"
      kicker="Real championship data"
      image={hero}
      lead="Driver and constructor standings, results and the race calendar, plus a podium model tested on races it had never seen."
      hubs={[{ key: "f1", label: "Formula 1" }]}
    />
  ),
});
