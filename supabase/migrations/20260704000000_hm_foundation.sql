-- Heatmaps, step 0 (foundation): projects, raw events, and an ingest volume budget.
-- Visitors are anonymous, so nobody but the service role (the hm-collect edge function) may write events.
-- Dashboard users read through RLS. Tests / participants / snapshots / shares arrive in later steps.
--
-- Grants are explicit and anon is revoked on purpose: another migration in this repo
-- (20260703000000) grants ALL on every public table to anon, and these tables must not inherit that.

-- Who may manage heatmap projects: same people as the app's `isUXSC` (uxsc, superadmin, mc).
CREATE OR REPLACE FUNCTION public.hm_is_manager()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(auth.uid(), 'uxsc'::public.app_role)
      OR public.has_role(auth.uid(), 'superadmin'::public.app_role)
      OR public.has_role(auth.uid(), 'mc'::public.app_role);
$$;

CREATE TABLE IF NOT EXISTS public.hm_projects (
  key             text PRIMARY KEY DEFAULT substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),  -- the public "project code" in the tracking snippet
  name            text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  project_id      text REFERENCES public.projects(id) ON DELETE SET NULL,       -- optional link to a dash project
  allowed_origins text[],                                                       -- NULL = open to any site
  excluded_paths  text[] NOT NULL DEFAULT '{}',                                 -- pages never recorded ('*' wildcard)
  retention_days  integer CHECK (retention_days IS NULL OR retention_days > 0), -- NULL = keep until deleted
  snapshots       boolean NOT NULL DEFAULT false,                               -- used from step 2
  created_by      uuid DEFAULT auth.uid(),
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_hm_projects_project ON public.hm_projects(project_id);

CREATE TABLE IF NOT EXISTS public.hm_events (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_key text NOT NULL REFERENCES public.hm_projects(key) ON DELETE CASCADE,
  session_id  text NOT NULL,
  url         text NOT NULL,                                  -- origin + redacted path, no query or hash
  device      text NOT NULL CHECK (device IN ('desktop','tablet','mobile')),
  type        text NOT NULL CHECK (type IN ('click','move','scroll')),
  x           integer NOT NULL, y integer NOT NULL,           -- px from the document's top-left
  vw          integer NOT NULL, vh integer NOT NULL,          -- viewport
  dw          integer NOT NULL, dh integer NOT NULL,          -- document
  depth       smallint,                                       -- scroll: max % reached
  selector    text,
  label       text,                                           -- owner-provided data-hm-label
  interactive boolean,                                        -- click: landed on something clickable (NULL = unknown)
  rage        boolean,                                        -- click: completed a rage burst
  test_id     uuid,                                           -- step 3 (FK added then)
  participant text,                                           -- step 3
  ts          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_hm_events_q    ON public.hm_events(project_key, url, device, type);
CREATE INDEX IF NOT EXISTS idx_hm_events_time ON public.hm_events(project_key, ts);

-- Per-project, per-minute event budget, so one leaked project code can't fill the database.
CREATE TABLE IF NOT EXISTS public.hm_ingest_budget (
  project_key text NOT NULL REFERENCES public.hm_projects(key) ON DELETE CASCADE,
  minute      timestamptz NOT NULL,
  n           integer NOT NULL DEFAULT 0,
  PRIMARY KEY (project_key, minute)
);

-- Adds `_n` events to the current minute; returns false when that would exceed `_cap`. Service role only.
CREATE OR REPLACE FUNCTION public.hm_take_budget(_key text, _n integer, _cap integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _used integer;
BEGIN
  INSERT INTO public.hm_ingest_budget AS b (project_key, minute, n)
  VALUES (_key, date_trunc('minute', now()), _n)
  ON CONFLICT (project_key, minute) DO UPDATE SET n = b.n + EXCLUDED.n
  RETURNING b.n INTO _used;
  DELETE FROM public.hm_ingest_budget WHERE minute < now() - interval '1 hour' AND project_key = _key;
  RETURN _used <= _cap;
END $$;

-- ---------- access ----------
ALTER TABLE public.hm_projects      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hm_events        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hm_ingest_budget ENABLE ROW LEVEL SECURITY;  -- no policies: service role only

-- Managers: full control. Everyone else: read the heatmap projects linked to a dash project they belong to.
DROP POLICY IF EXISTS hm_projects_select ON public.hm_projects;
CREATE POLICY hm_projects_select ON public.hm_projects FOR SELECT TO authenticated
  USING (public.hm_is_manager() OR (project_id IS NOT NULL AND public.is_project_member(auth.uid(), project_id)));
DROP POLICY IF EXISTS hm_projects_insert ON public.hm_projects;
CREATE POLICY hm_projects_insert ON public.hm_projects FOR INSERT TO authenticated WITH CHECK (public.hm_is_manager());
DROP POLICY IF EXISTS hm_projects_update ON public.hm_projects;
CREATE POLICY hm_projects_update ON public.hm_projects FOR UPDATE TO authenticated
  USING (public.hm_is_manager()) WITH CHECK (public.hm_is_manager());
DROP POLICY IF EXISTS hm_projects_delete ON public.hm_projects;
CREATE POLICY hm_projects_delete ON public.hm_projects FOR DELETE TO authenticated USING (public.hm_is_manager());

DROP POLICY IF EXISTS hm_events_select ON public.hm_events;
CREATE POLICY hm_events_select ON public.hm_events FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.hm_projects p WHERE p.key = hm_events.project_key));  -- p's own RLS applies
DROP POLICY IF EXISTS hm_events_delete ON public.hm_events;
CREATE POLICY hm_events_delete ON public.hm_events FOR DELETE TO authenticated USING (public.hm_is_manager());

REVOKE ALL ON public.hm_projects, public.hm_events, public.hm_ingest_budget FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.hm_projects TO authenticated;
GRANT SELECT, DELETE                 ON public.hm_events   TO authenticated;
GRANT ALL ON public.hm_projects, public.hm_events, public.hm_ingest_budget TO service_role;

REVOKE ALL ON FUNCTION public.hm_take_budget(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hm_take_budget(text, integer, integer) TO service_role;
REVOKE ALL ON FUNCTION public.hm_is_manager() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hm_is_manager() TO authenticated, service_role;
