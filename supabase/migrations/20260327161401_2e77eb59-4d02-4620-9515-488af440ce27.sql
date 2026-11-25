
-- Drop existing overly permissive policies
DROP POLICY IF EXISTS "Allow public delete access to nominal roll" ON public.nominal_roll;
DROP POLICY IF EXISTS "Allow public insert access to nominal roll" ON public.nominal_roll;
DROP POLICY IF EXISTS "Allow public read access" ON public.nominal_roll;
DROP POLICY IF EXISTS "Allow public update access to nominal roll" ON public.nominal_roll;

-- Add role-restricted write policies
CREATE POLICY "UXSC and superadmins can insert nominal roll"
ON public.nominal_roll
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'superadmin') OR public.has_role(auth.uid(), 'uxsc')
);

CREATE POLICY "UXSC and superadmins can update nominal roll"
ON public.nominal_roll
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'superadmin') OR public.has_role(auth.uid(), 'uxsc')
)
WITH CHECK (
  public.has_role(auth.uid(), 'superadmin') OR public.has_role(auth.uid(), 'uxsc')
);

CREATE POLICY "Superadmins can delete nominal roll"
ON public.nominal_roll
FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'superadmin'));
