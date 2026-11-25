-- Create a table to track projects that have been flagged for testing notifications
-- This prevents duplicate notifications for the same status change
CREATE TABLE public.pulse_check_flags (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id TEXT NOT NULL,
  test_type TEXT NOT NULL CHECK (test_type IN ('prototype', 'system')),
  flag_type TEXT NOT NULL CHECK (flag_type IN ('due_soon', 'overdue')),
  flagged_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  notification_sent_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(project_id, test_type, flag_type)
);

-- Enable RLS
ALTER TABLE public.pulse_check_flags ENABLE ROW LEVEL SECURITY;

-- Allow all operations for authenticated users (internal system use)
CREATE POLICY "Allow all operations for service role" 
ON public.pulse_check_flags 
FOR ALL 
USING (true)
WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX idx_pulse_check_flags_project ON public.pulse_check_flags(project_id, test_type);
CREATE INDEX idx_pulse_check_flags_notification ON public.pulse_check_flags(notification_sent_at);