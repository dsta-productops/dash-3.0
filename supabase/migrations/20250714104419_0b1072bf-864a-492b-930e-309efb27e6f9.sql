-- Add additional_questions column to surveys table to store optional questions
ALTER TABLE public.surveys 
ADD COLUMN additional_questions jsonb DEFAULT '[]'::jsonb;

-- Add comment to explain the structure
COMMENT ON COLUMN public.surveys.additional_questions IS 'Array of additional question objects with id, type, and options';