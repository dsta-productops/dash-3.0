-- Add needs field to existing system test responses
-- Convert q1 value to 6-point scale: (q1/5)*6, rounded to nearest whole number
UPDATE survey_responses 
SET responses = jsonb_set(
  responses, 
  '{needs}', 
  CASE 
    WHEN (responses->>'q1')::numeric IS NOT NULL THEN 
      to_jsonb(ROUND((((responses->>'q1')::numeric / 5.0) * 6.0)::numeric, 0)::text)
    ELSE 
      '"1"'::jsonb
  END
)
WHERE survey_id IN (
  SELECT id FROM surveys WHERE testing_type = 'system'
)
AND responses->>'needs' IS NULL;