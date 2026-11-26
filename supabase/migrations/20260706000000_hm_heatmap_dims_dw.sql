-- Heatmaps, step 1 fix: the preview must be drawn at the width the visitors' pages were laid out at.
-- hm_heatmap now also returns the average document width ('dw'), and bins x to 4 decimals instead of 3
-- (at a 2500px page, 3 decimals is ~2.5px of rounding). Replaces the function from 20260705000000.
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
      SELECT round(x::numeric / NULLIF(dw, 0), 4) AS x, (y / 10) * 10 AS y, COUNT(*) AS n
      FROM ev WHERE type = _t GROUP BY 1, 2 ORDER BY n DESC LIMIT 20000  -- bound the payload
    ),
    rg AS (
      SELECT round(x::numeric / NULLIF(dw, 0), 3) AS x, (y / 20) * 20 AS y, COUNT(*) AS n
      FROM ev WHERE type = 'click' AND rage GROUP BY 1, 2
    )
    SELECT jsonb_build_object(
      'points',   COALESCE((SELECT jsonb_agg(jsonb_build_object('x', x, 'y', y, 'n', n)) FROM pts), '[]'),
      'dims',     (SELECT jsonb_build_object('dh', round(avg(dh))::int, 'vw', round(avg(vw))::int, 'dw', round(avg(dw))::int) FROM ev),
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

-- CREATE OR REPLACE keeps existing grants; restated so this file is correct on its own.
REVOKE ALL ON FUNCTION public.hm_heatmap(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hm_heatmap(text, text, text, text) TO authenticated, service_role;
