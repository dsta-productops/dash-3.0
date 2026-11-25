UPDATE surveys 
SET additional_questions = jsonb_set(
  additional_questions,
  '{0,metricType}',
  '"desirability"'
)
WHERE id = '9ad96871-0aea-4857-94c6-4070d834e6c8';