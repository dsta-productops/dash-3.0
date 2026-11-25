-- Add UX team member column to projects table
ALTER TABLE public.projects 
ADD COLUMN ux_team_member_id uuid REFERENCES public.nominal_roll(id);