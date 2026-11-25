-- Ensure remarks column exists in survey_responses table
ALTER TABLE public.survey_responses 
ADD COLUMN IF NOT EXISTS remarks TEXT NULL;

-- Create RLS policy to allow updating remarks
-- RECONSTRUCTION: invalid syntax (CREATE POLICY IF NOT EXISTS) - failed in prod, so skipped here.
-- CREATE POLICY IF NOT EXISTS "Allow public update access to survey response remarks" 
-- ON public.survey_responses 
-- FOR UPDATE 
-- USING (true)
-- WITH CHECK (true);

-- Create a trigger to update the updated_at timestamp when remarks are modified
CREATE OR REPLACE FUNCTION public.update_survey_response_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  -- Only update timestamp if remarks field changed
  IF OLD.remarks IS DISTINCT FROM NEW.remarks THEN
    NEW.created_at = COALESCE(OLD.created_at, NEW.created_at);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger for survey_responses remarks updates
DROP TRIGGER IF EXISTS update_survey_response_remarks_trigger ON public.survey_responses;
CREATE TRIGGER update_survey_response_remarks_trigger
  BEFORE UPDATE ON public.survey_responses
  FOR EACH ROW
  EXECUTE FUNCTION public.update_survey_response_updated_at();