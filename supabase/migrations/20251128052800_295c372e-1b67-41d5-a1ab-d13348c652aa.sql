-- Add UPDATE and INSERT policies for nominal_roll table
CREATE POLICY "Allow public update access to nominal roll"
ON public.nominal_roll
FOR UPDATE
USING (true)
WITH CHECK (true);

CREATE POLICY "Allow public insert access to nominal roll"
ON public.nominal_roll
FOR INSERT
WITH CHECK (true);