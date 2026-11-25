-- Add SUS, Projected SUS, and CSAT Index columns to survey_metrics table
ALTER TABLE public.survey_metrics 
ADD COLUMN "SUS" numeric,
ADD COLUMN "Projected SUS" numeric,
ADD COLUMN "CSAT Index" numeric;

-- Create function to calculate SUS for survey metrics
CREATE OR REPLACE FUNCTION calculate_metrics_sus(survey_id_param uuid)
RETURNS numeric
LANGUAGE plpgsql
AS $$
DECLARE
  test_type TEXT;
  calculated_sus numeric;
BEGIN
  -- Get testing type
  SELECT testing_type INTO test_type FROM public.surveys WHERE id = survey_id_param;
  
  IF test_type = 'system' THEN
    -- For system testing: standard SUS calculation
    SELECT AVG(
      (((responses->>'q1')::numeric + (responses->>'q3')::numeric + (responses->>'q5')::numeric + 
        (responses->>'q7')::numeric + (responses->>'q9')::numeric - 5) + 
       (25 - ((responses->>'q2')::numeric + (responses->>'q4')::numeric + (responses->>'q6')::numeric + 
        (responses->>'q8')::numeric + (responses->>'q10')::numeric))) * 2.5
    ) INTO calculated_sus
    FROM public.survey_responses 
    WHERE survey_id = survey_id_param;
  ELSE
    -- For prototype testing: calculation from ease of use and needs
    SELECT AVG(
      (((responses->>'easeOfUse')::numeric + (responses->>'needs')::numeric) / 2 - 1) * 20
    ) INTO calculated_sus
    FROM public.survey_responses 
    WHERE survey_id = survey_id_param;
  END IF;
  
  RETURN COALESCE(calculated_sus, 0);
END;
$$;

-- Create function to calculate CSAT Index for survey metrics
CREATE OR REPLACE FUNCTION calculate_metrics_csat_index(survey_id_param uuid)
RETURNS numeric
LANGUAGE plpgsql
AS $$
DECLARE
  test_type TEXT;
  calculated_csat numeric;
BEGIN
  -- Get testing type
  SELECT testing_type INTO test_type FROM public.surveys WHERE id = survey_id_param;
  
  IF test_type = 'system' THEN
    -- For system testing: new CSAT calculation
    SELECT CAST(
      SUM(
        -- SUS converted to 6-point scale check if ≥ 5
        CASE WHEN (1 + ((((responses->>'q1')::numeric + (responses->>'q3')::numeric + 
          (responses->>'q5')::numeric + (responses->>'q7')::numeric + 
          (responses->>'q9')::numeric - 5) + 
          (25 - ((responses->>'q2')::numeric + (responses->>'q4')::numeric + 
          (responses->>'q6')::numeric + (responses->>'q8')::numeric + 
          (responses->>'q10')::numeric))) * 2.5 * 5 / 100)) >= 5 THEN 1 ELSE 0 END +
        -- Look and Feel
        CASE WHEN (responses->>'lookAndFeel')::numeric >= 5 THEN 1 ELSE 0 END +
        -- Performance
        CASE WHEN (responses->>'performance')::numeric >= 5 THEN 1 ELSE 0 END
      ) AS NUMERIC
    ) / (COUNT(*) * 3) * 100 INTO calculated_csat
    FROM public.survey_responses 
    WHERE survey_id = survey_id_param;
  ELSE
    -- For prototype testing: average of 3 components
    SELECT (
      SUM(
        CASE WHEN (
          ((responses->>'needs')::numeric + (responses->>'easeOfUse')::numeric + (responses->>'lookAndFeel')::numeric) / 3
        ) >= 5 THEN 1 ELSE 0 END
      )::NUMERIC / COUNT(*)
    ) * 100 INTO calculated_csat
    FROM public.survey_responses 
    WHERE survey_id = survey_id_param;
  END IF;
  
  RETURN COALESCE(calculated_csat, 0);
END;
$$;

-- Populate the new columns with calculated values
UPDATE public.survey_metrics 
SET 
  "SUS" = ROUND(calculate_metrics_sus(survey_id)::numeric, 1),
  "Projected SUS" = ROUND(calculate_metrics_sus(survey_id)::numeric, 1),
  "CSAT Index" = ROUND(calculate_metrics_csat_index(survey_id)::numeric, 1);

-- Clean up helper functions
DROP FUNCTION calculate_metrics_sus(uuid);
DROP FUNCTION calculate_metrics_csat_index(uuid);