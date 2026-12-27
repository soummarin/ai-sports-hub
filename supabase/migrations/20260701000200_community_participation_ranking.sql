CREATE TABLE public.ranking_catalog (id text PRIMARY KEY, kind text NOT NULL CHECK (kind IN ('prediction','debate')), sport text NOT NULL CHECK (sport IN ('football','f1','nba','ufc')), title text NOT NULL);
GRANT SELECT ON public.ranking_catalog TO authenticated;
GRANT ALL ON public.ranking_catalog TO service_role;
ALTER TABLE public.ranking_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY catalog_read ON public.ranking_catalog FOR SELECT TO authenticated USING (true);
INSERT INTO public.ranking_catalog(id,kind,sport,title) VALUES
('prediction-0','prediction','ufc','Pereira via KO in Round 2 vs Hill'),('prediction-1','prediction','nba','Celtics cover -7.5 spread vs Heat'),('prediction-2','prediction','f1','Verstappen pole position (rain prob 65%)'),('prediction-3','prediction','football','Both teams to score — Liverpool vs Spurs'),('prediction-4','prediction','football','Bellingham anytime goalscorer'),('prediction-5','prediction','ufc','Fight ends in distance — Holloway vs Allen'),('prediction-6','prediction','nba','Jokić triple-double (rebounds & assists)'),('prediction-7','prediction','f1','McLaren P2 in constructors by season end'),('debate-0','debate','football','Messi vs Ronaldo — peak season impact'),('debate-1','debate','f1','Hamilton vs Verstappen — best wet driver?'),('debate-2','debate','nba','Jordan vs LeBron — career resume'),('debate-3','debate','ufc','Khabib vs Jon Jones — pound-for-pound GOAT');
CREATE TABLE public.ranking_members (user_id uuid PRIMARY KEY, handle text NOT NULL DEFAULT ('fan_' || replace(gen_random_uuid()::text,'-','')), joined_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT ON public.ranking_members TO authenticated;
GRANT ALL ON public.ranking_members TO service_role;
ALTER TABLE public.ranking_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY member_read ON public.ranking_members FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE POLICY member_join ON public.ranking_members FOR INSERT TO authenticated WITH CHECK (user_id=(select auth.uid()));
CREATE TABLE public.ranking_entries (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.ranking_members(user_id) ON DELETE CASCADE, catalog_id text NOT NULL REFERENCES public.ranking_catalog(id), choice text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id,catalog_id));
CREATE INDEX ranking_entries_catalog_idx ON public.ranking_entries(catalog_id);
GRANT SELECT,INSERT ON public.ranking_entries TO authenticated;
GRANT ALL ON public.ranking_entries TO service_role;
ALTER TABLE public.ranking_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY entry_read ON public.ranking_entries FOR SELECT TO authenticated USING (user_id=(select auth.uid()));
CREATE POLICY entry_insert ON public.ranking_entries FOR INSERT TO authenticated WITH CHECK (user_id=(select auth.uid()));
CREATE TABLE public.ranking_scores (user_id uuid NOT NULL REFERENCES public.ranking_members(user_id) ON DELETE CASCADE, sport text NOT NULL CHECK (sport IN ('all','football','f1','nba','ufc')), handle text NOT NULL, score integer NOT NULL DEFAULT 0, predictions integer NOT NULL DEFAULT 0, debates integer NOT NULL DEFAULT 0, PRIMARY KEY(user_id,sport));
CREATE INDEX ranking_scores_order_idx ON public.ranking_scores(sport,score DESC,user_id);
GRANT SELECT ON public.ranking_scores TO authenticated;
GRANT ALL ON public.ranking_scores TO service_role;
ALTER TABLE public.ranking_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY scores_read ON public.ranking_scores FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.ranking_members WHERE user_id=(select auth.uid())));
CREATE FUNCTION public.initialize_ranking_member() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
INSERT INTO public.ranking_scores(user_id,sport,handle) SELECT NEW.user_id,s,NEW.handle FROM unnest(ARRAY['all','football','f1','nba','ufc']) s; RETURN NEW; END $$;
REVOKE EXECUTE ON FUNCTION public.initialize_ranking_member() FROM public,anon,authenticated;
CREATE TRIGGER ranking_member_created AFTER INSERT ON public.ranking_members FOR EACH ROW EXECUTE FUNCTION public.initialize_ranking_member();
CREATE FUNCTION public.validate_ranking_entry() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ DECLARE entry_kind text; BEGIN SELECT kind INTO entry_kind FROM public.ranking_catalog WHERE id=NEW.catalog_id;
IF entry_kind IS NULL OR (entry_kind='prediction' AND NEW.choice<>'agree') OR (entry_kind='debate' AND NEW.choice NOT IN ('a','b')) THEN RAISE EXCEPTION 'Invalid selection'; END IF; RETURN NEW; END $$;
REVOKE EXECUTE ON FUNCTION public.validate_ranking_entry() FROM public,anon,authenticated;
CREATE TRIGGER ranking_entry_validate BEFORE INSERT ON public.ranking_entries FOR EACH ROW EXECUTE FUNCTION public.validate_ranking_entry();
CREATE FUNCTION public.credit_ranking_entry() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE entry_kind text; entry_sport text; BEGIN SELECT kind,sport INTO entry_kind,entry_sport FROM public.ranking_catalog WHERE id=NEW.catalog_id;
UPDATE public.ranking_scores SET score=score+1,predictions=predictions+CASE WHEN entry_kind='prediction' THEN 1 ELSE 0 END,debates=debates+CASE WHEN entry_kind='debate' THEN 1 ELSE 0 END WHERE user_id=NEW.user_id AND sport IN ('all',entry_sport); RETURN NEW; END $$;
REVOKE EXECUTE ON FUNCTION public.credit_ranking_entry() FROM public,anon,authenticated;
CREATE TRIGGER ranking_entry_credit AFTER INSERT ON public.ranking_entries FOR EACH ROW EXECUTE FUNCTION public.credit_ranking_entry();
CREATE FUNCTION public.get_participation_ranking(selected_sport text DEFAULT 'all', page_number integer DEFAULT 1) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
WITH ranked AS (SELECT user_id,handle,score,predictions,debates,dense_rank() OVER (ORDER BY score DESC) AS rank FROM public.ranking_scores WHERE sport=selected_sport AND score>0), page_rows AS (SELECT * FROM ranked ORDER BY score DESC,user_id LIMIT 20 OFFSET (greatest(1,least(page_number,100000))-1)*20)
SELECT jsonb_build_object('items',coalesce((SELECT jsonb_agg(jsonb_build_object('handle',handle,'score',score,'predictions',predictions,'debates',debates,'rank',rank,'isMe',user_id=(select auth.uid())) ORDER BY score DESC,user_id) FROM page_rows),'[]'::jsonb),'total',(SELECT count(*) FROM ranked),'me',(SELECT jsonb_build_object('handle',s.handle,'score',s.score,'predictions',s.predictions,'debates',s.debates,'rank',(SELECT rank FROM ranked WHERE user_id=s.user_id)) FROM public.ranking_scores s WHERE s.user_id=(select auth.uid()) AND s.sport=selected_sport)); $$;
REVOKE EXECUTE ON FUNCTION public.get_participation_ranking(text,integer) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.get_participation_ranking(text,integer) TO authenticated,service_role;
ALTER PUBLICATION supabase_realtime ADD TABLE public.ranking_scores;