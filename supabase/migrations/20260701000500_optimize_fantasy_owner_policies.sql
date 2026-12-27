ALTER POLICY "Owner reads fantasy draft" ON public.fantasy_drafts USING((select auth.uid())=user_id);
ALTER POLICY "Owner creates fantasy draft" ON public.fantasy_drafts WITH CHECK((select auth.uid())=user_id);
ALTER POLICY "Owner updates fantasy draft" ON public.fantasy_drafts USING((select auth.uid())=user_id) WITH CHECK((select auth.uid())=user_id);
ALTER POLICY "Owner deletes fantasy draft" ON public.fantasy_drafts USING((select auth.uid())=user_id);