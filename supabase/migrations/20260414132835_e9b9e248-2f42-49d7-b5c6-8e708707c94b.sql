-- Allow anonymous (non-authenticated) users to insert survey responses
CREATE POLICY "Anyone can insert survey responses"
ON public.survey_responses FOR INSERT TO anon
WITH CHECK (true);