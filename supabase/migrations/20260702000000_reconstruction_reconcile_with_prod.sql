-- RECONSTRUCTION RECONCILE: brings the replayed schema in line with how prod looks today, for the
-- things prod changed by hand (not in any migration). Evidence: src/integrations/supabase/types.ts,
-- app code usage, and supabase/lovable-schema-reference.sql. Policies/triggers named in migrations are
-- deliberately NOT overridden (the dump paraphrased those).

-- 1) Objects removed by hand in prod
DROP TABLE IF EXISTS public.additional_survey_questions CASCADE;
ALTER TABLE public.projects DROP COLUMN IF EXISTS ux_team_member_id;

-- 2) Column defaults
ALTER TABLE public.custom_metrics_desirability ALTER COLUMN testing_type SET DEFAULT 'all';
ALTER TABLE public.custom_metrics_ops_impact   ALTER COLUMN testing_type SET DEFAULT 'all';
ALTER TABLE public.custom_metrics_usability    ALTER COLUMN testing_type SET DEFAULT 'all';
ALTER TABLE public.objectives  ALTER COLUMN custom_metrics SET DEFAULT '{}'::jsonb;
ALTER TABLE public.scorecards  ALTER COLUMN custom_metrics SET DEFAULT '{}'::jsonb;
ALTER TABLE public.projects    ALTER COLUMN vendor_ux_team_size SET DEFAULT 0;
ALTER TABLE public.survey_responses ALTER COLUMN response_count SET DEFAULT 1;

-- 3) Foreign keys (prod: no ON DELETE CASCADE on chapter links; hierarchy FKs present)
ALTER TABLE public.projects   DROP CONSTRAINT IF EXISTS projects_chapter_id_fkey;
ALTER TABLE public.projects   ADD CONSTRAINT projects_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.chapters(id);
ALTER TABLE public.portfolios DROP CONSTRAINT IF EXISTS portfolios_chapter_id_fkey;
ALTER TABLE public.portfolios ADD CONSTRAINT portfolios_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.chapters(id);
ALTER TABLE public.projects   DROP CONSTRAINT IF EXISTS projects_portfolio_id_fkey;
ALTER TABLE public.projects   ADD CONSTRAINT projects_portfolio_id_fkey FOREIGN KEY (portfolio_id) REFERENCES public.portfolios(id);
ALTER TABLE public.projects   DROP CONSTRAINT IF EXISTS projects_programme_id_fkey;
ALTER TABLE public.projects   ADD CONSTRAINT projects_programme_id_fkey FOREIGN KEY (programme_id) REFERENCES public.programmes(id);
ALTER TABLE public.mc_project_watchlist DROP CONSTRAINT IF EXISTS mc_project_watchlist_project_id_fkey;
ALTER TABLE public.mc_project_watchlist ADD CONSTRAINT mc_project_watchlist_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;
ALTER TABLE public.project_shared_viewers DROP CONSTRAINT IF EXISTS project_shared_viewers_project_id_fkey;
ALTER TABLE public.project_shared_viewers ADD CONSTRAINT project_shared_viewers_project_id_fkey FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;

