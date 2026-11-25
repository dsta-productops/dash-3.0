-- Update survey_responses to replace custom_XXX keys with actual question text
-- using the mapping from the surveys.additional_questions

WITH question_mappings AS (
  SELECT 
    s.id as survey_id,
    jsonb_array_elements(s.additional_questions) as question
  FROM surveys s
  WHERE s.additional_questions IS NOT NULL 
    AND jsonb_array_length(s.additional_questions) > 0
)
UPDATE survey_responses sr
SET responses = (
  SELECT jsonb_object_agg(
    CASE 
      WHEN key LIKE 'custom_%' THEN 
        COALESCE(
          (SELECT (qm.question->>'text')
           FROM question_mappings qm 
           WHERE qm.survey_id = sr.survey_id 
             AND (qm.question->>'id') = key),
          key -- Keep original key if no match found
        )
      ELSE key 
    END,
    value
  )
  FROM jsonb_each(sr.responses)
)
WHERE sr.responses::text LIKE '%custom_%'
  AND EXISTS (
    SELECT 1 FROM surveys s 
    WHERE s.id = sr.survey_id 
      AND s.additional_questions IS NOT NULL
  );