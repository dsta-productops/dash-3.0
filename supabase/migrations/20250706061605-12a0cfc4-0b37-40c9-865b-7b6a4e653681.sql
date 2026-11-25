-- Add status and confidence columns to objectives table
ALTER TABLE public.objectives 
ADD COLUMN status okr_status DEFAULT 'on track'::okr_status,
ADD COLUMN confidence confidence_level DEFAULT 'medium'::confidence_level;