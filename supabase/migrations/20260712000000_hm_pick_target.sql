-- Heatmaps, step 7: pick the success target on the prototype itself.
-- The tester opens the prototype from the dashboard (a short-lived pick link), presses "Pick a target" in the tracker's
-- banner and clicks the button. A component with a name (data-hm-label / aria-label) is matched by that name; an
-- unnamed one is matched by its selector on that page. Nobody has to edit the prototype's HTML.

ALTER TABLE public.hm_tests
  ADD COLUMN IF NOT EXISTS goal_selector      text CHECK (goal_selector IS NULL OR char_length(goal_selector) <= 300),
  ADD COLUMN IF NOT EXISTS goal_selector_page text CHECK (goal_selector_page IS NULL OR (goal_selector_page ~ '^/' AND char_length(goal_selector_page) <= 200)),
  ADD COLUMN IF NOT EXISTS goal_label         text CHECK (goal_label IS NULL OR char_length(goal_label) <= 60);   -- what the picker showed, for display only

-- Pick links: a random token, tied to one test, valid for 15 minutes. Whoever holds it (the tracker on the prototype,
-- which has no sign-in) may set that test's success target once.
CREATE TABLE IF NOT EXISTS public.hm_pick_tokens (
  token      text PRIMARY KEY DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  test_id    uuid NOT NULL REFERENCES public.hm_tests(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '15 minutes'
);
ALTER TABLE public.hm_pick_tokens ENABLE ROW LEVEL SECURITY;   -- no policies: functions + service role only
REVOKE ALL ON public.hm_pick_tokens FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.hm_pick_tokens TO service_role;

-- Managers: get a pick link token for a test.
CREATE OR REPLACE FUNCTION public.hm_start_pick(_test uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _t text;
BEGIN
  IF NOT (public.hm_is_manager() AND public.hm_can_view_test(_test)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  DELETE FROM public.hm_pick_tokens WHERE expires_at < now();
  INSERT INTO public.hm_pick_tokens (test_id) VALUES (_test) RETURNING token INTO _t;
  RETURN _t;
END $$;

-- Service role (hm-test): the tracker reports the picked element. Replaces the test's success component; one use only.
CREATE OR REPLACE FUNCTION public.hm_finish_pick(_test uuid, _token text, _name text, _selector text, _page text, _label text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _n text := NULLIF(btrim(left(COALESCE(_name, ''), 60)), '');
        _s text := NULLIF(btrim(left(COALESCE(_selector, ''), 300)), '');
BEGIN
  DELETE FROM public.hm_pick_tokens WHERE token = _token AND test_id = _test AND expires_at > now();
  IF NOT FOUND THEN RETURN false; END IF;
  IF _n IS NULL AND (_s IS NULL OR COALESCE(_page, '') !~ '^/') THEN RETURN false; END IF;   -- nothing usable was picked
  UPDATE public.hm_tests SET
    goal_component     = _n,
    goal_selector      = CASE WHEN _n IS NULL THEN _s END,        -- a name is sturdier than a position, so it wins
    goal_selector_page = CASE WHEN _n IS NULL THEN left(_page, 200) END,
    goal_label         = NULLIF(btrim(left(COALESCE(_label, _n, ''), 60)), '')
  WHERE id = _test;
  RETURN FOUND;
END $$;

REVOKE ALL ON FUNCTION public.hm_start_pick(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hm_start_pick(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.hm_finish_pick(uuid, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hm_finish_pick(uuid, text, text, text, text, text) TO service_role;

-- Editing a test's success target can now also clear a picked element. (New signature: the old one is dropped.)
DROP FUNCTION IF EXISTS public.hm_set_test_goal(uuid, text, text, text[]);
CREATE OR REPLACE FUNCTION public.hm_set_test_goal(_test uuid, _goal_path text, _goal_component text, _expected text[], _clear_pick boolean DEFAULT false) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.hm_is_manager() AND public.hm_can_view_test(_test)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  UPDATE public.hm_tests
     SET goal_path = NULLIF(btrim(_goal_path), ''),
         goal_component = NULLIF(btrim(_goal_component), ''),
         expected_paths = COALESCE(_expected, '{}'),
         goal_selector      = CASE WHEN _clear_pick THEN NULL ELSE goal_selector END,
         goal_selector_page = CASE WHEN _clear_pick THEN NULL ELSE goal_selector_page END,
         goal_label = CASE WHEN _clear_pick AND NULLIF(btrim(_goal_component), '') IS NULL THEN NULL
                           WHEN NULLIF(btrim(_goal_component), '') IS NOT NULL THEN NULLIF(btrim(_goal_component), '')
                           ELSE goal_label END
   WHERE id = _test;
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.hm_set_test_goal(uuid, text, text, text[], boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hm_set_test_goal(uuid, text, text, text[], boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public._hm_test_results(_test uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _goal text; _gc text; _gs text; _gsp text; _gl text; _has boolean; _expected text[]; _routes text[];
BEGIN
  SELECT goal_path, goal_component, goal_selector, goal_selector_page, goal_label, COALESCE(expected_paths, '{}')
    INTO _goal, _gc, _gs, _gsp, _gl, _expected FROM public.hm_tests WHERE id = _test;
  _has := _goal IS NOT NULL OR _gc IS NOT NULL OR _gs IS NOT NULL;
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
        -- success = reached the success page, or clicked the success component (by name, or the picked element), whichever came first
        LEAST(
          (SELECT min(t.at) FROM trail t WHERE t.participant = p.label AND _goal IS NOT NULL AND public.hm_path_matches(_goal, t.path)),
          (SELECT min(COALESCE(e.clicked_at, e.ts)) FROM public.hm_events e
            WHERE e.test_id = _test AND e.participant = p.label AND e.type = 'click'
              AND ((_gc IS NOT NULL AND e.component = _gc)
                OR (_gs IS NOT NULL AND e.component_sel = _gs AND public.hm_path_of(e.url) = _gsp)))
        ) AS goal_at,
        EXISTS (SELECT 1 FROM trail t WHERE t.participant = p.label
                  AND NOT EXISTS (SELECT 1 FROM unnest(_routes) pat WHERE public.hm_path_matches(pat, t.path))) AS off_route
      FROM people p
    ),
    scored AS (
      SELECT *, CASE
          WHEN NOT _has THEN NULL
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
        count(*) FILTER (WHERE CASE WHEN _has THEN result <> 'incomplete' ELSE outcome IS NOT NULL END) AS attempted,
        count(*) FILTER (WHERE CASE WHEN _has THEN result IN ('direct','indirect') ELSE outcome = 'done' END) AS succeeded,
        count(*) FILTER (WHERE result = 'direct')   AS direct,
        count(*) FILTER (WHERE result = 'indirect') AS indirect,
        count(*) FILTER (WHERE result = 'failed')   AS failed,
        round((percentile_cont(0.5) WITHIN GROUP (ORDER BY time_ms)
                 FILTER (WHERE time_ms IS NOT NULL AND CASE WHEN _has THEN result IN ('direct','indirect') ELSE outcome = 'done' END))::numeric) AS median_ms
      FROM timed
    )
    SELECT jsonb_build_object(
      'goal', _goal, 'goalComponent', COALESCE(_gc, _gl),
      'expected', to_jsonb(_expected),
      'participants', COALESCE((SELECT jsonb_agg(jsonb_build_object('label', label, 'outcome', outcome, 'result', result, 'timeMs', time_ms, 'pages', npages)
                                                  ORDER BY consented_at, label) FROM timed), '[]'),
      'summary', (SELECT jsonb_build_object('attempted', attempted, 'succeeded', succeeded, 'direct', direct, 'indirect', indirect, 'failed', failed, 'medianMs', median_ms) FROM summary),
      'pages', COALESCE((SELECT jsonb_agg(jsonb_build_object('path', path, 'visitors', visitors, 'medianMs', median_ms) ORDER BY visitors DESC, path) FROM pages), '[]')
    )
  );
END $$;
REVOKE ALL ON FUNCTION public._hm_test_results(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.hm_tests(_key text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.hm_can_view(_key) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', t.id, 'name', t.name, 'url', t.prototype_url, 'task', t.task, 'createdAt', t.created_at, 'goal', t.goal_path, 'goalComponent', t.goal_component, 'expected', t.expected_paths,
      'goalPick', CASE WHEN t.goal_selector IS NOT NULL THEN jsonb_build_object('label', t.goal_label, 'page', t.goal_selector_page) END,
      'participants', (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id),
      'done',   (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id AND p.outcome = 'done'),
      'gaveUp', (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id AND p.outcome = 'gave_up'),
      'succeeded', (r.v -> 'summary' ->> 'succeeded')::int,
      'attempted', (r.v -> 'summary' ->> 'attempted')::int,
      'medianMs',  (r.v -> 'summary' ->> 'medianMs')::bigint) ORDER BY t.created_at DESC)
    FROM public.hm_tests t, LATERAL (SELECT public._hm_test_results(t.id) AS v) r
    WHERE t.project_key = _key), '[]');
END $$;

