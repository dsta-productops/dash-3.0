-- Heatmaps, step 6: set or change what counts as success on an existing test, and suggest component names.
--  * hm_set_test_goal: managers change a test's success page, success component and expected route. The test, its link,
--    its participants and recordings stay; results are computed when read, so everyone is re-scored.
--  * hm_project_components: the component names the project has recorded, for the "Success component" suggestions.
--  * hm_tests now also returns the expected route, so the edit form can be filled in.

CREATE OR REPLACE FUNCTION public.hm_set_test_goal(_test uuid, _goal_path text, _goal_component text, _expected text[]) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.hm_is_manager() AND public.hm_can_view_test(_test)) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  -- The table's check constraints still apply (path shape, 20 pages, an expected route needs a success page, name length).
  UPDATE public.hm_tests
     SET goal_path = NULLIF(btrim(_goal_path), ''), goal_component = NULLIF(btrim(_goal_component), ''), expected_paths = COALESCE(_expected, '{}')
   WHERE id = _test;
  RETURN FOUND;
END $$;

CREATE OR REPLACE FUNCTION public.hm_project_components(_key text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.hm_can_view(_key) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object('name', name, 'kind', kind, 'clicks', clicks) ORDER BY clicks DESC, name)
    FROM (SELECT component AS name, max(component_kind) AS kind, count(*) AS clicks
          FROM public.hm_events WHERE project_key = _key AND type = 'click' AND component IS NOT NULL
          GROUP BY component ORDER BY count(*) DESC, component LIMIT 100) c
  ), '[]');
END $$;

REVOKE ALL ON FUNCTION public.hm_set_test_goal(uuid, text, text, text[]), public.hm_project_components(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hm_set_test_goal(uuid, text, text, text[]), public.hm_project_components(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.hm_tests(_key text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.hm_can_view(_key) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN COALESCE((
    SELECT jsonb_agg(jsonb_build_object(
      'id', t.id, 'name', t.name, 'url', t.prototype_url, 'task', t.task, 'createdAt', t.created_at, 'goal', t.goal_path, 'goalComponent', t.goal_component, 'expected', t.expected_paths,
      'participants', (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id),
      'done',   (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id AND p.outcome = 'done'),
      'gaveUp', (SELECT count(*) FROM public.hm_participants p WHERE p.test_id = t.id AND p.outcome = 'gave_up'),
      'succeeded', (r.v -> 'summary' ->> 'succeeded')::int,
      'attempted', (r.v -> 'summary' ->> 'attempted')::int,
      'medianMs',  (r.v -> 'summary' ->> 'medianMs')::bigint) ORDER BY t.created_at DESC)
    FROM public.hm_tests t, LATERAL (SELECT public._hm_test_results(t.id) AS v) r
    WHERE t.project_key = _key), '[]');
END $$;

