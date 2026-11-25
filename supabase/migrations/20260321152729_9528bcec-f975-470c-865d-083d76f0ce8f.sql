CREATE POLICY "Allow public read access to survey metrics"
ON public.survey_metrics
FOR SELECT
TO public
USING (true);