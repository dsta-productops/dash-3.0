-- Add uxsc column to nominal_roll table
ALTER TABLE public.nominal_roll 
ADD COLUMN uxsc BOOLEAN NOT NULL DEFAULT false;