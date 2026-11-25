
-- Drop existing policies and recreate them properly
DROP POLICY IF EXISTS "Allow all authenticated users to select vendor_ux_team" ON public.vendor_ux_team;
DROP POLICY IF EXISTS "Allow all authenticated users to insert vendor_ux_team" ON public.vendor_ux_team;
DROP POLICY IF EXISTS "Allow all authenticated users to update vendor_ux_team" ON public.vendor_ux_team;
DROP POLICY IF EXISTS "Allow all authenticated users to delete vendor_ux_team" ON public.vendor_ux_team;

-- Create proper policies for authenticated users
CREATE POLICY "Enable read access for authenticated users" 
ON public.vendor_ux_team 
FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Enable insert access for authenticated users" 
ON public.vendor_ux_team 
FOR INSERT 
TO authenticated 
WITH CHECK (true);

CREATE POLICY "Enable update access for authenticated users" 
ON public.vendor_ux_team 
FOR UPDATE 
TO authenticated 
USING (true) 
WITH CHECK (true);

CREATE POLICY "Enable delete access for authenticated users" 
ON public.vendor_ux_team 
FOR DELETE 
TO authenticated 
USING (true);
