
-- Add new enum values
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'user_vendor';
ALTER TYPE public.user_type ADD VALUE IF NOT EXISTS 'vendor';
