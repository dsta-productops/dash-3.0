-- Backfill: insert vendor_di users who completed onboarding but are missing from nominal_roll
INSERT INTO public.nominal_roll (name, role, appointment, chapter, staff_type, email_address, is_archived, uxsc)
SELECT 
  p.display_name,
  p.onboarding_role,
  p.onboarding_appointment,
  (SELECT c.name FROM chapters c WHERE c.id = p.onboarding_chapter),
  'dsta_iwf',
  p.work_email,
  false,
  false
FROM profiles p
WHERE p.user_type = 'vendor_di'
  AND p.onboarding_completed = true
  AND NOT EXISTS (
    SELECT 1 FROM nominal_roll nr WHERE nr.email_address = p.work_email
  )
ON CONFLICT DO NOTHING;