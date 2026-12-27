import { createFileRoute } from "@tanstack/react-router";
import { SportHub } from "@/components/sport-hub";
import hero from "@/assets/hero-ufc.jpg";

export const Route = createFileRoute("/ufc")({
  head: () => ({
    meta: [
      { title: "UFC — Ultimate Fan AI" },
      {
        name: "description",
        content: "A demonstration UFC hub using clearly labelled sample data.",
      },
      { property: "og:title", content: "UFC — Ultimate Fan AI" },
      {
        property: "og:description",
        content: "A demonstration UFC hub using clearly labelled sample data.",
      },
    ],
  }),
  component: () => (
    <SportHub
      sport="ufc"
      title="UFC"
      kicker="Demo hub"
      image={hero}
      lead="A preview of this hub with sample data. No free, reliable UFC source is connected, so nothing here is current."
      hubs={[{ key: "ufc", label: "UFC" }]}
    />
  ),
});
