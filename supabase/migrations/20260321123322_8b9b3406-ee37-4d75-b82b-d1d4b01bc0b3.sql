
ALTER TABLE public.email_notification_configs
  ADD COLUMN schedule_week integer CHECK (schedule_week >= 1 AND schedule_week <= 4),
  ADD COLUMN schedule_day_of_week integer CHECK (schedule_day_of_week >= 0 AND schedule_day_of_week <= 6);

-- Migrate existing data: schedule_day is no longer used
ALTER TABLE public.email_notification_configs DROP COLUMN schedule_day;
