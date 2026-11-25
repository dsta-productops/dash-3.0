
-- Enable RLS on vendor_ux_team table if not already enabled
ALTER TABLE public.vendor_ux_team ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist to avoid conflicts
DROP POLICY IF EXISTS "Allow all authenticated users to select vendor_ux_team" ON public.vendor_ux_team;
DROP POLICY IF EXISTS "Allow all authenticated users to insert vendor_ux_team" ON public.vendor_ux_team;
DROP POLICY IF EXISTS "Allow all authenticated users to update vendor_ux_team" ON public.vendor_ux_team;
DROP POLICY IF EXISTS "Allow all authenticated users to delete vendor_ux_team" ON public.vendor_ux_team;

-- Create policies to allow authenticated users to manage vendor UX team data
CREATE POLICY "Allow all authenticated users to select vendor_ux_team" 
ON public.vendor_ux_team 
FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Allow all authenticated users to insert vendor_ux_team" 
ON public.vendor_ux_team 
FOR INSERT 
TO authenticated 
WITH CHECK (true);

CREATE POLICY "Allow all authenticated users to update vendor_ux_team" 
ON public.vendor_ux_team 
FOR UPDATE 
TO authenticated 
USING (true) 
WITH CHECK (true);

CREATE POLICY "Allow all authenticated users to delete vendor_ux_team" 
ON public.vendor_ux_team 
FOR DELETE 
TO authenticated 
USING (true);
