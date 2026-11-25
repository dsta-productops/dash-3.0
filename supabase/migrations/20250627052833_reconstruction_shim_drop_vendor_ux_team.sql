-- RECONSTRUCTION SHIM: 20250625010303 and 20250627052834 both CREATE vendor_ux_team with no drop in between,
-- so the table was dropped by hand in prod. Replicate that here so the history replays.
DROP TABLE IF EXISTS public.vendor_ux_team CASCADE;
