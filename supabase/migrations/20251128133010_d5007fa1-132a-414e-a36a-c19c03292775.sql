-- Add support_modality column to projects table
ALTER TABLE public.projects 
ADD COLUMN support_modality text DEFAULT 'Medium (Design Management)';

-- Add comment to describe the column
COMMENT ON COLUMN public.projects.support_modality IS 'Support modality categories: Strategic, High, Medium, Low, Very Low';

-- Create index for better query performance
CREATE INDEX idx_projects_support_modality ON public.projects(support_modality);