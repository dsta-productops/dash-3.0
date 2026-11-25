
-- Add new columns to custom_metrics_utility table for validation tracking
ALTER TABLE public.custom_metrics_utility 
ADD COLUMN validated boolean DEFAULT false,
ADD COLUMN last_validated_date timestamp with time zone;

-- Add a check constraint to ensure that if validated is true, last_validated_date must be provided
-- Using a trigger instead of CHECK constraint for better flexibility
CREATE OR REPLACE FUNCTION validate_utility_metric_validation()
RETURNS TRIGGER AS $$
BEGIN
  -- If validated is true, last_validated_date must be provided
  IF NEW.validated = true AND NEW.last_validated_date IS NULL THEN
    RAISE EXCEPTION 'Last validated date is required when metric is marked as validated';
  END IF;
  
  -- If validated is false, clear the last_validated_date
  IF NEW.validated = false THEN
    NEW.last_validated_date = NULL;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to validate the validation logic
CREATE TRIGGER validate_utility_metric_validation_trigger
  BEFORE INSERT OR UPDATE ON public.custom_metrics_utility
  FOR EACH ROW
  EXECUTE FUNCTION validate_utility_metric_validation();
