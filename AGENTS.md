# Project rules

- Community participation scores are maintained by database triggers from unique catalog-backed entries, never client-submitted totals; this prevents duplicate or forged points.
- Ranking catalog IDs must remain stable and match the prediction/debate records they identify; this preserves saved selections across releases.
- Fantasy drafts use an owner-scoped Supabase table and authenticated server functions, independently of community rankings; this keeps private planning separate from participation scores.
