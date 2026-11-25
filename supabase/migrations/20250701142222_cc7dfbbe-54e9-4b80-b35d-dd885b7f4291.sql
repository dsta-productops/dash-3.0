-- Enable UPDATE access for chapters table
CREATE POLICY "Enable update access for all users" ON public.chapters
FOR UPDATE 
USING (true)
WITH CHECK (true);

-- Enable DELETE access for chapters table (for future use)
CREATE POLICY "Enable delete access for all users" ON public.chapters
FOR DELETE 
USING (true);