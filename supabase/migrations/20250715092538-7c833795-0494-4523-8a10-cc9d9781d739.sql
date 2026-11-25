-- Create table for storing custom question templates
CREATE TABLE public.custom_question_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  text TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('likert10', 'star6', 'radio6', 'custom5', 'custom6', 'custom7', 'custom10')),
  low_label TEXT,
  high_label TEXT,
  metrics TEXT NOT NULL, -- The display name for the metric
  scale INTEGER CHECK (scale IN (5, 6, 7, 10)),
  metric_type TEXT NOT NULL CHECK (metric_type IN ('usability', 'desirability', 'others')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.custom_question_templates ENABLE ROW LEVEL SECURITY;

-- Create policies for public access (like other survey-related tables)
CREATE POLICY "Allow public read access to custom question templates"
ON public.custom_question_templates
FOR SELECT
USING (true);

CREATE POLICY "Allow public insert access to custom question templates"
ON public.custom_question_templates
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Allow public update access to custom question templates"
ON public.custom_question_templates
FOR UPDATE
USING (true);

CREATE POLICY "Allow public delete access to custom question templates"
ON public.custom_question_templates
FOR DELETE
USING (true);

-- Create trigger for updating timestamps
CREATE TRIGGER update_custom_question_templates_updated_at
BEFORE UPDATE ON public.custom_question_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_timestamp();