CREATE POLICY "Anyone can read surveys"
ON public.surveys FOR SELECT TO anon
USING (true);