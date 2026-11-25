-- Create additional_survey_questions table
CREATE TABLE public.additional_survey_questions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  question_text TEXT NOT NULL,
  question_type TEXT NOT NULL DEFAULT 'rating',
  scale INTEGER DEFAULT 6,
  high_label TEXT,
  low_label TEXT,
  metric_type TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.additional_survey_questions ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for public access (matching the pattern of other tables)
CREATE POLICY "Allow public read access to additional survey questions" 
ON public.additional_survey_questions 
FOR SELECT 
USING (true);

CREATE POLICY "Allow public insert access to additional survey questions" 
ON public.additional_survey_questions 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Allow public update access to additional survey questions" 
ON public.additional_survey_questions 
FOR UPDATE 
USING (true)
WITH CHECK (true);

CREATE POLICY "Allow public delete access to additional survey questions" 
ON public.additional_survey_questions 
FOR DELETE 
USING (true);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_additional_survey_questions_updated_at
BEFORE UPDATE ON public.additional_survey_questions
FOR EACH ROW
EXECUTE FUNCTION public.update_timestamp();

-- Add comment to explain the relationship
COMMENT ON TABLE public.additional_survey_questions IS 'Stores additional survey questions that can be referenced in surveys.additional_questions column';
COMMENT ON COLUMN public.additional_survey_questions.question_text IS 'The actual question text to display';
COMMENT ON COLUMN public.additional_survey_questions.question_type IS 'Type of question: rating, text, multiple_choice, etc.';
COMMENT ON COLUMN public.additional_survey_questions.scale IS 'Scale for rating questions (e.g., 1-6)';
COMMENT ON COLUMN public.additional_survey_questions.high_label IS 'Label for highest rating value';
COMMENT ON COLUMN public.additional_survey_questions.low_label IS 'Label for lowest rating value';
COMMENT ON COLUMN public.additional_survey_questions.metric_type IS 'What metric category this question measures';