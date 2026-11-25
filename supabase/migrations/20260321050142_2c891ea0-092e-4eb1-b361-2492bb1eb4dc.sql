
CREATE TABLE public.custom_metrics_others (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL,
  category text NOT NULL,
  value text NOT NULL,
  testing_type text DEFAULT 'all',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.custom_metrics_others ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read access to custom_metrics_others"
  ON public.custom_metrics_others FOR SELECT
  TO public USING (true);

CREATE POLICY "Allow public insert access to custom_metrics_others"
  ON public.custom_metrics_others FOR INSERT
  TO public WITH CHECK (true);

CREATE POLICY "Allow public update access to custom_metrics_others"
  ON public.custom_metrics_others FOR UPDATE
  TO public USING (true) WITH CHECK (true);

CREATE POLICY "Allow public delete access to custom_metrics_others"
  ON public.custom_metrics_others FOR DELETE
  TO public USING (true);
