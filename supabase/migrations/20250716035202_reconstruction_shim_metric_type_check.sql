-- RECONSTRUCTION SHIM: 20250716035203 inserts metric_type 'ops_impact', but the constraint is only widened
-- in 20250716035302 (the next file). In prod it was already widened. Widen it first so the history replays.
ALTER TABLE public.custom_question_templates DROP CONSTRAINT IF EXISTS custom_question_templates_metric_type_check;
ALTER TABLE public.custom_question_templates ADD CONSTRAINT custom_question_templates_metric_type_check
  CHECK (metric_type = ANY (ARRAY['usability'::text, 'desirability'::text, 'ops_impact'::text, 'others'::text]));
