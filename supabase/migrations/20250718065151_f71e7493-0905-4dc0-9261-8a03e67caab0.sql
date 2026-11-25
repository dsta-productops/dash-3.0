-- Update survey_responses to replace question text keys with metric names from additional_questions.metricName
UPDATE public.survey_responses 
SET responses = (
  SELECT jsonb_object_agg(
    COALESCE(
      (SELECT question->>'metricName' 
       FROM surveys, jsonb_array_elements(additional_questions) AS question
       WHERE surveys.id = survey_responses.survey_id 
       AND question->>'text' = key),
      key -- Keep original key if no match found
    ),
    value
  )
  FROM jsonb_each(responses)
)
WHERE EXISTS (
  SELECT 1 
  FROM surveys, jsonb_array_elements(additional_questions) AS question
  WHERE surveys.id = survey_responses.survey_id 
  AND responses ? (question->>'text')
);