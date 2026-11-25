-- RECONSTRUCTED BASELINE (approximate).
-- The original base schema was never captured in migrations (tables were created
-- before migration tracking). This file recreates it from src/integrations/supabase/types.ts
-- so the later migrations can replay. Replace with a real 'supabase db dump' of prod when available.
-- Guessed: ON DELETE behaviour, defaults, exact column types, indexes, RLS on chapters/nominal_roll/projects/surveys/survey_responses.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE public.confidence_level AS ENUM ('high','medium','low');
CREATE TYPE public.okr_status AS ENUM ('on track','at risk','paused','achieved','dropped','not met');

CREATE TABLE public.chapters (
  id text PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE public.nominal_roll (
  appointment text NOT NULL,
  chapter text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  role text NOT NULL
);

CREATE TABLE public.projects (
  chapter_id text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  id text PRIMARY KEY,
  is_archived boolean DEFAULT false NOT NULL,
  name text NOT NULL,
  portfolio_id uuid,
  portfolio_name text,
  programme_id uuid,
  programme_name text,
  project_status text DEFAULT 'active' NOT NULL,
  project_type text DEFAULT 'digital' NOT NULL,
  vendor_ux_team_size integer,
  FOREIGN KEY (chapter_id) REFERENCES public.chapters(id) ON DELETE CASCADE
);

CREATE TABLE public.objectives (
  created_at timestamptz DEFAULT now() NOT NULL,
  custom_metrics jsonb,
  description text,
  due_date timestamptz,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  last_tested timestamptz,
  project_id text NOT NULL,
  test_sessions integer,
  title text NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  users_engaged integer
);

CREATE TABLE public.key_results (
  confidence public.confidence_level DEFAULT 'medium' NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  due_date timestamptz,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  objective_id uuid NOT NULL,
  status public.okr_status DEFAULT 'on track' NOT NULL,
  title text NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  FOREIGN KEY (objective_id) REFERENCES public.objectives(id) ON DELETE CASCADE
);

CREATE TABLE public.scorecards (
  created_at timestamptz DEFAULT now() NOT NULL,
  custom_metrics jsonb,
  description text,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  last_tested timestamptz,
  project_id text NOT NULL,
  test_sessions integer,
  title text NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  users_engaged integer
);

CREATE TABLE public.project_team_members (
  created_at timestamptz DEFAULT now() NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL,
  project_name text,
  team_member_id uuid NOT NULL,
  team_member_name text,
  FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE,
  FOREIGN KEY (team_member_id) REFERENCES public.nominal_roll(id) ON DELETE CASCADE
);

CREATE TABLE public.surveys (
  chapter_id text NOT NULL,
  chapter_name text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  end_date timestamptz NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id uuid,
  portfolio_name text,
  programme_id uuid,
  programme_name text,
  project_id text NOT NULL,
  project_name text NOT NULL,
  remarks text,
  start_date timestamptz DEFAULT now() NOT NULL,
  testing_type text NOT NULL
);

CREATE TABLE public.survey_metrics (
  chapter_name text,
  created_at timestamptz DEFAULT now() NOT NULL,
  csat numeric,
  csat_index numeric,
  csat_score numeric,
  ease_of_use numeric,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  look_and_feel numeric,
  new_csat_index numeric,
  performance numeric,
  portfolio_id uuid,
  portfolio_name text,
  programme_id uuid,
  programme_name text,
  project_name text,
  response_count integer DEFAULT 0 NOT NULL,
  survey_id uuid NOT NULL,
  sus_score numeric,
  testing_type text NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL,
  user_needs numeric,
  FOREIGN KEY (survey_id) REFERENCES public.surveys(id) ON DELETE CASCADE
);

CREATE TABLE public.survey_responses (
  chapter_name text,
  created_at timestamptz DEFAULT now() NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_id uuid,
  portfolio_name text,
  programme_id uuid,
  programme_name text,
  project_name text,
  remarks text,
  response_count integer,
  responses jsonb NOT NULL,
  survey_id uuid NOT NULL,
  team_remarks text,
  FOREIGN KEY (survey_id) REFERENCES public.surveys(id) ON DELETE CASCADE
);

CREATE TABLE public.custom_metrics_desirability (
  category text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL,
  testing_type text,
  value text NOT NULL
);

CREATE TABLE public.custom_metrics_utility (
  category text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL,
  testing_type text,
  value text NOT NULL
);

CREATE TABLE public.custom_metrics_usability (
  category text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL,
  testing_type text,
  value text NOT NULL
);

-- Original table later removed by hand in prod (only referenced by one UPDATE in 20250617085538).
CREATE TABLE public.custom_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text
);

-- Helper trigger function from the original schema (body taken from the Lovable schema dump).
CREATE OR REPLACE FUNCTION public.update_timestamp()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;


-- RLS was on in prod for these tables (confirmed by the migrations' policies and the schema dump).
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nominal_roll ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;
