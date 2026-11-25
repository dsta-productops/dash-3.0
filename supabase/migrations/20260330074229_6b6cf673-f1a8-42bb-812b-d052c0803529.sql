
-- Add user_iwf to app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'user_iwf';

-- Add iwf_di to user_type enum
ALTER TYPE public.user_type ADD VALUE IF NOT EXISTS 'iwf_di';
