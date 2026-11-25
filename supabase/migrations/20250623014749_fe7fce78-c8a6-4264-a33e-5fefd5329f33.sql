
-- Enable RLS on project_team_members table if not already enabled
ALTER TABLE public.project_team_members ENABLE ROW LEVEL SECURITY;

-- Create policy to allow anyone to view all project team members
CREATE POLICY "Allow public read access to project team members"
ON public.project_team_members
FOR SELECT
USING (true);

-- Create policy to allow anyone to insert project team members
CREATE POLICY "Allow public insert access to project team members"
ON public.project_team_members
FOR INSERT
WITH CHECK (true);

-- Create policy to allow anyone to update project team members
CREATE POLICY "Allow public update access to project team members"
ON public.project_team_members
FOR UPDATE
USING (true);

-- Create policy to allow anyone to delete project team members
CREATE POLICY "Allow public delete access to project team members"
ON public.project_team_members
FOR DELETE
USING (true);
