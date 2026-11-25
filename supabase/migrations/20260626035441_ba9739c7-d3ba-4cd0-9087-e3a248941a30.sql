CREATE OR REPLACE FUNCTION public.update_pulse_hold_remarks(
  _project_id text,
  _hold_reason text,
  _hold_date timestamp with time zone
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  UPDATE public.projects
  SET
    pulse_hold_reason = _hold_reason,
    pulse_hold_date = _hold_date
  WHERE id = _project_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_pulse_hold_remarks(text, text, timestamp with time zone) TO authenticated;