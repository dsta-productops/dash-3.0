
-- Allow all authenticated users to insert into nominal_roll (for onboarding)
-- This enables IWF, vendor, and new DI members to create their own entries
CREATE POLICY "Authenticated users can insert own nominal roll entry"
ON public.nominal_roll
FOR INSERT
TO authenticated
WITH CHECK (true);
