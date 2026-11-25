
ALTER TABLE public.objectives ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read objectives"
ON public.objectives FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert objectives"
ON public.objectives FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can update objectives"
ON public.objectives FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

CREATE POLICY "Authenticated users can delete objectives"
ON public.objectives FOR DELETE TO authenticated USING (true);