-- 4) Unique / check constraints
ALTER TABLE public.project_team_members DROP CONSTRAINT IF EXISTS project_team_members_project_id_team_member_id_key;
ALTER TABLE public.project_team_members ADD CONSTRAINT project_team_members_project_id_team_member_id_key UNIQUE (project_id, team_member_id);
ALTER TABLE public.survey_metrics DROP CONSTRAINT IF EXISTS survey_metrics_survey_id_key;
ALTER TABLE public.survey_metrics ADD CONSTRAINT survey_metrics_survey_id_key UNIQUE (survey_id);  -- needed by ON CONFLICT (survey_id)
ALTER TABLE public.user_roles DROP CONSTRAINT IF EXISTS user_roles_user_id_key;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_key UNIQUE (user_id);              -- needed by ON CONFLICT (user_id)
ALTER TABLE public.nominal_roll DROP CONSTRAINT IF EXISTS nominal_roll_staff_type_check;
ALTER TABLE public.nominal_roll ADD CONSTRAINT nominal_roll_staff_type_check CHECK (staff_type = ANY (ARRAY['dsta','vendor','iwf']));
ALTER TABLE public.surveys DROP CONSTRAINT IF EXISTS valid_testing_type;
ALTER TABLE public.surveys ADD CONSTRAINT valid_testing_type CHECK (testing_type = ANY (ARRAY['prototype','system','baseline']));
-- flag_type: migrations allow only due_soon/overdue but the app also uses never_tested/below_target; allow the union.
ALTER TABLE public.pulse_check_flags DROP CONSTRAINT IF EXISTS pulse_check_flags_flag_type_check;
ALTER TABLE public.pulse_check_flags ADD CONSTRAINT pulse_check_flags_flag_type_check
  CHECK (flag_type = ANY (ARRAY['never_tested','due_soon','overdue','target_met','below_target']));

-- 5) Triggers backed by the hand-made functions (in 20260414141002) that prod uses
DROP TRIGGER IF EXISTS sync_programme_chapter_name_trigger ON public.programmes;
CREATE TRIGGER sync_programme_chapter_name_trigger BEFORE INSERT OR UPDATE ON public.programmes FOR EACH ROW EXECUTE FUNCTION public.sync_programme_chapter_name();
DROP TRIGGER IF EXISTS update_project_programme_names_trigger ON public.programmes;
CREATE TRIGGER update_project_programme_names_trigger AFTER UPDATE ON public.programmes FOR EACH ROW EXECUTE FUNCTION public.update_project_programme_names();
DROP TRIGGER IF EXISTS sync_project_portfolio_name_trigger ON public.projects;
CREATE TRIGGER sync_project_portfolio_name_trigger BEFORE INSERT OR UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.sync_project_portfolio_name();
DROP TRIGGER IF EXISTS sync_project_programme_name_trigger ON public.projects;
CREATE TRIGGER sync_project_programme_name_trigger BEFORE INSERT OR UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.sync_project_programme_name();
DROP TRIGGER IF EXISTS trigger_sync_response_project_chapter ON public.survey_responses;
CREATE TRIGGER trigger_sync_response_project_chapter BEFORE INSERT ON public.survey_responses FOR EACH ROW EXECUTE FUNCTION public.sync_response_project_chapter();
DROP TRIGGER IF EXISTS trigger_update_survey_metrics ON public.survey_responses;
CREATE TRIGGER trigger_update_survey_metrics AFTER INSERT OR DELETE OR UPDATE ON public.survey_responses FOR EACH ROW EXECUTE FUNCTION public.update_survey_metrics_on_response_change();
DROP TRIGGER IF EXISTS update_survey_remarks_timestamp_trigger ON public.survey_responses;
CREATE TRIGGER update_survey_remarks_timestamp_trigger BEFORE UPDATE ON public.survey_responses FOR EACH ROW EXECUTE FUNCTION public.update_survey_remarks_timestamp();
DROP TRIGGER IF EXISTS update_survey_metrics_timestamp_trigger ON public.survey_metrics;
CREATE TRIGGER update_survey_metrics_timestamp_trigger BEFORE UPDATE ON public.survey_metrics FOR EACH ROW EXECUTE FUNCTION public.update_survey_metrics_timestamp();
DROP TRIGGER IF EXISTS update_key_results_timestamp ON public.key_results;
CREATE TRIGGER update_key_results_timestamp BEFORE UPDATE ON public.key_results FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();
DROP TRIGGER IF EXISTS update_objectives_timestamp ON public.objectives;
CREATE TRIGGER update_objectives_timestamp BEFORE UPDATE ON public.objectives FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();
DROP TRIGGER IF EXISTS update_scorecards_timestamp ON public.scorecards;
CREATE TRIGGER update_scorecards_timestamp BEFORE UPDATE ON public.scorecards FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();
