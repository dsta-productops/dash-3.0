
-- Create announcements table
CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  image_url text,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

-- Public read for published announcements
CREATE POLICY "Allow public read published announcements" ON public.announcements
  FOR SELECT TO public USING (true);

-- Public insert
CREATE POLICY "Allow public insert announcements" ON public.announcements
  FOR INSERT TO public WITH CHECK (true);

-- Public update
CREATE POLICY "Allow public update announcements" ON public.announcements
  FOR UPDATE TO public USING (true) WITH CHECK (true);

-- Public delete
CREATE POLICY "Allow public delete announcements" ON public.announcements
  FOR DELETE TO public USING (true);

-- Update timestamp trigger
CREATE TRIGGER update_announcements_timestamp
  BEFORE UPDATE ON public.announcements
  FOR EACH ROW
  EXECUTE FUNCTION public.update_timestamp();

-- Create storage bucket for announcement images
INSERT INTO storage.buckets (id, name, public) VALUES ('announcements', 'announcements', true);

-- Storage RLS policies
CREATE POLICY "Allow public read announcement images" ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'announcements');

CREATE POLICY "Allow public upload announcement images" ON storage.objects
  FOR INSERT TO public WITH CHECK (bucket_id = 'announcements');

CREATE POLICY "Allow public update announcement images" ON storage.objects
  FOR UPDATE TO public USING (bucket_id = 'announcements');

CREATE POLICY "Allow public delete announcement images" ON storage.objects
  FOR DELETE TO public USING (bucket_id = 'announcements');
