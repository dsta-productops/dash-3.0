-- Heatmaps, step 4: which components did test participants interact with?
-- The tracker now says what a click landed on: the nearest interactive element (so a click on an icon inside a button
-- counts for the button), its kind, its name (the owner's data-hm-label, else its aria-label; never visible text or
-- values) and its CSS selector (never for form fields). NULL on older events and on clicks outside anything interactive.

ALTER TABLE public.hm_events
  ADD COLUMN IF NOT EXISTS component      text,   -- name: data-hm-label or aria-label, masked
  ADD COLUMN IF NOT EXISTS component_kind text,   -- "button", "link", "input:checkbox", a role, ...
  ADD COLUMN IF NOT EXISTS component_sel  text;   -- selector of the component itself

-- Components clicked in one test (optionally by one participant), per page, most used first.
-- A component is identified by its name if it has one, else its selector, else its kind.
CREATE OR REPLACE FUNCTION public.hm_test_components(_test uuid, _participant text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.hm_can_view_test(_test) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  RETURN (
    WITH ev AS (
      SELECT public.hm_path_of(url) AS path, participant, component, component_kind, component_sel,
             COALESCE(component, component_sel, component_kind) AS k
      FROM public.hm_events
      WHERE test_id = _test AND type = 'click' AND component_kind IS NOT NULL
        AND (_participant IS NULL OR participant = _participant)
    ),
    agg AS (
      SELECT path, k, max(component) AS name, max(component_kind) AS kind, max(component_sel) AS selector,
             count(*) AS clicks, count(DISTINCT participant) AS participants
      FROM ev GROUP BY path, k
      ORDER BY count(DISTINCT participant) DESC, count(*) DESC, path, k LIMIT 200
    )
    SELECT jsonb_build_object(
      'participants', (SELECT count(DISTINCT participant) FROM ev),
      'components', COALESCE((SELECT jsonb_agg(jsonb_build_object('page', path, 'name', name, 'kind', kind, 'selector', selector,
                                                                  'clicks', clicks, 'participants', participants)) FROM agg), '[]')
    )
  );
END $$;

REVOKE ALL ON FUNCTION public.hm_test_components(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hm_test_components(uuid, text) TO authenticated, service_role;
