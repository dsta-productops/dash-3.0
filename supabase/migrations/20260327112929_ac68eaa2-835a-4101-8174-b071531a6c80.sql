
-- Create help_articles table
CREATE TABLE public.help_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  order_index integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.help_articles ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read published articles
CREATE POLICY "Authenticated users can read published help articles"
ON public.help_articles
FOR SELECT
TO authenticated
USING (is_published = true OR has_role(auth.uid(), 'superadmin'));

-- Superadmins can insert
CREATE POLICY "Superadmins can insert help articles"
ON public.help_articles
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'superadmin'));

-- Superadmins can update
CREATE POLICY "Superadmins can update help articles"
ON public.help_articles
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'superadmin'));

-- Superadmins can delete
CREATE POLICY "Superadmins can delete help articles"
ON public.help_articles
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'superadmin'));

-- Auto-update updated_at
CREATE TRIGGER update_help_articles_timestamp
BEFORE UPDATE ON public.help_articles
FOR EACH ROW
EXECUTE FUNCTION public.update_timestamp();
