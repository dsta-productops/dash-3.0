
CREATE TABLE public.feedback_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  description text NOT NULL,
  bug_context text,
  screenshot_urls text[] DEFAULT '{}',
  contact_info text NOT NULL,
  submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE public.feedback_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can submit feedback"
  ON public.feedback_submissions FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE POLICY "Superadmins can view all feedback"
  ON public.feedback_submissions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'superadmin'));

CREATE POLICY "Users can view own feedback"
  ON public.feedback_submissions FOR SELECT TO authenticated
  USING (submitted_by = auth.uid());
