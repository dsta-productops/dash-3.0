-- First, let's update the check constraint to allow 'ops_impact'
ALTER TABLE public.custom_question_templates DROP CONSTRAINT custom_question_templates_metric_type_check;
ALTER TABLE public.custom_question_templates ADD CONSTRAINT custom_question_templates_metric_type_check 
  CHECK (metric_type = ANY (ARRAY['usability'::text, 'desirability'::text, 'ops_impact'::text, 'others'::text]));

-- Now insert the NPS, ease of navigation, and work efficiency questions into both tables
-- Insert into additional_survey_questions table
INSERT INTO public.additional_survey_questions (question_text, question_type, scale, low_label, high_label, metric_type)
VALUES 
  ('How likely are you to recommend our product/system to your colleagues?', 'likert10', 10, 'Very unlikely', 'Very likely', 'desirability'),
  ('I can navigate the service easily.', 'radio6', 6, NULL, NULL, 'usability'),
  ('This design would help me complete my work more efficiently.', 'radio6', 6, 'Strongly disagree', 'Strongly agree', 'ops_impact');

-- Insert into custom_question_templates table  
INSERT INTO public.custom_question_templates (text, type, scale, low_label, high_label, metric_type, metrics)
VALUES
  ('How likely are you to recommend our product/system to your colleagues?', 'likert10', 10, 'Very unlikely', 'Very likely', 'desirability', 'NPS'),
  ('I can navigate the service easily.', 'radio6', 6, NULL, NULL, 'usability', 'Ease of Navigation'),
  ('This design would help me complete my work more efficiently.', 'radio6', 6, 'Strongly disagree', 'Strongly agree', 'ops_impact', 'Work Efficiency');