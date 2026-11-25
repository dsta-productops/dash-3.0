
-- Drop existing overly permissive storage policies for announcements bucket
DROP POLICY IF EXISTS "Allow public upload announcement images" ON storage.objects;
DROP POLICY IF EXISTS "Allow public update announcement images" ON storage.objects;
DROP POLICY IF EXISTS "Allow public delete announcement images" ON storage.objects;

-- Create restricted policies for announcements bucket
CREATE POLICY "Admins can upload announcement images" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'announcements' AND (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

CREATE POLICY "Admins can update announcement images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'announcements' AND (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

CREATE POLICY "Admins can delete announcement images" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'announcements' AND (has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
