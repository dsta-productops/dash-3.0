-- Add new columns to survey_responses table
ALTER TABLE public.survey_responses 
ADD COLUMN sus_score NUMERIC,
ADD COLUMN projected_sus NUMERIC,
ADD COLUMN csat_index NUMERIC;

-- Create function to calculate SUS score
CREATE OR REPLACE FUNCTION calculate_response_sus(response_data JSONB, testing_type TEXT)
RETURNS NUMERIC AS $$
BEGIN
  IF testing_type = 'system' THEN
    -- Standard SUS calculation for system testing
    RETURN (((response_data->>'q1')::numeric + (response_data->>'q3')::numeric + 
             (response_data->>'q5')::numeric + (response_data->>'q7')::numeric + 
             (response_data->>'q9')::numeric - 5) + 
            (25 - ((response_data->>'q2')::numeric + (response_data->>'q4')::numeric + 
             (response_data->>'q6')::numeric + (response_data->>'q8')::numeric + 
             (response_data->>'q10')::numeric))) * 2.5;
  ELSIF testing_type = 'prototype' THEN
    -- Projected SUS calculation for prototype testing
    RETURN ((((response_data->>'easeOfUse')::numeric + (response_data->>'needs')::numeric) / 2 - 1) * 20);
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Create function to calculate CSAT Index
CREATE OR REPLACE FUNCTION calculate_response_csat(response_data JSONB, testing_type TEXT)
RETURNS NUMERIC AS $$
DECLARE
  high_ratings INTEGER := 0;
  total_ratings INTEGER := 0;
BEGIN
  IF testing_type = 'system' THEN
    -- System CSAT: SUS (converted to 6-point) + Look & Feel + Performance
    IF (response_data->>'q1') IS NOT NULL THEN
      -- Convert SUS to 6-point scale and check if >= 5
      IF (1 + (calculate_response_sus(response_data, testing_type) * 5 / 100)) >= 5 THEN
        high_ratings := high_ratings + 1;
      END IF;
      total_ratings := total_ratings + 1;
    END IF;
    
    IF (response_data->>'lookAndFeel') IS NOT NULL THEN
      IF (response_data->>'lookAndFeel')::numeric >= 5 THEN
        high_ratings := high_ratings + 1;
      END IF;
      total_ratings := total_ratings + 1;
    END IF;
    
    IF (response_data->>'performance') IS NOT NULL THEN
      IF (response_data->>'performance')::numeric >= 5 THEN
        high_ratings := high_ratings + 1;
      END IF;
      total_ratings := total_ratings + 1;
    END IF;
    
  ELSIF testing_type = 'prototype' THEN
    -- Prototype CSAT: User Needs + Ease of Use + Look & Feel
    IF (response_data->>'needs') IS NOT NULL THEN
      IF (response_data->>'needs')::numeric >= 5 THEN
        high_ratings := high_ratings + 1;
      END IF;
      total_ratings := total_ratings + 1;
    END IF;
    
    IF (response_data->>'easeOfUse') IS NOT NULL THEN
      IF (response_data->>'easeOfUse')::numeric >= 5 THEN
        high_ratings := high_ratings + 1;
      END IF;
      total_ratings := total_ratings + 1;
    END IF;
    
    IF (response_data->>'lookAndFeel') IS NOT NULL THEN
      IF (response_data->>'lookAndFeel')::numeric >= 5 THEN
        high_ratings := high_ratings + 1;
      END IF;
      total_ratings := total_ratings + 1;
    END IF;
  END IF;
  
  IF total_ratings = 0 THEN
    RETURN NULL;
  END IF;
  
  -- Return as percentage if all ratings are >= 5, otherwise 0
  IF high_ratings = total_ratings THEN
    RETURN 100.0;
  ELSE
    RETURN 0.0;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Populate the new columns with calculated values
UPDATE public.survey_responses 
SET 
  sus_score = ROUND(calculate_response_sus(responses, s.testing_type)::numeric, 1),
  projected_sus = CASE 
    WHEN s.testing_type = 'prototype' THEN ROUND(calculate_response_sus(responses, s.testing_type)::numeric, 1)
    ELSE NULL 
  END,
  csat_index = ROUND(calculate_response_csat(responses, s.testing_type)::numeric, 1)
FROM public.surveys s
WHERE survey_responses.survey_id = s.id
AND responses IS NOT NULL;

-- Clean up helper functions
DROP FUNCTION calculate_response_sus(JSONB, TEXT);
DROP FUNCTION calculate_response_csat(JSONB, TEXT);