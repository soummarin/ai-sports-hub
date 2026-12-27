import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useAuth } from "./use-auth";
import {
  getRankingEntries,
  getRankingMembership,
  joinRanking,
  saveRankingEntry,
} from "@/lib/ranking.functions";

export function useRankingParticipation() {
  const { user, loading } = useAuth();
  const client = useQueryClient();
  const fetchMembership = useServerFn(getRankingMembership);
  const fetchEntries = useServerFn(getRankingEntries);
  const join = useServerFn(joinRanking);
  const save = useServerFn(saveRankingEntry);
  const membership = useQuery({
    queryKey: ["ranking-membership", user?.id],
    queryFn: () => fetchMembership(),
    enabled: !!user,
    staleTime: 30_000,
  });
  const entries = useQuery({
    queryKey: ["ranking-entries", user?.id],
    queryFn: () => fetchEntries(),
    enabled: !!user && !!membership.data,
    staleTime: 30_000,
  });
  const invalidate = () => {
    client.invalidateQueries({ queryKey: ["ranking-membership", user?.id] });
    client.invalidateQueries({ queryKey: ["ranking-entries", user?.id] });
    client.invalidateQueries({ queryKey: ["ranking"] });
    client.invalidateQueries({ queryKey: ["community-totals"] });
  };
  const joinMutation = useMutation({ mutationFn: join, onSuccess: invalidate });
  const saveMutation = useMutation({ mutationFn: save, onSuccess: invalidate });
  return { user, loading, membership, entries, joinMutation, saveMutation };
}
