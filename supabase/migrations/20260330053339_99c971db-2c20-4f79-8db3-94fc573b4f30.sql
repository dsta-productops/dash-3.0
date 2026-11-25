
-- Create user_activity_logs table
CREATE TABLE public.user_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_role text,
  event_type text NOT NULL,
  event_name text NOT NULL,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_activity_logs_user_id ON public.user_activity_logs(user_id);
CREATE INDEX idx_activity_logs_event_type ON public.user_activity_logs(event_type);
CREATE INDEX idx_activity_logs_created_at ON public.user_activity_logs(created_at);
CREATE INDEX idx_activity_logs_user_role ON public.user_activity_logs(user_role);

-- Enable RLS
ALTER TABLE public.user_activity_logs ENABLE ROW LEVEL SECURITY;

-- INSERT: authenticated users can insert their own rows
CREATE POLICY "Users can insert own activity logs"
  ON public.user_activity_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- SELECT: superadmins only
CREATE POLICY "Superadmins can read all activity logs"
  ON public.user_activity_logs
  FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role));
