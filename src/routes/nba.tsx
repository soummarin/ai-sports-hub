import { createFileRoute } from "@tanstack/react-router";
import { SportHub } from "@/components/sport-hub";
import hero from "@/assets/hero-nba.jpg";

export const Route = createFileRoute("/nba")({
  head: () => ({
    meta: [
      { title: "NBA — Ultimate Fan AI" },
      {
        name: "description",
        content: "A demonstration NBA hub using clearly labelled sample data.",
      },
      { property: "og:title", content: "NBA — Ultimate Fan AI" },
      {
        property: "og:description",
        content: "A demonstration NBA hub using clearly labelled sample data.",
      },
    ],
  }),
  component: () => (
    <SportHub
      sport="nba"
      title="NBA"
      kicker="Demo hub"
      image={hero}
      lead="A preview of this hub with sample data. No free, reliable NBA source is connected, so nothing here is current."
      hubs={[{ key: "nba", label: "NBA" }]}
    />
  ),
});
