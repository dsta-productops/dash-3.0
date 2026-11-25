ALTER TABLE public.key_results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read key results"
ON public.key_results FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert key results"
ON public.key_results FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can update key results"
ON public.key_results FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can delete key results"
ON public.key_results FOR DELETE TO authenticated USING (true);