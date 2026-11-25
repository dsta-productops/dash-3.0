-- Update survey_responses to replace custom_XXX keys with actual metric names
UPDATE public.survey_responses 
SET responses = (
  SELECT jsonb_object_agg(
    CASE 
      WHEN key LIKE 'custom_%' THEN 
        COALESCE(
          (SELECT text 
           FROM custom_question_templates 
           WHERE id::text = SUBSTRING(key FROM 8)), -- Extract UUID after 'custom_'
          key -- Keep original key if no match found
        )
      ELSE key 
    END,
    value
  )
  FROM jsonb_each(responses)
)
WHERE responses::text LIKE '%custom_%';