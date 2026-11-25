
-- Add csat column to survey_metrics to store the average CSAT score per survey
ALTER TABLE public.survey_metrics ADD COLUMN IF NOT EXISTS csat numeric NULL;

-- Update the calculate_survey_metrics function to include CSAT calculation
CREATE OR REPLACE FUNCTION public.calculate_survey_metrics(survey_id_param uuid)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
DECLARE
  test_type TEXT;
  response_count_var INTEGER;
  chapter_name_var TEXT;
  project_name_var TEXT;
  calculated_sus NUMERIC;
  calculated_csat_index NUMERIC;
  calculated_csat NUMERIC;
BEGIN
  -- Get survey testing type, chapter_name, and project_name
  SELECT testing_type, chapter_name, project_name 
  INTO test_type, chapter_name_var, project_name_var 
  FROM public.surveys 
  WHERE id = survey_id_param;
  
  IF test_type IS NULL THEN
    RAISE EXCEPTION 'Survey not found or has no testing type';
  END IF;
  
  -- Count responses
  SELECT COUNT(*) INTO response_count_var FROM public.survey_responses WHERE survey_id = survey_id_param;
  
  IF response_count_var = 0 THEN
    INSERT INTO public.survey_metrics (
      survey_id, testing_type, response_count, chapter_name, project_name,
      "SUS", "Projected SUS", "CSAT Index", csat
    )
    VALUES (
      survey_id_param, test_type, 0, chapter_name_var, project_name_var,
      NULL, NULL, NULL, NULL
    )
    ON CONFLICT (survey_id) DO UPDATE SET
      response_count = 0,
      chapter_name = EXCLUDED.chapter_name,
      project_name = EXCLUDED.project_name,
      "SUS" = NULL,
      "Projected SUS" = NULL,
      "CSAT Index" = NULL,
      csat = NULL,
      updated_at = now();
    RETURN;
  END IF;
  
  -- Calculate CSAT (average of "csat" field from responses, scale of 6)
  SELECT AVG((responses->>'csat')::numeric)
  INTO calculated_csat
  FROM public.survey_responses 
  WHERE survey_id = survey_id_param
    AND responses->>'csat' IS NOT NULL;
  
  -- For system testing
  IF test_type = 'system' THEN
    -- Calculate SUS score
    SELECT AVG((((responses->>'q1')::numeric + (responses->>'q3')::numeric + (responses->>'q5')::numeric + 
        (responses->>'q7')::numeric + (responses->>'q9')::numeric - 5) + 
       (25 - ((responses->>'q2')::numeric + (responses->>'q4')::numeric + (responses->>'q6')::numeric + 
        (responses->>'q8')::numeric + (responses->>'q10')::numeric))) * 2.5)
    INTO calculated_sus
    FROM public.survey_responses 
    WHERE survey_id = survey_id_param;
    
    -- Calculate CSAT Index for system testing
    SELECT (
      SUM(
        CASE WHEN (
          (1 + ((((responses->>'q1')::numeric + (responses->>'q3')::numeric + 
            (responses->>'q5')::numeric + (responses->>'q7')::numeric + 
            (responses->>'q9')::numeric - 5) + 
            (25 - ((responses->>'q2')::numeric + (responses->>'q4')::numeric + 
            (responses->>'q6')::numeric + (responses->>'q8')::numeric + 
            (responses->>'q10')::numeric))) * 2.5 * 5 / 100)) +
          (responses->>'lookAndFeel')::numeric + 
          (responses->>'performance')::numeric
        ) / 3 >= 5 THEN 1 ELSE 0 END
      )::NUMERIC / COUNT(*)
    ) * 100 INTO calculated_csat_index
    FROM public.survey_responses 
    WHERE survey_id = survey_id_param;

    WITH response_metrics AS (
      SELECT
        survey_id,
        AVG((((responses->>'q1')::numeric + (responses->>'q3')::numeric + (responses->>'q5')::numeric + 
            (responses->>'q7')::numeric + (responses->>'q9')::numeric - 5) + 
           (25 - ((responses->>'q2')::numeric + (responses->>'q4')::numeric + (responses->>'q6')::numeric + 
            (responses->>'q8')::numeric + (responses->>'q10')::numeric))) * 2.5) AS sus_score,
        (
          SUM(
            CASE WHEN (
              (1 + ((((responses->>'q1')::numeric + (responses->>'q3')::numeric + 
                (responses->>'q5')::numeric + (responses->>'q7')::numeric + 
                (responses->>'q9')::numeric - 5) + 
                (25 - ((responses->>'q2')::numeric + (responses->>'q4')::numeric + 
                (responses->>'q6')::numeric + (responses->>'q8')::numeric + 
                (responses->>'q10')::numeric))) * 2.5 * 5 / 100)) +
              (responses->>'lookAndFeel')::numeric + 
              (responses->>'performance')::numeric
            ) / 3 >= 5 THEN 1 ELSE 0 END
          )::NUMERIC / COUNT(*)
        ) * 100 AS csat_index,
        AVG((responses->>'lookAndFeel')::numeric) AS look_and_feel,
        AVG((responses->>'performance')::numeric) AS performance
      FROM public.survey_responses
      WHERE survey_id = survey_id_param
      GROUP BY survey_id
    )
    INSERT INTO public.survey_metrics (
      survey_id, sus_score, csat_index, csat_score,
      look_and_feel, performance, testing_type, response_count,
      chapter_name, project_name,
      "SUS", "Projected SUS", "CSAT Index", csat
    )
    SELECT 
      rm.survey_id, rm.sus_score, rm.csat_index, rm.look_and_feel,
      rm.look_and_feel, rm.performance, test_type, response_count_var,
      chapter_name_var, project_name_var,
      ROUND(calculated_sus, 1), ROUND(calculated_sus, 1), ROUND(calculated_csat_index, 1),
      ROUND(calculated_csat, 1)
    FROM response_metrics rm
    ON CONFLICT (survey_id) DO UPDATE SET
      sus_score = EXCLUDED.sus_score,
      csat_index = EXCLUDED.csat_index,
      csat_score = EXCLUDED.csat_score,
      look_and_feel = EXCLUDED.look_and_feel,
      performance = EXCLUDED.performance,
      response_count = EXCLUDED.response_count,
      chapter_name = EXCLUDED.chapter_name,
      project_name = EXCLUDED.project_name,
      "SUS" = EXCLUDED."SUS",
      "Projected SUS" = EXCLUDED."Projected SUS", 
      "CSAT Index" = EXCLUDED."CSAT Index",
      csat = EXCLUDED.csat,
      updated_at = now();
  
  -- For prototype testing
  ELSE
    -- Calculate SUS score for prototype
    SELECT AVG((((responses->>'easeOfUse')::numeric + (responses->>'needs')::numeric) / 2 - 1) * 20)
    INTO calculated_sus
    FROM public.survey_responses 
    WHERE survey_id = survey_id_param;
    
    -- Calculate CSAT Index for prototype
    SELECT (
      SUM(
        CASE WHEN (
          ((responses->>'needs')::numeric + (responses->>'easeOfUse')::numeric + (responses->>'lookAndFeel')::numeric) / 3
        ) >= 5 THEN 1 ELSE 0 END
      )::NUMERIC / COUNT(*)
    ) * 100 INTO calculated_csat_index
    FROM public.survey_responses 
    WHERE survey_id = survey_id_param;

    WITH response_metrics AS (
      SELECT
        survey_id,
        AVG((((responses->>'easeOfUse')::numeric + (responses->>'needs')::numeric) / 2 - 1) * 20) AS sus_score,
        (
          SUM(
            CASE WHEN (
              ((responses->>'needs')::numeric + (responses->>'easeOfUse')::numeric + (responses->>'lookAndFeel')::numeric) / 3
            ) >= 5 THEN 1 ELSE 0 END
          )::NUMERIC / COUNT(*)
        ) * 100 AS csat_index,
        AVG((responses->>'lookAndFeel')::numeric) AS look_and_feel,
        AVG((responses->>'easeOfUse')::numeric) AS ease_of_use,
        AVG((responses->>'needs')::numeric) AS user_needs
      FROM public.survey_responses
      WHERE survey_id = survey_id_param
      GROUP BY survey_id
    )
    INSERT INTO public.survey_metrics (
      survey_id, sus_score, csat_index, csat_score,
      look_and_feel, ease_of_use, user_needs, testing_type, response_count,
      chapter_name, project_name,
      "SUS", "Projected SUS", "CSAT Index", csat
    )
    SELECT 
      rm.survey_id, rm.sus_score, rm.csat_index, rm.look_and_feel,
      rm.look_and_feel, rm.ease_of_use, rm.user_needs, test_type, response_count_var,
      chapter_name_var, project_name_var,
      ROUND(calculated_sus, 1), ROUND(calculated_sus, 1), ROUND(calculated_csat_index, 1),
      ROUND(calculated_csat, 1)
    FROM response_metrics rm
    ON CONFLICT (survey_id) DO UPDATE SET
      sus_score = EXCLUDED.sus_score,
      csat_index = EXCLUDED.csat_index,
      csat_score = EXCLUDED.csat_score,
      look_and_feel = EXCLUDED.look_and_feel,
      ease_of_use = EXCLUDED.ease_of_use,
      user_needs = EXCLUDED.user_needs,
      response_count = EXCLUDED.response_count,
      chapter_name = EXCLUDED.chapter_name,
      project_name = EXCLUDED.project_name,
      "SUS" = EXCLUDED."SUS",
      "Projected SUS" = EXCLUDED."Projected SUS",
      "CSAT Index" = EXCLUDED."CSAT Index",
      csat = EXCLUDED.csat,
      updated_at = now();
  END IF;
END;
$function$;
