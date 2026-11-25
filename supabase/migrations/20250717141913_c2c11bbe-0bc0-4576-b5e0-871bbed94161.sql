-- Update the calculate_survey_metrics function to also populate the new SUS, Projected SUS, and CSAT Index columns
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
      "SUS", "Projected SUS", "CSAT Index"
    )
    VALUES (
      survey_id_param, test_type, 0, chapter_name_var, project_name_var,
      NULL, NULL, NULL
    )
    ON CONFLICT (survey_id) DO UPDATE SET
      response_count = 0,
      chapter_name = EXCLUDED.chapter_name,
      project_name = EXCLUDED.project_name,
      "SUS" = NULL,
      "Projected SUS" = NULL,
      "CSAT Index" = NULL,
      updated_at = now();
    RETURN;
  END IF;
  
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
    
    -- Calculate CSAT Index (percentage of users with average >= 5)
    SELECT (
      SUM(
        CASE WHEN (
          -- SUS on 6-point scale
          (1 + ((((responses->>'q1')::numeric + (responses->>'q3')::numeric + 
            (responses->>'q5')::numeric + (responses->>'q7')::numeric + 
            (responses->>'q9')::numeric - 5) + 
            (25 - ((responses->>'q2')::numeric + (responses->>'q4')::numeric + 
            (responses->>'q6')::numeric + (responses->>'q8')::numeric + 
            (responses->>'q10')::numeric))) * 2.5 * 5 / 100)) +
          -- Look and Feel + Performance + Needs
          (responses->>'lookAndFeel')::numeric + 
          (responses->>'performance')::numeric + 
          (responses->>'needs')::numeric
        ) / 4 >= 5 THEN 1 ELSE 0 END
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
            
        -- CSAT index calculation (original)
        CAST(
          SUM(
            -- Q1: Convert SUS to 6-point scale and check if ≥ 5
            CASE WHEN (1 + ((((responses->>'q1')::numeric + (responses->>'q3')::numeric + 
              (responses->>'q5')::numeric + (responses->>'q7')::numeric + 
              (responses->>'q9')::numeric - 5) + 
              (25 - ((responses->>'q2')::numeric + (responses->>'q4')::numeric + 
              (responses->>'q6')::numeric + (responses->>'q8')::numeric + 
              (responses->>'q10')::numeric))) * 2.5 * 5 / 100)) >= 5 THEN 1 ELSE 0 END +
            -- Q2: Look and Feel
            CASE WHEN (responses->>'lookAndFeel')::numeric >= 5 THEN 1 ELSE 0 END +
            -- Q3: Performance
            CASE WHEN (responses->>'performance')::numeric >= 5 THEN 1 ELSE 0 END
          ) AS NUMERIC
        ) / (COUNT(*) * 3) * 100 AS csat_index,
        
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
      "SUS", "Projected SUS", "CSAT Index"
    )
    SELECT 
      rm.survey_id, rm.sus_score, rm.csat_index, rm.look_and_feel,
      rm.look_and_feel, rm.performance, test_type, response_count_var,
      chapter_name_var, project_name_var,
      ROUND(calculated_sus, 1), ROUND(calculated_sus, 1), ROUND(calculated_csat_index, 1)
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
      updated_at = now();
  
  -- For prototype testing
  ELSE
    -- Calculate SUS score for prototype
    SELECT AVG((((responses->>'easeOfUse')::numeric + (responses->>'needs')::numeric) / 2 - 1) * 20)
    INTO calculated_sus
    FROM public.survey_responses 
    WHERE survey_id = survey_id_param;
    
    -- Calculate CSAT Index for prototype (percentage of users with average >= 5)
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
        
        -- CSAT for prototype: % of ratings ≥ 5 across all components
        (SUM(
          CASE WHEN (responses->>'lookAndFeel')::numeric >= 5 THEN 1 ELSE 0 END +
          CASE WHEN (responses->>'easeOfUse')::numeric >= 5 THEN 1 ELSE 0 END +
          CASE WHEN (responses->>'needs')::numeric >= 5 THEN 1 ELSE 0 END
        )::NUMERIC / 
        NULLIF(COUNT(
          CASE WHEN (responses->>'lookAndFeel')::numeric IS NOT NULL THEN 1 END +
          CASE WHEN (responses->>'easeOfUse')::numeric IS NOT NULL THEN 1 END +
          CASE WHEN (responses->>'needs')::numeric IS NOT NULL THEN 1 END
        ), 0)) * 100 AS csat_index,
        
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
      "SUS", "Projected SUS", "CSAT Index"
    )
    SELECT 
      rm.survey_id, rm.sus_score, rm.csat_index, rm.look_and_feel,
      rm.look_and_feel, rm.ease_of_use, rm.user_needs, test_type, response_count_var,
      chapter_name_var, project_name_var,
      ROUND(calculated_sus, 1), ROUND(calculated_sus, 1), ROUND(calculated_csat_index, 1)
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
      updated_at = now();
  END IF;
END;
$function$;