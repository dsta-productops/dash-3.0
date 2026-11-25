-- Add column to store the hold reason for overdue projects
ALTER TABLE public.projects 
ADD COLUMN pulse_hold_reason TEXT DEFAULT NULL;

-- Add column to store the hold date (when the project was put on hold)
ALTER TABLE public.projects 
ADD COLUMN pulse_hold_date TIMESTAMP WITH TIME ZONE DEFAULT NULL;