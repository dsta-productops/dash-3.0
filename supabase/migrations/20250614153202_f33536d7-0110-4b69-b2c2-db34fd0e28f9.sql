-- Clear all existing data in the remarks column of survey_responses table
UPDATE public.survey_responses 
SET remarks = NULL 
WHERE remarks IS NOT NULL;