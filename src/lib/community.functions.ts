import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { createAnonymousClient } from "@/integrations/supabase/auth-middleware";
import { isSupabaseConfigured } from "@/integrations/supabase/config";
import { groupTotals } from "./community";

/** Null means totals could not be read, which is different from zero votes. */
const fetchTotals = createServerFn({ method: "GET" }).handler(async () => {
  if (!isSupabaseConfigured()) return null;
  const { data, error } = await createAnonymousClient().rpc("get_community_totals");
  if (error) {
    console.error("[community]", error.message);
    return null;
  }
  return groupTotals(data ?? []);
});

export const communityTotalsQuery = queryOptions({
  queryKey: ["community-totals"],
  queryFn: () => fetchTotals(),
  staleTime: 30_000,
});
