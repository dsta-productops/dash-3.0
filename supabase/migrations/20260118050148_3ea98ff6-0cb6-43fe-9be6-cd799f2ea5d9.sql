-- Add column to track email recipients (can be multiple people)
ALTER TABLE public.pulse_check_flags 
ADD COLUMN sent_to TEXT[] DEFAULT '{}';

-- Add a comment explaining the column
COMMENT ON COLUMN public.pulse_check_flags.sent_to IS 'Array of email addresses that received the notification';