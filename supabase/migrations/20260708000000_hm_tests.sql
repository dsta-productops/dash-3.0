-- Heatmaps, step 3: usability tests. A test is a task + a prototype link. Participants open /t/<id>, agree to what is
-- recorded, do the task, and press "I'm done" / "I can't do this". Their clicks are tagged with the test and their label,
-- and the pages they reach are recorded, so success and time can be computed.
--
-- Access: managers create/delete tests; anyone who can view the project can read them. Participants and page visits are
-- NOT directly readable by anyone (labels may identify people): the dashboard goes through the functions below, which
-- check access. Participants and the prototype talk to the hm-test / hm-collect edge functions (service role).

-- ---------- tables ----------
CREATE OR REPLACE FUNCTION public.hm_valid_paths(p text[]) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$ SELECT COALESCE(bool_and(x ~ '^/' AND char_length(x) <= 200), true) FROM unnest(p) AS x $$;

CREATE TABLE IF NOT EXISTS public.hm_tests (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),     -- unguessable: it is the participant link
  project_key    text NOT NULL REFERENCES public.hm_projects(key) ON DELETE CASCADE,
  name           text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  prototype_url  text NOT NULL CHECK (prototype_url ~* '^https?://[^[:space:]]+$' AND char_length(prototype_url) <= 500),
  task           text NOT NULL CHECK (char_length(task) BETWEEN 1 AND 1000),
  note           text CHECK (note IS NULL OR char_length(note) <= 1000),
  goal_path      text CHECK (goal_path IS NULL OR (goal_path ~ '^/' AND char_length(goal_path) <= 200)),   -- the page that means "done"
  expected_paths text[] NOT NULL DEFAULT '{}' CHECK (cardinality(expected_paths) <= 20 AND public.hm_valid_paths(expected_paths)),
  created_by     uuid DEFAULT auth.uid(),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CHECK (cardinality(expected_paths) = 0 OR goal_path IS NOT NULL)  -- an expected route needs a success page
);
CREATE INDEX IF NOT EXISTS idx_hm_tests_project ON public.hm_tests(project_key, created_at DESC);

CREATE TABLE IF NOT EXISTS public.hm_participants (
  test_id      uuid NOT NULL REFERENCES public.hm_tests(id) ON DELETE CASCADE,
  label        text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 40),
  consented_at timestamptz NOT NULL DEFAULT now(),
  outcome      text CHECK (outcome IN ('done', 'gave_up')),    -- NULL = still going / left
  finished_at  timestamptz,                                    -- server clock
  ended_at     timestamptz,                                    -- participant's browser clock (plausibility-checked)
  PRIMARY KEY (test_id, label)
);

