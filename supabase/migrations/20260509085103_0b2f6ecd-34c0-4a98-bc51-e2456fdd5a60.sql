
ALTER TABLE public.custom_metrics_desirability ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read desirability metrics"
ON public.custom_metrics_desirability FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert desirability metrics"
ON public.custom_metrics_desirability FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can update desirability metrics"
ON public.custom_metrics_desirability FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can delete desirability metrics"
ON public.custom_metrics_desirability FOR DELETE TO authenticated USING (true);
