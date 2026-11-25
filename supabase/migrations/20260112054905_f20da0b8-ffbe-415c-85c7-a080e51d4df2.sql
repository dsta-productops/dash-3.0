-- Add email_address column to nominal_roll table
ALTER TABLE public.nominal_roll 
ADD COLUMN email_address TEXT;