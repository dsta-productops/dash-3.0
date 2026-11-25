-- Create table for sharing project visibility with staff (separate from project team members)
CREATE TABLE public.project_shared_viewers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id TEXT NOT NULL,
  nominal_roll_id UUID NOT NULL REFERENCES public.nominal_roll(id) ON DELETE CASCADE,
  shared_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (project_id, nominal_roll_id)
);

-- Indexes for fast lookup
CREATE INDEX idx_project_shared_viewers_project_id ON public.project_shared_viewers(project_id);
CREATE INDEX idx_project_shared_viewers_nominal_roll_id ON public.project_shared_viewers(nominal_roll_id);

-- Enable RLS
ALTER TABLE public.project_shared_viewers ENABLE ROW LEVEL SECURITY;

-- All authenticated users can read (so staff can see what's shared with them)
CREATE POLICY "Authenticated users can read shared viewers"
ON public.project_shared_viewers
FOR SELECT
TO authenticated
USING (true);

-- Only superadmins and UXSC can grant project visibility
CREATE POLICY "Admins and UXSC can insert shared viewers"
ON public.project_shared_viewers
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'superadmin'::app_role)
  OR public.has_role(auth.uid(), 'uxsc'::app_role)
);

-- Only superadmins and UXSC can revoke project visibility
CREATE POLICY "Admins and UXSC can delete shared viewers"
ON public.project_shared_viewers
FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'superadmin'::app_role)
  OR public.has_role(auth.uid(), 'uxsc'::app_role)
);