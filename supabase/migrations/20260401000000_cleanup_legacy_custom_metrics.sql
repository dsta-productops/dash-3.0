-- Reconstruction cleanup: the bare custom_metrics table existed in the original schema but is absent in prod today.
DROP TABLE IF EXISTS public.custom_metrics;
