-- Update survey_responses to replace custom_XXX keys with metric names from additional_questions.metricName
UPDATE public.survey_responses 
SET responses = (
  SELECT jsonb_object_agg(
    CASE 
      WHEN key LIKE 'custom_%' THEN 
        COALESCE(
          (SELECT question->>'metricName' 
           FROM surveys, jsonb_array_elements(additional_questions) AS question
           WHERE surveys.id = survey_responses.survey_id 
           AND question->>'id' = REPLACE(key, 'custom_', '')),
          key -- Keep original key if no match found
        )
      ELSE key 
    END,
    value
  )
  FROM jsonb_each(responses)
)
WHERE responses::text LIKE '%custom_%';