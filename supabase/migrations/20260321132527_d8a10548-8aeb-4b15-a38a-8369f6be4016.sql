ALTER TABLE public.email_notification_configs ADD COLUMN custom_prompt text NULL;
ALTER TABLE public.email_send_history ADD COLUMN email_content text NULL;