-- Change support_modality column from text to text array
-- First, create a temporary column to store the array values
ALTER TABLE public.projects ADD COLUMN support_modality_temp text[];

-- Convert existing text values to single-element arrays
UPDATE public.projects 
SET support_modality_temp = ARRAY[support_modality]
WHERE support_modality IS NOT NULL;

-- Drop the old column
ALTER TABLE public.projects DROP COLUMN support_modality;

-- Rename the temp column to the original name
ALTER TABLE public.projects RENAME COLUMN support_modality_temp TO support_modality;

-- Set default to Medium (Design Management) as a single-element array
ALTER TABLE public.projects 
ALTER COLUMN support_modality SET DEFAULT ARRAY['Medium (Design Management)']::text[];

-- Add a check constraint to ensure max 2 modalities
ALTER TABLE public.projects 
ADD CONSTRAINT max_two_modalities CHECK (array_length(support_modality, 1) <= 2);

-- Add comment
COMMENT ON COLUMN public.projects.support_modality IS 'Support modality categories (up to 2): Strategic, High, Medium, Low, Very Low';
