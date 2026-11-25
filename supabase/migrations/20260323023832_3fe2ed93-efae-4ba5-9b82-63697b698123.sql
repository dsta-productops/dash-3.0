-- Add allowed_roles column to control which roles each domain can access
ALTER TABLE public.allowed_email_domains 
ADD COLUMN allowed_roles text[] NOT NULL DEFAULT ARRAY['user']::text[];

-- Update existing domains with default roles
UPDATE public.allowed_email_domains 
SET allowed_roles = ARRAY['user', 'uxsc', 'superadmin', 'dsta_user', 'dsta_staff']::text[]
WHERE domain IN ('dsta.gov.sg', 'stengg.com');

UPDATE public.allowed_email_domains 
SET allowed_roles = ARRAY['user', 'dsta_user']::text[]
WHERE domain = 'gmail.com';