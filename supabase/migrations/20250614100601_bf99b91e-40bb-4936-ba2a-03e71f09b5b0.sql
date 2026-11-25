-- Add owner_id column to objectives table
ALTER TABLE public.objectives 
ADD COLUMN owner_id uuid REFERENCES public.nominal_roll(id);

-- Add owner_id column to key_results table  
ALTER TABLE public.key_results
ADD COLUMN owner_id uuid REFERENCES public.nominal_roll(id);