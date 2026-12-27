import { createFileRoute, notFound } from "@tanstack/react-router";
import { EntityNotFound, EntityProfile, EntityRouteError } from "@/components/entity-profile";
import { teamQuery } from "@/lib/sports/sports.functions";

export const Route = createFileRoute("/team/$id")({
  loader: async ({ context, params }) => {
    const details = await context.queryClient.fetchQuery(teamQuery(params.id));
    if (!details) throw notFound();
    return details;
  },
  head: ({ loaderData }) => {
    const title = `${loaderData?.name ?? "Team"} — Ultimate Fan AI`;
    return {
      meta: [
        { title },
        { name: "description", content: loaderData?.subtitle ?? "Team profile" },
        { property: "og:title", content: title },
      ],
    };
  },
  errorComponent: EntityRouteError,
  notFoundComponent: EntityNotFound,
  component: TeamProfilePage,
});

function TeamProfilePage() {
  const details = Route.useLoaderData();
  return <EntityProfile key={details.id} details={details} />;
}