-- Pages reached during a test (never recorded for ordinary visitors).
CREATE TABLE IF NOT EXISTS public.hm_pageviews (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_key text NOT NULL REFERENCES public.hm_projects(key) ON DELETE CASCADE,
  test_id     uuid NOT NULL REFERENCES public.hm_tests(id) ON DELETE CASCADE,
  participant text NOT NULL,
  session_id  text NOT NULL,
  url         text NOT NULL,
  at          timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_hm_pageviews_test ON public.hm_pageviews(test_id, participant, at);

-- Events recorded during a test point at it; deleting the test deletes them.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hm_events_test_fk') THEN
    ALTER TABLE public.hm_events ADD CONSTRAINT hm_events_test_fk FOREIGN KEY (test_id) REFERENCES public.hm_tests(id) ON DELETE CASCADE;
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_hm_events_test ON public.hm_events(project_key, test_id, participant);

-- ---------- access ----------
ALTER TABLE public.hm_tests        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hm_participants ENABLE ROW LEVEL SECURITY;   -- no policies: service role + functions only
ALTER TABLE public.hm_pageviews    ENABLE ROW LEVEL SECURITY;   -- no policies: service role + functions only

DROP POLICY IF EXISTS hm_tests_select ON public.hm_tests;
CREATE POLICY hm_tests_select ON public.hm_tests FOR SELECT TO authenticated USING (public.hm_can_view(project_key));
DROP POLICY IF EXISTS hm_tests_insert ON public.hm_tests;
CREATE POLICY hm_tests_insert ON public.hm_tests FOR INSERT TO authenticated WITH CHECK (public.hm_is_manager());
DROP POLICY IF EXISTS hm_tests_delete ON public.hm_tests;
CREATE POLICY hm_tests_delete ON public.hm_tests FOR DELETE TO authenticated USING (public.hm_is_manager());

REVOKE ALL ON public.hm_tests, public.hm_participants, public.hm_pageviews FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.hm_tests TO authenticated;
GRANT ALL ON public.hm_tests, public.hm_participants, public.hm_pageviews TO service_role;

-- ---------- path helpers (same rules as the tracker's excluded-page patterns) ----------
-- "/orders/*" matches "/orders/:id"; a trailing slash is ignored; the query string is ignored.
CREATE OR REPLACE FUNCTION public.hm_path_matches(_pattern text, _path text) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$
  SELECT (CASE WHEN char_length(_path) > 1 THEN regexp_replace(_path, '/+$', '') ELSE _path END) ~
         ('^' || replace(regexp_replace(CASE WHEN char_length(_pattern) > 1 THEN regexp_replace(_pattern, '/+$', '') ELSE _pattern END,
                                        '([.+?^${}()|\[\]\\])', '\\\1', 'g'), '*', '.*') || '$');
$$;

-- "http://x.com/a/b?q=1#h" -> "/a/b"; "http://x.com" -> "/"
CREATE OR REPLACE FUNCTION public.hm_path_of(_url text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(NULLIF(regexp_replace(split_part(split_part(_url, '#', 1), '?', 1), '^[a-zA-Z][a-zA-Z0-9+.-]*://[^/]*', ''), ''), '/');
$$;

CREATE OR REPLACE FUNCTION public.hm_can_view_test(_test uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.hm_tests t WHERE t.id = _test AND public.hm_can_view(t.project_key));
$$;

-- ---------- results ----------
-- Computed when read, from participants + the pages they reached, so nothing goes stale.
--  * Success (needs a success page): the participant reached it. With an expected route, "direct" means every page
--    they visited was on that route (or the success page); otherwise "indirect". Not reached: "failed" if they ended
--    the task, else "incomplete". Without a success page, success = they pressed "I'm done".
--  * Time: from the first page they saw to reaching the success page, or (no success page) to ending the task.
--    Participants' browser clocks are used, so a slow consent screen doesn't count. Median over those who succeeded.
-- INTERNAL: no access check. Callers (hm_test_results, hm_tests, later the share-link functions) check first.
CREATE OR REPLACE FUNCTION public._hm_test_results(_test uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _goal text; _expected text[]; _routes text[];
BEGIN
  SELECT goal_path, COALESCE(expected_paths, '{}') INTO _goal, _expected FROM public.hm_tests WHERE id = _test;
  _routes := CASE WHEN _goal IS NULL THEN '{}' ELSE array_prepend(_goal, _expected) END;
  RETURN (
    WITH people AS (
      SELECT label, outcome, consented_at, finished_at, ended_at FROM public.hm_participants WHERE test_id = _test
    ),
    views AS (
      SELECT participant, public.hm_path_of(url) AS path, at, id,
             lag(public.hm_path_of(url)) OVER (PARTITION BY participant ORDER BY at, id) AS prev
      FROM public.hm_pageviews WHERE test_id = _test
    ),
    trail AS (   -- a reload isn't a new page: consecutive repeats collapse
      SELECT participant, path, at, id, lead(at) OVER (PARTITION BY participant ORDER BY at, id) AS next_at
      FROM views WHERE prev IS DISTINCT FROM path
    ),
    per AS (
      SELECT p.*,
        (SELECT min(t.at) FROM trail t WHERE t.participant = p.label) AS first_at,
        (SELECT count(*) FROM trail t WHERE t.participant = p.label)  AS npages,
        (SELECT min(t.at) FROM trail t WHERE t.participant = p.label AND _goal IS NOT NULL AND public.hm_path_matches(_goal, t.path)) AS goal_at,
        EXISTS (SELECT 1 FROM trail t WHERE t.participant = p.label
                  AND NOT EXISTS (SELECT 1 FROM unnest(_routes) pat WHERE public.hm_path_matches(pat, t.path))) AS off_route
      FROM people p
    ),
    scored AS (
      SELECT *, CASE
          WHEN _goal IS NULL THEN NULL
          WHEN goal_at IS NOT NULL THEN CASE WHEN cardinality(_expected) > 0 AND off_route THEN 'indirect' ELSE 'direct' END
          WHEN outcome IS NOT NULL THEN 'failed'
          ELSE 'incomplete' END AS result,
        COALESCE(goal_at, CASE WHEN outcome IS NOT NULL THEN ended_at END) AS end_at
      FROM per
    ),
    timed AS (
      SELECT *, NULLIF(GREATEST(CASE
          WHEN first_at IS NOT NULL AND end_at IS NOT NULL THEN round(extract(epoch FROM end_at - first_at) * 1000)
          WHEN npages = 0 AND outcome IS NOT NULL AND finished_at IS NOT NULL THEN round(extract(epoch FROM finished_at - consented_at) * 1000)
        END, -1), -1) AS time_ms   -- negative (clock skew) -> unknown
      FROM scored
    ),
    ptimes AS (  -- time on each page: until the next page, or (last page) until they ended the task
      SELECT t.path, t.participant,
             round(extract(epoch FROM COALESCE(t.next_at, CASE WHEN p.outcome IS NOT NULL THEN p.ended_at END) - t.at) * 1000) AS ms
      FROM trail t JOIN people p ON p.label = t.participant
    ),
    pages AS (
      SELECT path, count(DISTINCT participant) AS visitors,
             round((percentile_cont(0.5) WITHIN GROUP (ORDER BY ms) FILTER (WHERE ms IS NOT NULL AND ms >= 0))::numeric) AS median_ms
      FROM ptimes GROUP BY path
    ),
    summary AS (
      SELECT
        count(*) FILTER (WHERE CASE WHEN _goal IS NOT NULL THEN result <> 'incomplete' ELSE outcome IS NOT NULL END) AS attempted,
        count(*) FILTER (WHERE CASE WHEN _goal IS NOT NULL THEN result IN ('direct','indirect') ELSE outcome = 'done' END) AS succeeded,
        count(*) FILTER (WHERE result = 'direct')   AS direct,
        count(*) FILTER (WHERE result = 'indirect') AS indirect,
        count(*) FILTER (WHERE result = 'failed')   AS failed,
        round((percentile_cont(0.5) WITHIN GROUP (ORDER BY time_ms)
                 FILTER (WHERE time_ms IS NOT NULL AND CASE WHEN _goal IS NOT NULL THEN result IN ('direct','indirect') ELSE outcome = 'done' END))::numeric) AS median_ms
      FROM timed
    )
    SELECT jsonb_build_object(
      'goal', _goal,
      'expected', to_jsonb(_expected),
      'participants', COALESCE((SELECT jsonb_agg(jsonb_build_object('label', label, 'outcome', outcome, 'result', result, 'timeMs', time_ms, 'pages', npages)
                                                  ORDER BY consented_at, label) FROM timed), '[]'),
      'summary', (SELECT jsonb_build_object('attempted', attempted, 'succeeded', succeeded, 'direct', direct, 'indirect', indirect, 'failed', failed, 'medianMs', median_ms) FROM summary),
      'pages', COALESCE((SELECT jsonb_agg(jsonb_build_object('path', path, 'visitors', visitors, 'medianMs', median_ms) ORDER BY visitors DESC, path) FROM pages), '[]')
    )
  );
END $$;
REVOKE ALL ON FUNCTION public._hm_test_results(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public._hm_test_results(uuid) TO service_role;

-- ---------- dashboard reads (access-checked) ----------
CREATE OR REPLACE FUNCTION public.hm_test_results(_test uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.hm_can_view_test(_test) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN public._hm_test_results(_test);
END $$;

-- The tests of a project, each with its headline numbers.
CREATE OR REPLACE FUNCTION public.hm_tests(_key text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.hm_can_view(_key) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', t.id, 'name', t.name, 'url', t.prototype_url, 'task', t.task, 'createdAt', t.created_at, 'goal', t.goal_path,
      'participants', (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id),
      'done',   (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id AND p.outcome = 'done'),
      'gaveUp', (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id AND p.outcome = 'gave_up'),
      'succeeded', (r.v -> 'summary' ->> 'succeeded')::int,
      'attempted', (r.v -> 'summary' ->> 'attempted')::int,
      'medianMs',  (r.v -> 'summary' ->> 'medianMs')::bigint) ORDER BY t.created_at DESC)
    FROM public.hm_tests t, LATERAL (SELECT public._hm_test_results(t.id) AS v) r
    WHERE t.project_key = _key), '[]');
END $$;

CREATE OR REPLACE FUNCTION public.hm_test_participants(_test uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.hm_can_view_test(_test) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN COALESCE((SELECT jsonb_agg(jsonb_build_object('label', label, 'outcome', outcome, 'consentedAt', consented_at, 'finishedAt', finished_at)
                                    ORDER BY consented_at, label) FROM public.hm_participants WHERE test_id = _test), '[]');
END $$;

-- Delete one participant's recordings (for example when they ask to be removed). Managers only.
CREATE OR REPLACE FUNCTION public.hm_delete_participant(_test uuid, _label text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.hm_is_manager() AND public.hm_can_view_test(_test)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  DELETE FROM public.hm_events    WHERE test_id = _test AND participant = _label;
  DELETE FROM public.hm_pageviews WHERE test_id = _test AND participant = _label;
  DELETE FROM public.hm_participants WHERE test_id = _test AND label = _label;
  RETURN FOUND;
END $$;

-- ---------- edge function (service role only): the participant's side ----------
-- Consent given: allocate a label ("P1", "P2", ... or the one in the link, made unique) and register the participant.
CREATE OR REPLACE FUNCTION public.hm_join_test(_test uuid, _label text DEFAULT NULL) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _n integer; _base text; _lab text; _i integer := 2;
BEGIN
  SELECT count(*) INTO _n FROM public.hm_participants WHERE test_id = _test;
  IF _n >= 1000 THEN RAISE EXCEPTION 'test full' USING ERRCODE = '54000'; END IF;
  _base := left(btrim(regexp_replace(COALESCE(_label, ''), '[^[:alnum:]_ .-]', '', 'g')), 34);
  IF _base = '' THEN _base := 'P' || (_n + 1); END IF;
  _lab := _base;
  LOOP
    BEGIN
      INSERT INTO public.hm_participants (test_id, label) VALUES (_test, _lab);
      RETURN _lab;
    EXCEPTION WHEN unique_violation THEN
      _lab := _base || '-' || _i; _i := _i + 1;
    END;
  END LOOP;
END $$;

-- The participant ended the task (first answer wins). _at is their browser's clock in ms; trusted only within a day of ours.
CREATE OR REPLACE FUNCTION public.hm_complete_test(_test uuid, _pid text, _outcome text, _at bigint DEFAULT NULL) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _now_ms bigint := floor(extract(epoch FROM clock_timestamp()) * 1000);
BEGIN
  IF _outcome NOT IN ('done', 'gave_up') THEN RETURN false; END IF;
  UPDATE public.hm_participants
     SET outcome = _outcome, finished_at = now(),
         ended_at = CASE WHEN _at IS NOT NULL AND abs(_at - _now_ms) < 86400000 THEN to_timestamp(_at / 1000.0) ELSE now() END
   WHERE test_id = _test AND label = _pid AND outcome IS NULL;
  RETURN FOUND;
END $$;

REVOKE ALL ON FUNCTION public.hm_join_test(uuid, text), public.hm_complete_test(uuid, text, text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hm_join_test(uuid, text), public.hm_complete_test(uuid, text, text, bigint) TO service_role;
REVOKE ALL ON FUNCTION public.hm_test_results(uuid), public.hm_tests(text), public.hm_test_participants(uuid), public.hm_delete_participant(uuid, text), public.hm_can_view_test(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hm_test_results(uuid), public.hm_tests(text), public.hm_test_participants(uuid), public.hm_delete_participant(uuid, text), public.hm_can_view_test(uuid) TO authenticated, service_role;

-- ---------- heatmap reads: optionally limited to one test, or one participant of it ----------
-- New signatures (extra defaulted parameters), so the old ones are dropped first. Callers that pass only the
-- original arguments keep working.
DROP FUNCTION IF EXISTS public.hm_pages(text);
CREATE OR REPLACE FUNCTION public.hm_pages(_key text, _test uuid DEFAULT NULL, _participant text DEFAULT NULL)
RETURNS TABLE (url text, device text, sessions bigint, clicks bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.hm_can_view(_key) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT e.url, e.device, COUNT(DISTINCT e.session_id), COUNT(*) FILTER (WHERE e.type = 'click')
    FROM public.hm_events e
    WHERE e.project_key = _key
      AND (_test IS NULL OR e.test_id = _test)
      AND (_participant IS NULL OR e.participant = _participant)
    GROUP BY e.url, e.device ORDER BY 3 DESC, 1;
END $$;

DROP FUNCTION IF EXISTS public.hm_heatmap(text, text, text, text);
CREATE OR REPLACE FUNCTION public.hm_heatmap(_key text, _url text, _device text, _type text DEFAULT 'click',
                                             _test uuid DEFAULT NULL, _participant text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _t text := CASE WHEN _type = 'move' THEN 'move' ELSE 'click' END;
BEGIN
  IF NOT public.hm_can_view(_key) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF _device NOT IN ('desktop', 'tablet', 'mobile') THEN RAISE EXCEPTION 'bad device' USING ERRCODE = '22023'; END IF;
  RETURN (
    WITH ev AS (
      SELECT * FROM public.hm_events
      WHERE project_key = _key AND url = _url AND device = _device
        AND (_test IS NULL OR test_id = _test)
        AND (_participant IS NULL OR participant = _participant)
    ),
    pts AS (
      SELECT round(x::numeric / NULLIF(dw, 0), 4) AS x, (y / 10) * 10 AS y, COUNT(*) AS n
      FROM ev WHERE type = _t GROUP BY 1, 2 ORDER BY n DESC LIMIT 20000  -- bound the payload
    ),
    rg AS (
      SELECT round(x::numeric / NULLIF(dw, 0), 3) AS x, (y / 20) * 20 AS y, COUNT(*) AS n
      FROM ev WHERE type = 'click' AND rage GROUP BY 1, 2
    )
    SELECT jsonb_build_object(
      'points',   COALESCE((SELECT jsonb_agg(jsonb_build_object('x', x, 'y', y, 'n', n)) FROM pts), '[]'),
      'dims',     (SELECT jsonb_build_object('dh', round(avg(dh))::int, 'vw', round(avg(vw))::int, 'dw', round(avg(dw))::int, 'vh', round(avg(vh))::int) FROM ev),
      'visitors', (SELECT COUNT(DISTINCT session_id) FROM ev),
      'clicks',   (SELECT COUNT(*) FROM ev WHERE type = 'click'),
      'misclicks', (SELECT jsonb_build_object('total', COUNT(*), 'dead', COUNT(*) FILTER (WHERE NOT interactive))
                    FROM ev WHERE type = 'click' AND interactive IS NOT NULL),
      'rage', jsonb_build_object(
        'points',   COALESCE((SELECT jsonb_agg(jsonb_build_object('x', x, 'y', y, 'n', n)) FROM rg), '[]'),
        'bursts',   COALESCE((SELECT SUM(n) FROM rg), 0),
        'visitors', (SELECT COUNT(DISTINCT session_id) FROM ev WHERE type = 'click' AND rage))
    )
  );
END $$;

REVOKE ALL ON FUNCTION public.hm_pages(text, uuid, text), public.hm_heatmap(text, text, text, text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hm_pages(text, uuid, text), public.hm_heatmap(text, text, text, text, uuid, text) TO authenticated, service_role;
