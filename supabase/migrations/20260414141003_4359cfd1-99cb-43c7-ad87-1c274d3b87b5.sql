
-- Make calculate_survey_metrics SECURITY DEFINER so it can write to survey_metrics
-- when called from triggers after anonymous/authenticated users insert survey responses
ALTER FUNCTION public.calculate_survey_metrics(uuid) SECURITY DEFINER SET search_path = public;

-- Also make the trigger wrapper SECURITY DEFINER for safety
ALTER FUNCTION public.recalculate_survey_metrics() SECURITY DEFINER SET search_path = public;
ALTER FUNCTION public.update_survey_metrics_on_response_change() SECURITY DEFINER SET search_path = public;
