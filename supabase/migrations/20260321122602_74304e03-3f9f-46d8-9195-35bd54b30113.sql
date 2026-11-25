
-- Create email_notification_configs table
CREATE TABLE public.email_notification_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  email_type text NOT NULL CHECK (email_type IN ('pulse_update', 'pulse_reminder', 'monthly_ai_summary')),
  frequency text NOT NULL CHECK (frequency IN ('monthly', 'manual')),
  schedule_day integer CHECK (schedule_day >= 1 AND schedule_day <= 28),
  is_active boolean NOT NULL DEFAULT true,
  last_sent_at timestamptz,
  recipients text NOT NULL CHECK (recipients IN ('uxsc_members', 'project_team', 'all')),
  additional_emails text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

-- Create email_send_history table
CREATE TABLE public.email_send_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  config_id uuid NOT NULL REFERENCES public.email_notification_configs(id) ON DELETE CASCADE,
  sent_at timestamptz NOT NULL DEFAULT now(),
  sent_by uuid,
  recipients_count integer NOT NULL DEFAULT 0,
  status text NOT NULL CHECK (status IN ('success', 'partial', 'failed')),
  details jsonb,
  recipient_list text[]
);

-- Enable RLS
ALTER TABLE public.email_notification_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_send_history ENABLE ROW LEVEL SECURITY;

-- RLS for email_notification_configs
CREATE POLICY "Superadmins can do everything on configs"
  ON public.email_notification_configs FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'superadmin'))
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

CREATE POLICY "Authenticated users can read configs"
  ON public.email_notification_configs FOR SELECT
  TO authenticated
  USING (true);

-- RLS for email_send_history
CREATE POLICY "Superadmins can read send history"
  ON public.email_send_history FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'superadmin'));

CREATE POLICY "Superadmins can insert send history"
  ON public.email_send_history FOR INSERT
  TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'superadmin'));

-- Update timestamp trigger
CREATE TRIGGER update_email_notification_configs_timestamp
  BEFORE UPDATE ON public.email_notification_configs
  FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();
