-- Allow deletion of nominal_roll entries (needed for permanent delete)
CREATE POLICY "Allow public delete access to nominal roll"
ON public.nominal_roll
FOR DELETE
TO public
USING (true);

-- Allow deletion of profiles (service role will use this for permanent member deletion)
CREATE POLICY "Allow service role delete profiles"
ON public.profiles
FOR DELETE
TO public
USING (true);
