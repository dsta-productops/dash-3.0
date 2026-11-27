-- Heatmaps, step 5: a test can be passed by clicking a component (a button, link...) instead of, or as well as,
-- reaching a page. The component is identified by its name: the data-hm-label / aria-label the tracker reports.
-- Success = reached the success page OR clicked the success component, whichever comes first.

ALTER TABLE public.hm_tests
  ADD COLUMN IF NOT EXISTS goal_component text CHECK (goal_component IS NULL OR char_length(goal_component) BETWEEN 1 AND 60);

-- When the participant's browser says the click happened (plausibility-checked by hm-collect). The server time `ts` is
-- up to ~5 s later (events are sent in batches) and comes from a different clock than the page-visit times.
ALTER TABLE public.hm_events ADD COLUMN IF NOT EXISTS clicked_at timestamptz;

CREATE OR REPLACE FUNCTION public._hm_test_results(_test uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _goal text; _gc text; _has boolean; _expected text[]; _routes text[];
BEGIN
  SELECT goal_path, goal_component, COALESCE(expected_paths, '{}') INTO _goal, _gc, _expected FROM public.hm_tests WHERE id = _test;
  _has := _goal IS NOT NULL OR _gc IS NOT NULL;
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
        -- success = reached the success page, or clicked the success component, whichever came first
        LEAST(
          (SELECT min(t.at) FROM trail t WHERE t.participant = p.label AND _goal IS NOT NULL AND public.hm_path_matches(_goal, t.path)),
          (SELECT min(COALESCE(e.clicked_at, e.ts)) FROM public.hm_events e
            WHERE e.test_id = _test AND e.participant = p.label AND e.type = 'click' AND _gc IS NOT NULL AND e.component = _gc)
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
      'goal', _goal, 'goalComponent', _gc,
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
      'id', t.id, 'name', t.name, 'url', t.prototype_url, 'task', t.task, 'createdAt', t.created_at, 'goal', t.goal_path, 'goalComponent', t.goal_component,
      'participants', (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id),
      'done',   (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id AND p.outcome = 'done'),
      'gaveUp', (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id AND p.outcome = 'gave_up'),
      'succeeded', (r.v -> 'summary' ->> 'succeeded')::int,
      'attempted', (r.v -> 'summary' ->> 'attempted')::int,
      'medianMs',  (r.v -> 'summary' ->> 'medianMs')::bigint) ORDER BY t.created_at DESC)
    FROM public.hm_tests t, LATERAL (SELECT public._hm_test_results(t.id) AS v) r
    WHERE t.project_key = _key), '[]');
END $$;

