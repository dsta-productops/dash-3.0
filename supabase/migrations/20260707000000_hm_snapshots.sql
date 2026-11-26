-- Heatmaps, step 2: page snapshots. A sanitized copy of what a page looked like, one per (project, page, device),
-- so the heatmap has something to draw on when the live site blocks embedding, has changed, or is gone.
--
-- Snapshots contain the page's visible text, so they are opt-in per project (hm_projects.snapshots, default false).
-- Anonymous visitors never touch this table: only the hm-snapshot edge function (service role) writes, and the
-- dashboard reads through hm_snapshot(), which checks access first. Stored HTML is only ever shown in a sandboxed,
-- script-less iframe.

CREATE TABLE IF NOT EXISTS public.hm_snapshots (
  project_key text NOT NULL REFERENCES public.hm_projects(key) ON DELETE CASCADE,
  url         text NOT NULL,                                   -- origin + redacted path
  device      text NOT NULL CHECK (device IN ('desktop','tablet','mobile')),
  html        text NOT NULL CHECK (char_length(html) BETWEEN 1 AND 2097152),   -- 2 MB
  vw          integer NOT NULL CHECK (vw > 0),                 -- window the copy was taken at
  vh          integer CHECK (vh IS NULL OR vh > 0),
  taken_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (project_key, url, device)
);

ALTER TABLE public.hm_snapshots ENABLE ROW LEVEL SECURITY;      -- no policies: service role and the functions below only
REVOKE ALL ON public.hm_snapshots FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.hm_snapshots TO service_role;

-- Turning snapshots off deletes what was saved, whoever flips the switch.
CREATE OR REPLACE FUNCTION public.hm_drop_snapshots()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM public.hm_snapshots WHERE project_key = OLD.key;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.hm_drop_snapshots() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS hm_projects_snapshots_off ON public.hm_projects;
CREATE TRIGGER hm_projects_snapshots_off
  AFTER UPDATE OF snapshots ON public.hm_projects
  FOR EACH ROW WHEN (OLD.snapshots AND NOT NEW.snapshots)
  EXECUTE FUNCTION public.hm_drop_snapshots();

-- Dashboard read: the saved copy for a page + device, or NULL.
CREATE OR REPLACE FUNCTION public.hm_snapshot(_key text, _url text, _device text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.hm_can_view(_key) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN (SELECT jsonb_build_object('html', s.html, 'vw', s.vw, 'vh', s.vh, 'takenAt', s.taken_at)
          FROM public.hm_snapshots s WHERE s.project_key = _key AND s.url = _url AND s.device = _device);
END $$;
REVOKE ALL ON FUNCTION public.hm_snapshot(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hm_snapshot(text, text, text) TO authenticated, service_role;

-- hm-snapshot edge function: does this page need a (new) copy? Yes if snapshots are on and there is none
-- yet, or the current one is older than _max_age.
CREATE OR REPLACE FUNCTION public.hm_snapshot_wanted(_key text, _url text, _device text, _max_age interval DEFAULT interval '7 days')
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT p.snapshots FROM public.hm_projects p WHERE p.key = _key), false)
     AND NOT EXISTS (SELECT 1 FROM public.hm_snapshots s
                     WHERE s.project_key = _key AND s.url = _url AND s.device = _device AND s.taken_at > now() - _max_age);
$$;

-- hm-snapshot edge function: store a copy. Refused (false) if snapshots are off, or the slot was refreshed within
-- _min_age, so someone holding a project code can't keep overwriting a good copy.
CREATE OR REPLACE FUNCTION public.hm_save_snapshot(_key text, _url text, _device text, _html text, _vw integer, _vh integer,
                                                   _min_age interval DEFAULT interval '1 hour')
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _saved integer;
BEGIN
  IF NOT COALESCE((SELECT p.snapshots FROM public.hm_projects p WHERE p.key = _key), false) THEN RETURN false; END IF;
  INSERT INTO public.hm_snapshots AS s (project_key, url, device, html, vw, vh, taken_at)
  VALUES (_key, _url, _device, _html, _vw, _vh, now())
  ON CONFLICT (project_key, url, device) DO UPDATE
    SET html = EXCLUDED.html, vw = EXCLUDED.vw, vh = EXCLUDED.vh, taken_at = EXCLUDED.taken_at
    WHERE s.taken_at < now() - _min_age;
  GET DIAGNOSTICS _saved = ROW_COUNT;
  RETURN _saved > 0;
END $$;

REVOKE ALL ON FUNCTION public.hm_snapshot_wanted(text, text, text, interval), public.hm_save_snapshot(text, text, text, text, integer, integer, interval) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.hm_snapshot_wanted(text, text, text, interval), public.hm_save_snapshot(text, text, text, text, integer, integer, interval) TO service_role;

-- hm_heatmap: also report the average window height, which the preview needs to turn vh units into pixels.
-- Replaces the function from 20260706000000.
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
REVOKE ALL ON FUNCTION public.hm_heatmap(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hm_heatmap(text, text, text, text) TO authenticated, service_role;
