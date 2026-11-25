ALTER TABLE public.email_notification_configs DROP CONSTRAINT IF EXISTS email_notification_configs_email_type_check;
ALTER TABLE public.email_notification_configs ADD CONSTRAINT email_notification_configs_email_type_check
  CHECK (email_type IN ('pulse_update','pulse_reminder','monthly_ai_summary','pulse_slack_format'));

INSERT INTO public.email_notification_configs (title, description, email_type, frequency, recipients, is_active)
VALUES (
  'Monthly Pulse Check (Slack format)',
  'Emailed version of the weekly Slack pulse-check update — overall + per-chapter stats with DASH AI summary.',
  'pulse_slack_format',
  'manual',
  'uxsc_members',
  true
);