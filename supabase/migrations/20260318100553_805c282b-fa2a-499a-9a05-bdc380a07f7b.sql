
-- Create user_type enum
CREATE TYPE public.user_type AS ENUM (
  'dsta_staff_uxsc',
  'dsta_staff_regular',
  'dsta_staff_non_di',
  'vendor_di',
  'vendor_non_di'
);

-- Add user_type and display_name related onboarding fields to profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS user_type public.user_type,
  ADD COLUMN IF NOT EXISTS onboarding_role text,
  ADD COLUMN IF NOT EXISTS onboarding_appointment text,
  ADD COLUMN IF NOT EXISTS onboarding_chapter text,
  ADD COLUMN IF NOT EXISTS onboarding_project text;
