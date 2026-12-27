import { createFileRoute, notFound } from "@tanstack/react-router";
import { EntityNotFound, EntityProfile, EntityRouteError } from "@/components/entity-profile";
import { driverQuery } from "@/lib/sports/sports.functions";

export const Route = createFileRoute("/driver/$id")({
  loader: async ({ context, params }) => {
    const details = await context.queryClient.fetchQuery(driverQuery(params.id));
    if (!details) throw notFound();
    return details;
  },
  head: ({ loaderData }) => {
    const title = `${loaderData?.name ?? "Driver"} — Ultimate Fan AI`;
    return {
      meta: [
        { title },
        { name: "description", content: loaderData?.subtitle ?? "Driver profile" },
        { property: "og:title", content: title },
      ],
    };
  },
  errorComponent: EntityRouteError,
  notFoundComponent: EntityNotFound,
  component: DriverProfilePage,
});

function DriverProfilePage() {
  const details = Route.useLoaderData();
  return <EntityProfile key={details.id} details={details} />;
}
