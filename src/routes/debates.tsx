import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/debates")({
  head: () => ({
    meta: [
      { title: "AI Debates — Ultimate Fan AI" },
      {
        name: "description",
        content:
          "Messi vs Ronaldo, Jordan vs LeBron, Hamilton vs Verstappen — AI-mediated debates with saved member votes.",
      },
      { property: "og:title", content: "AI Debates — Ultimate Fan AI" },
      {
        property: "og:description",
        content: "AI-mediated GOAT debates with saved member votes.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DebatesPage,
});

function DebatesPage() {
  return <Outlet />;
}
