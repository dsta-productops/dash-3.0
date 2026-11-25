ALTER TABLE public.custom_metrics_usability ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read usability metrics"
ON public.custom_metrics_usability FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert usability metrics"
ON public.custom_metrics_usability FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can update usability metrics"
ON public.custom_metrics_usability FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can delete usability metrics"
ON public.custom_metrics_usability FOR DELETE TO authenticated USING (true);