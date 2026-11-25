-- Add DHMC enum values
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'dhmc';
ALTER TYPE public.user_type ADD VALUE IF NOT EXISTS 'dhmc';