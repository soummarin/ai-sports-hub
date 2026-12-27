-- Members could previously choose their own ranking handle by inserting it
-- directly. Only user_id may now be supplied, so the generated default applies.
REVOKE INSERT ON public.ranking_members FROM authenticated;
GRANT INSERT (user_id) ON public.ranking_members TO authenticated;

-- Replace handles that do not match the generated format.
UPDATE public.ranking_members
SET handle = 'fan_' || replace(gen_random_uuid()::text, '-', '')
WHERE handle !~ '^fan_[0-9a-f]{32}$';
UPDATE public.ranking_scores s
SET handle = m.handle
FROM public.ranking_members m
WHERE m.user_id = s.user_id AND m.handle <> s.handle;
ALTER TABLE public.ranking_members
  ADD CONSTRAINT ranking_members_generated_handle CHECK (handle ~ '^fan_[0-9a-f]{32}$');

-- Real community totals. Only counts leave the database, never who voted.
CREATE FUNCTION public.get_community_totals()
RETURNS TABLE (catalog_id text, choice text, votes bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT e.catalog_id, e.choice, count(*)
  FROM public.ranking_entries e
  GROUP BY e.catalog_id, e.choice
$$;
REVOKE EXECUTE ON FUNCTION public.get_community_totals() FROM public;
GRANT EXECUTE ON FUNCTION public.get_community_totals() TO anon, authenticated, service_role;

-- The original title quoted an invented probability. The id stays the same.
UPDATE public.ranking_catalog
SET title = 'Verstappen takes pole position'
WHERE id = 'prediction-2';
