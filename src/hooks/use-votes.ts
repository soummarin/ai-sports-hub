import { useQuery } from "@tanstack/react-query";
import { communityTotalsQuery } from "@/lib/community.functions";

/** Votes for one question: undefined while loading, null when totals are unavailable. */
export function useVotes() {
  const { data, isError } = useQuery(communityTotalsQuery);
  return (id: string) => (isError || data === null ? null : data && (data[id] ?? {}));
}
