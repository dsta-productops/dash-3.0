-- Add is_archived column to nominal_roll table
ALTER TABLE public.nominal_roll 
ADD COLUMN is_archived boolean NOT NULL DEFAULT false;

-- Create index for better query performance
CREATE INDEX idx_nominal_roll_archived ON public.nominal_roll(is_archived);