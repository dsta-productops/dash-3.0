
-- 1. Create allowed_email_domains table
CREATE TABLE public.allowed_email_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  domain text NOT NULL UNIQUE,
  description text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.allowed_email_domains ENABLE ROW LEVEL SECURITY;

-- Public can read domains (for client-side validation)
CREATE POLICY "Anyone can read allowed domains"
  ON public.allowed_email_domains FOR SELECT
  USING (true);

-- Only superadmins can manage domains
CREATE POLICY "Superadmins can insert domains"
  ON public.allowed_email_domains FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

CREATE POLICY "Superadmins can update domains"
  ON public.allowed_email_domains FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'superadmin'));

CREATE POLICY "Superadmins can delete domains"
  ON public.allowed_email_domains FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'superadmin'));

-- Seed initial domains
INSERT INTO public.allowed_email_domains (domain, description) VALUES
  ('dsta.gov.sg', 'DSTA'),
  ('stengg.com', 'ST Engineering');

-- 2. Create email_verifications table
CREATE TABLE public.email_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  verification_email text NOT NULL,
  otp_code text NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.email_verifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own verifications"
  ON public.email_verifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own verifications"
  ON public.email_verifications FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own verifications"
  ON public.email_verifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- 3. Add email_verified column to profiles
ALTER TABLE public.profiles ADD COLUMN email_verified boolean NOT NULL DEFAULT false;
