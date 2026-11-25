
CREATE OR REPLACE FUNCTION public.update_pulse_below_target_remarks(_project_id text, _remarks text)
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
  SET pulse_below_target_remarks = _remarks
  WHERE id = _project_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.update_pulse_below_target_remarks(text, text) TO authenticated;
