
ALTER TABLE public.profiles 
  ALTER COLUMN onboarding_project TYPE text[] 
  USING CASE 
    WHEN onboarding_project IS NOT NULL THEN ARRAY[onboarding_project]
    ELSE NULL
  END;
