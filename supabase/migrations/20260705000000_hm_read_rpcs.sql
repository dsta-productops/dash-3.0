-- Heatmaps, step 1: the dashboard's read path. Aggregation runs here, not in the browser.
--
-- These are SECURITY DEFINER on purpose: access is decided once per call by hm_can_view(), instead of
-- re-evaluating the hm_events RLS policy for every event row being aggregated. Every function checks it first.

-- Can the signed-in user see this heatmap project? Managers see all; others see projects linked to a dash project they belong to.
CREATE OR REPLACE FUNCTION public.hm_can_view(_key text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.hm_projects p
    WHERE p.key = _key
      AND (public.hm_is_manager() OR (p.project_id IS NOT NULL AND public.is_project_member(auth.uid(), p.project_id)))
  );
$$;

-- Has the project received anything yet?
CREATE OR REPLACE FUNCTION public.hm_status(_key text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.hm_can_view(_key) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN (SELECT jsonb_build_object('events', COUNT(*), 'sessions', COUNT(DISTINCT session_id), 'lastEventAt', MAX(ts))
          FROM public.hm_events WHERE project_key = _key);
END $$;

-- Pages that have data, per device, busiest first.
CREATE OR REPLACE FUNCTION public.hm_pages(_key text)
RETURNS TABLE (url text, device text, sessions bigint, clicks bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.hm_can_view(_key) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
    SELECT e.url, e.device, COUNT(DISTINCT e.session_id), COUNT(*) FILTER (WHERE e.type = 'click')
    FROM public.hm_events e WHERE e.project_key = _key
    GROUP BY e.url, e.device ORDER BY 3 DESC, 1;
END $$;

-- Heat points for one page + device. x is a fraction of document width, y is document px (10px bands).
-- Also returns the numbers shown above the map: visitors, clicks, misclicks, rage clicks.
CREATE OR REPLACE FUNCTION public.hm_heatmap(_key text, _url text, _device text, _type text DEFAULT 'click')
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _t text := CASE WHEN _type = 'move' THEN 'move' ELSE 'click' END;
BEGIN
  IF NOT public.hm_can_view(_key) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF _device NOT IN ('desktop', 'tablet', 'mobile') THEN RAISE EXCEPTION 'bad device' USING ERRCODE = '22023'; END IF;
  RETURN (
    WITH ev AS (
      SELECT * FROM public.hm_events WHERE project_key = _key AND url = _url AND device = _device
    ),
    pts AS (
      SELECT round(x::numeric / NULLIF(dw, 0), 3) AS x, (y / 10) * 10 AS y, COUNT(*) AS n
      FROM ev WHERE type = _t GROUP BY 1, 2 ORDER BY n DESC LIMIT 20000  -- bound the payload
    ),
    rg AS (
      SELECT round(x::numeric / NULLIF(dw, 0), 2) AS x, (y / 20) * 20 AS y, COUNT(*) AS n
      FROM ev WHERE type = 'click' AND rage GROUP BY 1, 2
    )
    SELECT jsonb_build_object(
      'points',   COALESCE((SELECT jsonb_agg(jsonb_build_object('x', x, 'y', y, 'n', n)) FROM pts), '[]'),
      'dims',     (SELECT jsonb_build_object('dh', round(avg(dh))::int, 'vw', round(avg(vw))::int) FROM ev),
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

-- Signed-in users only. (Anyone else is refused by hm_can_view anyway; this keeps them out of the function entirely.)
REVOKE ALL ON FUNCTION public.hm_can_view(text), public.hm_status(text), public.hm_pages(text), public.hm_heatmap(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hm_can_view(text), public.hm_status(text), public.hm_pages(text), public.hm_heatmap(text, text, text, text) TO authenticated, service_role;
