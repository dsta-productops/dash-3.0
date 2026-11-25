-- Enable UPDATE access for projects table
CREATE POLICY "Enable update access for all users" ON public.projects
FOR UPDATE 
USING (true)
WITH CHECK (true);

-- Enable DELETE access for projects table (for future use)
CREATE POLICY "Enable delete access for all users" ON public.projects
FOR DELETE 
USING (true);