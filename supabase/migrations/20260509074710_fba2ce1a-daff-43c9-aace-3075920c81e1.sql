-- Drop overly permissive public policies
DROP POLICY IF EXISTS "Allow public delete access to project team members" ON public.project_team_members;
DROP POLICY IF EXISTS "Allow public insert access to project team members" ON public.project_team_members;
DROP POLICY IF EXISTS "Allow public read access to project team members" ON public.project_team_members;
DROP POLICY IF EXISTS "Allow public update access to project team members" ON public.project_team_members;

-- Drop the narrow auth policies (they restricted to self via team_member_id = auth.uid(),
-- which is incorrect since team_member_id references nominal_roll.id, not auth user id)
DROP POLICY IF EXISTS "Allow authenticated users to delete their project team members" ON public.project_team_members;
DROP POLICY IF EXISTS "Allow authenticated users to insert project team members" ON public.project_team_members;
DROP POLICY IF EXISTS "Allow authenticated users to select their project team members" ON public.project_team_members;
DROP POLICY IF EXISTS "Allow authenticated users to update their project team members" ON public.project_team_members;

-- Ensure RLS is enabled
ALTER TABLE public.project_team_members ENABLE ROW LEVEL SECURITY;

-- Authenticated users can read team member assignments (needed across the app)
CREATE POLICY "Authenticated users can view project team members"
ON public.project_team_members
FOR SELECT
TO authenticated
USING (true);

-- Only superadmins and UXSC can add team member assignments
CREATE POLICY "Admins and UXSC can insert project team members"
ON public.project_team_members
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'superadmin'::app_role)
  OR has_role(auth.uid(), 'uxsc'::app_role)
);

-- Only superadmins and UXSC can update team member assignments
CREATE POLICY "Admins and UXSC can update project team members"
ON public.project_team_members
FOR UPDATE
TO authenticated
USING (
  has_role(auth.uid(), 'superadmin'::app_role)
  OR has_role(auth.uid(), 'uxsc'::app_role)
)
WITH CHECK (
  has_role(auth.uid(), 'superadmin'::app_role)
  OR has_role(auth.uid(), 'uxsc'::app_role)
);

-- Only superadmins and UXSC can delete team member assignments
CREATE POLICY "Admins and UXSC can delete project team members"
ON public.project_team_members
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'superadmin'::app_role)
  OR has_role(auth.uid(), 'uxsc'::app_role)
);