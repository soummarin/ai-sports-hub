REVOKE ALL ON public.ranking_catalog, public.ranking_members, public.ranking_entries, public.ranking_scores FROM anon, authenticated, public;
GRANT SELECT ON public.ranking_catalog TO authenticated;
GRANT SELECT,INSERT ON public.ranking_members,public.ranking_entries TO authenticated;
GRANT SELECT ON public.ranking_scores TO authenticated;