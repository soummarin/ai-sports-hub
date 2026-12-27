export type VoteRow = { catalog_id: string; choice: string; votes: number };
export type CommunityTotals = Record<string, Record<string, number>>;

export function groupTotals(rows: VoteRow[]): CommunityTotals {
  const totals: CommunityTotals = {};
  for (const row of rows) (totals[row.catalog_id] ??= {})[row.choice] = Number(row.votes);
  return totals;
}

/** Percentages for a two-sided debate, or null while nobody has voted. */
export function debateSplit(votes: Record<string, number> | undefined) {
  const a = votes?.["a"] ?? 0;
  const b = votes?.["b"] ?? 0;
  const total = a + b;
  if (!total) return null;
  const pctA = Math.round((a / total) * 100);
  return { pctA, pctB: 100 - pctA, total };
}
