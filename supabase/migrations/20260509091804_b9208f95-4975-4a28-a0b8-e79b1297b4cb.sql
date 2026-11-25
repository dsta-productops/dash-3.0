DROP POLICY IF EXISTS "Allow all operations for service role" ON public.pulse_check_flags;

CREATE POLICY "Authenticated users can read pulse check flags"
ON public.pulse_check_flags
FOR SELECT
TO authenticated
USING (true);