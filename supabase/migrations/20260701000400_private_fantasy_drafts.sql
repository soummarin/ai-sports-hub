CREATE FUNCTION public.valid_fantasy_draft(roster jsonb, captain uuid) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=public AS $$
DECLARE item jsonb; ids text[] := '{}'; names text[] := '{}';
BEGIN
IF jsonb_typeof(roster) <> 'array' OR jsonb_array_length(roster)>15 THEN RETURN false; END IF;
FOR item IN SELECT value FROM jsonb_array_elements(roster) LOOP
IF jsonb_typeof(item) <> 'object' OR coalesce(item->>'id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR length(trim(coalesce(item->>'name',''))) NOT BETWEEN 2 AND 60 OR coalesce(item->>'position','') NOT IN ('GK','DEF','MID','FWD') THEN RETURN false; END IF;
IF item->>'id'=ANY(ids) OR lower(trim(item->>'name'))=ANY(names) THEN RETURN false; END IF;
ids := array_append(ids,item->>'id'); names := array_append(names,lower(trim(item->>'name')));
END LOOP;
RETURN (cardinality(ids)=0 AND captain IS NULL) OR (cardinality(ids)>0 AND captain IS NOT NULL AND captain::text=ANY(ids));
END $$;
CREATE TABLE public.fantasy_drafts(user_id uuid PRIMARY KEY, name text NOT NULL CHECK(length(trim(name)) BETWEEN 2 AND 60), roster jsonb NOT NULL DEFAULT '[]', captain_id uuid, updated_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT valid_roster CHECK(public.valid_fantasy_draft(roster,captain_id)));
REVOKE ALL ON public.fantasy_drafts FROM anon, authenticated, PUBLIC;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.fantasy_drafts TO authenticated;
GRANT ALL ON public.fantasy_drafts TO service_role;
ALTER TABLE public.fantasy_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads fantasy draft" ON public.fantasy_drafts FOR SELECT TO authenticated USING(auth.uid()=user_id);
CREATE POLICY "Owner creates fantasy draft" ON public.fantasy_drafts FOR INSERT TO authenticated WITH CHECK(auth.uid()=user_id);
CREATE POLICY "Owner updates fantasy draft" ON public.fantasy_drafts FOR UPDATE TO authenticated USING(auth.uid()=user_id) WITH CHECK(auth.uid()=user_id);
CREATE POLICY "Owner deletes fantasy draft" ON public.fantasy_drafts FOR DELETE TO authenticated USING(auth.uid()=user_id);