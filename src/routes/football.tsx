import { createFileRoute } from "@tanstack/react-router";
import { SportHub } from "@/components/sport-hub";
import hero from "@/assets/hero-football.jpg";

export const Route = createFileRoute("/football")({
  head: () => ({
    meta: [
      { title: "Football — Ultimate Fan AI" },
      {
        name: "description",
        content:
          "Bundesliga and Premier League tables, fixtures and results from open data sources.",
      },
      { property: "og:title", content: "Football — Ultimate Fan AI" },
      {
        property: "og:description",
        content:
          "Bundesliga and Premier League tables, fixtures and results from open data sources.",
      },
    ],
  }),
  component: () => (
    <SportHub
      sport="football"
      title="Football"
      kicker="Bundesliga & Premier League"
      image={hero}
      lead="Tables, fixtures and results from open data. Each table shows its source and how up to date it is."
      hubs={[
        { key: "bl1", label: "Bundesliga" },
        { key: "pl", label: "Premier League" },
      ]}
    />
  ),
});
