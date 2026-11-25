-- =============================================================================
-- DASH (Design & Usability Assessment Hub) - Database Schema Dump
-- Target: PostgreSQL 15+ / Supabase
-- Schema: public (Schema-only, zero data)
-- =============================================================================

-- =============================================================================
-- 1. EXTENSIONS
-- =============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA extensions;

-- =============================================================================
-- 2. ENUM TYPES
-- =============================================================================
CREATE TYPE public.app_role AS ENUM (
    'user_di', 'uxsc', 'superadmin', 'dsta_user', 'user_non_di', 
    'user_iwf', 'user_vendor', 'dhmc', 'mc'
);

CREATE TYPE public.confidence_level AS ENUM (
    'high', 'medium', 'low'
);

CREATE TYPE public.okr_status AS ENUM (
    'on track', 'at risk', 'paused', 'achieved', 'dropped', 'not met'
);

CREATE TYPE public.user_type AS ENUM (
    'di_uxsc', 'di_member', 'dsta_staff_non_di', 'vendor_di', 
    'vendor_non_di', 'iwf_di', 'vendor', 'dhmc', 'mc'
);

-- =============================================================================
-- 3. TABLES DEFINITION
-- =============================================================================

-- Allowed Email Domains
CREATE TABLE IF NOT EXISTS public.allowed_email_domains (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    domain text NOT NULL,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    allowed_roles text[] DEFAULT ARRAY['user'::text] NOT NULL
);

-- Announcements
CREATE TABLE IF NOT EXISTS public.announcements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    image_url text,
    is_published boolean DEFAULT false NOT NULL,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    category text DEFAULT 'general'::text NOT NULL,
    visibility text[] DEFAULT ARRAY['all'::text] NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb,
    target_user_id uuid,
    target_user_name text
);

-- Chapters
CREATE TABLE IF NOT EXISTS public.chapters (
    id text NOT NULL,
    name text NOT NULL
);

-- Custom Metrics: Desirability
CREATE TABLE IF NOT EXISTS public.custom_metrics_desirability (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    value text NOT NULL,
    category text NOT NULL,
    project_id text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    testing_type text DEFAULT 'all'::text
);

-- Custom Metrics: Operational Impact
CREATE TABLE IF NOT EXISTS public.custom_metrics_ops_impact (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    value text NOT NULL,
    category text NOT NULL,
    project_id text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    testing_type text DEFAULT 'all'::text,
    validated boolean DEFAULT false,
    last_validated_date timestamp with time zone
);

-- Custom Metrics: Others
CREATE TABLE IF NOT EXISTS public.custom_metrics_others (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id text NOT NULL,
    category text NOT NULL,
    value text NOT NULL,
    testing_type text DEFAULT 'all'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Custom Metrics: Usability
CREATE TABLE IF NOT EXISTS public.custom_metrics_usability (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    value text NOT NULL,
    category text NOT NULL,
    project_id text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    testing_type text DEFAULT 'all'::text
);

-- Custom Question Templates
CREATE TABLE IF NOT EXISTS public.custom_question_templates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    text text NOT NULL,
    type text NOT NULL,
    low_label text,
    high_label text,
    metrics text NOT NULL,
    scale integer,
    metric_type text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- Email Notification Configs
CREATE TABLE IF NOT EXISTS public.email_notification_configs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    description text,
    email_type text NOT NULL,
    frequency text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    last_sent_at timestamp with time zone,
    recipients text NOT NULL,
    additional_emails text[],
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid,
    schedule_week integer,
    schedule_day_of_week integer,
    custom_prompt text
);

-- Email Send History
CREATE TABLE IF NOT EXISTS public.email_send_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    config_id uuid NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL,
    sent_by uuid,
    recipients_count integer DEFAULT 0 NOT NULL,
    status text NOT NULL,
    details jsonb,
    recipient_list text[],
    email_content text
);

-- Email Verifications (Secondary Work Email Verification)
CREATE TABLE IF NOT EXISTS public.email_verifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    verification_email text NOT NULL,
    otp_code text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    verified boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Feedback Submissions
CREATE TABLE IF NOT EXISTS public.feedback_submissions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category text NOT NULL,
    description text NOT NULL,
    bug_context text,
    screenshot_urls text[] DEFAULT '{}'::text[],
    contact_info text NOT NULL,
    submitted_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Help Articles
CREATE TABLE IF NOT EXISTS public.help_articles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title text NOT NULL,
    content text NOT NULL,
    category text DEFAULT 'general'::text NOT NULL,
    order_index integer DEFAULT 0 NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    cover_image_url text,
    parent_id uuid,
    description text,
    line_spacing text DEFAULT 'normal'::text NOT NULL
);

-- Key Results (OKRs)
CREATE TABLE IF NOT EXISTS public.key_results (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    objective_id uuid NOT NULL,
    title text NOT NULL,
    status public.okr_status DEFAULT 'on track'::public.okr_status NOT NULL,
    confidence public.confidence_level DEFAULT 'medium'::public.confidence_level NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    due_date timestamp with time zone,
    owner_id uuid
);

-- Management Committee (MC) Project Watchlist
CREATE TABLE IF NOT EXISTS public.mc_project_watchlist (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    project_id text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Nominal Roll (Staff Directory)
CREATE TABLE IF NOT EXISTS public.nominal_roll (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    role text NOT NULL,
    appointment text NOT NULL,
    chapter text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_archived boolean DEFAULT false NOT NULL,
    email_address text,
    uxsc boolean DEFAULT false NOT NULL,
    staff_type text DEFAULT 'dsta'::text NOT NULL
);

-- Objectives (OKRs)
CREATE TABLE IF NOT EXISTS public.objectives (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id text NOT NULL,
    title text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    due_date timestamp with time zone,
    test_sessions integer,
    users_engaged integer,
    last_tested timestamp with time zone,
    custom_metrics jsonb DEFAULT '{}'::jsonb,
    description text,
    owner_id uuid,
    status public.okr_status DEFAULT 'on track'::public.okr_status,
    confidence public.confidence_level DEFAULT 'medium'::public.confidence_level
);

-- Portfolios
CREATE TABLE IF NOT EXISTS public.portfolios (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    chapter_id text NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

-- Profiles
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid NOT NULL,
    email text,
    display_name text,
    avatar_url text,
    onboarding_completed boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    email_verified boolean DEFAULT false NOT NULL,
    work_email text,
    user_type public.user_type,
    onboarding_role text,
    onboarding_appointment text,
    onboarding_chapter text,
    onboarding_project text[],
    onboarding_pc text,
    has_seen_tour boolean DEFAULT false
);

-- Programmes
CREATE TABLE IF NOT EXISTS public.programmes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    portfolio_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    chapter_name text
);

-- Project Shared Viewers
CREATE TABLE IF NOT EXISTS public.project_shared_viewers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id text NOT NULL,
    nominal_roll_id uuid NOT NULL,
    shared_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Project Team Members
CREATE TABLE IF NOT EXISTS public.project_team_members (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id text NOT NULL,
    team_member_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    project_name text,
    team_member_name text
);

-- Projects
CREATE TABLE IF NOT EXISTS public.projects (
    id text NOT NULL,
    name text NOT NULL,
    chapter_id text NOT NULL,
    is_archived boolean DEFAULT false NOT NULL,
    project_type text DEFAULT 'digital'::text NOT NULL,
    portfolio_id uuid,
    programme_id uuid,
    programme_name text,
    portfolio_name text,
    vendor_ux_team_size integer DEFAULT 0,
    support_modality text[] DEFAULT ARRAY['Medium (Design Management)'::text],
    pulse_hold_reason text,
    pulse_hold_date timestamp with time zone,
    project_status text DEFAULT 'active'::text NOT NULL,
    pulse_below_target_remarks text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Pulse Check Flags
CREATE TABLE IF NOT EXISTS public.pulse_check_flags (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id text NOT NULL,
    test_type text NOT NULL,
    flag_type text NOT NULL,
    flagged_at timestamp with time zone DEFAULT now() NOT NULL,
    notification_sent_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    sent_to text[] DEFAULT '{}'::text[]
);

-- Scorecards
CREATE TABLE IF NOT EXISTS public.scorecards (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id text NOT NULL,
    title text NOT NULL,
    description text,
    test_sessions integer,
    users_engaged integer,
    last_tested timestamp with time zone,
    custom_metrics jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Survey Metrics
CREATE TABLE IF NOT EXISTS public.survey_metrics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    survey_id uuid NOT NULL,
    sus_score numeric,
    csat_index numeric,
    csat_score numeric,
    ease_of_use numeric,
    look_and_feel numeric,
    user_needs numeric,
    performance numeric,
    testing_type text NOT NULL,
    response_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    project_name text,
    chapter_name text,
    portfolio_id uuid,
    programme_id uuid,
    portfolio_name text,
    programme_name text,
    new_csat_index numeric,
    "SUS" numeric,
    "Projected SUS" numeric,
    "CSAT Index" numeric,
    csat numeric
);

-- Survey Responses
CREATE TABLE IF NOT EXISTS public.survey_responses (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    survey_id uuid NOT NULL,
    responses jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    chapter_name text,
    project_name text,
    response_count integer DEFAULT 1,
    remarks text,
    portfolio_id uuid,
    programme_id uuid,
    portfolio_name text,
    programme_name text,
    team_remarks text,
    sus_score numeric,
    projected_sus numeric,
    csat_index numeric
);

-- Surveys
CREATE TABLE IF NOT EXISTS public.surveys (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id text NOT NULL,
    project_name text NOT NULL,
    chapter_id text NOT NULL,
    chapter_name text NOT NULL,
    testing_type text NOT NULL,
    start_date timestamp with time zone DEFAULT now() NOT NULL,
    end_date timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    remarks text,
    portfolio_id uuid,
    programme_id uuid,
    portfolio_name text,
    programme_name text,
    additional_questions jsonb DEFAULT '[]'::jsonb,
    is_visible boolean DEFAULT true NOT NULL
);

-- User Activity Logs
CREATE TABLE IF NOT EXISTS public.user_activity_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    user_role text,
    event_type text NOT NULL,
    event_name text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- User Roles
CREATE TABLE IF NOT EXISTS public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role NOT NULL,
    display_name text
);

-- Vendor UX Team
CREATE TABLE IF NOT EXISTS public.vendor_ux_team (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    project_id text NOT NULL,
    project_name text,
    chapter_id text,
    chapter_name text,
    vendor_ux_team_size integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- =============================================================================
-- 4. PRIMARY KEY CONSTRAINTS
-- =============================================================================
ALTER TABLE ONLY public.allowed_email_domains ADD CONSTRAINT allowed_email_domains_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.announcements ADD CONSTRAINT announcements_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.chapters ADD CONSTRAINT chapters_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.custom_metrics_desirability ADD CONSTRAINT custom_metrics_desirability_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.custom_metrics_ops_impact ADD CONSTRAINT custom_metrics_utility_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.custom_metrics_others ADD CONSTRAINT custom_metrics_others_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.custom_metrics_usability ADD CONSTRAINT custom_metrics_usability_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.custom_question_templates ADD CONSTRAINT custom_question_templates_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.email_notification_configs ADD CONSTRAINT email_notification_configs_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.email_send_history ADD CONSTRAINT email_send_history_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.email_verifications ADD CONSTRAINT email_verifications_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.feedback_submissions ADD CONSTRAINT feedback_submissions_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.help_articles ADD CONSTRAINT help_articles_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.key_results ADD CONSTRAINT key_results_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.mc_project_watchlist ADD CONSTRAINT mc_project_watchlist_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.nominal_roll ADD CONSTRAINT nominal_roll_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.objectives ADD CONSTRAINT objectives_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.portfolios ADD CONSTRAINT portfolios_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.programmes ADD CONSTRAINT programmes_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.project_shared_viewers ADD CONSTRAINT project_shared_viewers_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.project_team_members ADD CONSTRAINT project_team_members_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.projects ADD CONSTRAINT projects_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.pulse_check_flags ADD CONSTRAINT pulse_check_flags_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.scorecards ADD CONSTRAINT scorecards_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.survey_metrics ADD CONSTRAINT survey_metrics_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.survey_responses ADD CONSTRAINT survey_responses_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.surveys ADD CONSTRAINT surveys_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.user_activity_logs ADD CONSTRAINT user_activity_logs_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.user_roles ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);
ALTER TABLE ONLY public.vendor_ux_team ADD CONSTRAINT vendor_ux_team_pkey PRIMARY KEY (id);

-- =============================================================================
-- 5. UNIQUE CONSTRAINTS
-- =============================================================================
ALTER TABLE ONLY public.allowed_email_domains ADD CONSTRAINT allowed_email_domains_domain_key UNIQUE (domain);
ALTER TABLE ONLY public.mc_project_watchlist ADD CONSTRAINT mc_project_watchlist_user_id_project_id_key UNIQUE (user_id, project_id);
ALTER TABLE ONLY public.project_shared_viewers ADD CONSTRAINT project_shared_viewers_project_id_nominal_roll_id_key UNIQUE (project_id, nominal_roll_id);
ALTER TABLE ONLY public.project_team_members ADD CONSTRAINT project_team_members_project_id_team_member_id_key UNIQUE (project_id, team_member_id);
ALTER TABLE ONLY public.survey_metrics ADD CONSTRAINT survey_metrics_survey_id_key UNIQUE (survey_id);
ALTER TABLE ONLY public.user_roles ADD CONSTRAINT user_roles_user_id_key UNIQUE (user_id);
ALTER TABLE ONLY public.user_roles ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);
ALTER TABLE ONLY public.vendor_ux_team ADD CONSTRAINT vendor_ux_team_project_id_key UNIQUE (project_id);

-- =============================================================================
-- 6. CHECK CONSTRAINTS
-- =============================================================================
ALTER TABLE ONLY public.custom_question_templates ADD CONSTRAINT custom_question_templates_metric_type_check 
    CHECK ((metric_type = ANY (ARRAY['usability'::text, 'desirability'::text, 'ops_impact'::text, 'others'::text])));
ALTER TABLE ONLY public.custom_question_templates ADD CONSTRAINT custom_question_templates_scale_check 
    CHECK ((scale = ANY (ARRAY[5, 6, 7, 10])));
ALTER TABLE ONLY public.custom_question_templates ADD CONSTRAINT custom_question_templates_type_check 
    CHECK ((type = ANY (ARRAY['likert10'::text, 'star6'::text, 'radio6'::text, 'custom5'::text, 'custom6'::text, 'custom7'::text, 'custom10'::text])));

ALTER TABLE ONLY public.email_notification_configs ADD CONSTRAINT email_notification_configs_email_type_check 
    CHECK ((email_type = ANY (ARRAY['pulse_update'::text, 'pulse_reminder'::text, 'monthly_ai_summary'::text, 'pulse_slack_format'::text])));
ALTER TABLE ONLY public.email_notification_configs ADD CONSTRAINT email_notification_configs_frequency_check 
    CHECK ((frequency = ANY (ARRAY['monthly'::text, 'manual'::text])));
ALTER TABLE ONLY public.email_notification_configs ADD CONSTRAINT email_notification_configs_recipients_check 
    CHECK ((recipients = ANY (ARRAY['uxsc_members'::text, 'project_team'::text, 'all'::text, 'select_manually'::text])));
ALTER TABLE ONLY public.email_notification_configs ADD CONSTRAINT email_notification_configs_schedule_day_of_week_check 
    CHECK (((schedule_day_of_week >= 0) AND (schedule_day_of_week <= 6)));
ALTER TABLE ONLY public.email_notification_configs ADD CONSTRAINT email_notification_configs_schedule_week_check 
    CHECK (((schedule_week >= 1) AND (schedule_week <= 4)));

ALTER TABLE ONLY public.email_send_history ADD CONSTRAINT email_send_history_status_check 
    CHECK ((status = ANY (ARRAY['success'::text, 'partial'::text, 'failed'::text])));
ALTER TABLE ONLY public.nominal_roll ADD CONSTRAINT nominal_roll_staff_type_check 
    CHECK ((staff_type = ANY (ARRAY['dsta'::text, 'vendor'::text, 'iwf'::text])));
ALTER TABLE ONLY public.pulse_check_flags ADD CONSTRAINT pulse_check_flags_flag_type_check 
    CHECK ((flag_type = ANY (ARRAY['never_tested'::text, 'overdue'::text, 'target_met'::text, 'below_target'::text])));
ALTER TABLE ONLY public.pulse_check_flags ADD CONSTRAINT pulse_check_flags_test_type_check 
    CHECK ((test_type = ANY (ARRAY['prototype'::text, 'system'::text])));
ALTER TABLE ONLY public.surveys ADD CONSTRAINT valid_testing_type 
    CHECK ((testing_type = ANY (ARRAY['prototype'::text, 'system'::text, 'baseline'::text])));

-- =============================================================================
-- 7. FOREIGN KEY CONSTRAINTS
-- =============================================================================
ALTER TABLE ONLY public.email_send_history ADD CONSTRAINT email_send_history_config_id_fkey 
    FOREIGN KEY (config_id) REFERENCES public.email_notification_configs(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.email_verifications ADD CONSTRAINT email_verifications_user_id_fkey 
    FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.feedback_submissions ADD CONSTRAINT feedback_submissions_submitted_by_fkey 
    FOREIGN KEY (submitted_by) REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.help_articles ADD CONSTRAINT help_articles_parent_id_fkey 
    FOREIGN KEY (parent_id) REFERENCES public.help_articles(id) ON DELETE SET NULL;
ALTER TABLE ONLY public.key_results ADD CONSTRAINT key_results_objective_id_fkey 
    FOREIGN KEY (objective_id) REFERENCES public.objectives(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.key_results ADD CONSTRAINT key_results_owner_id_fkey 
    FOREIGN KEY (owner_id) REFERENCES public.nominal_roll(id);
ALTER TABLE ONLY public.mc_project_watchlist ADD CONSTRAINT mc_project_watchlist_project_id_fkey 
    FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.objectives ADD CONSTRAINT objectives_owner_id_fkey 
    FOREIGN KEY (owner_id) REFERENCES public.nominal_roll(id);
ALTER TABLE ONLY public.portfolios ADD CONSTRAINT portfolios_chapter_id_fkey 
    FOREIGN KEY (chapter_id) REFERENCES public.chapters(id);
ALTER TABLE ONLY public.profiles ADD CONSTRAINT profiles_id_fkey 
    FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.programmes ADD CONSTRAINT programmes_portfolio_id_fkey 
    FOREIGN KEY (portfolio_id) REFERENCES public.portfolios(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.project_shared_viewers ADD CONSTRAINT project_shared_viewers_nominal_roll_id_fkey 
    FOREIGN KEY (nominal_roll_id) REFERENCES public.nominal_roll(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.project_shared_viewers ADD CONSTRAINT project_shared_viewers_project_id_fkey 
    FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.project_team_members ADD CONSTRAINT project_team_members_project_id_fkey 
    FOREIGN KEY (project_id) REFERENCES public.projects(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.project_team_members ADD CONSTRAINT project_team_members_team_member_id_fkey 
    FOREIGN KEY (team_member_id) REFERENCES public.nominal_roll(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.projects ADD CONSTRAINT projects_chapter_id_fkey 
    FOREIGN KEY (chapter_id) REFERENCES public.chapters(id);
ALTER TABLE ONLY public.projects ADD CONSTRAINT projects_portfolio_id_fkey 
    FOREIGN KEY (portfolio_id) REFERENCES public.portfolios(id);
ALTER TABLE ONLY public.projects ADD CONSTRAINT projects_programme_id_fkey 
    FOREIGN KEY (programme_id) REFERENCES public.programmes(id);
ALTER TABLE ONLY public.survey_metrics ADD CONSTRAINT survey_metrics_survey_id_fkey 
    FOREIGN KEY (survey_id) REFERENCES public.surveys(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.survey_responses ADD CONSTRAINT survey_responses_survey_id_fkey 
    FOREIGN KEY (survey_id) REFERENCES public.surveys(id) ON DELETE CASCADE;
ALTER TABLE ONLY public.user_roles ADD CONSTRAINT user_roles_user_id_fkey 
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- =============================================================================
-- 8. INDEXES
-- =============================================================================
CREATE INDEX idx_mc_watchlist_user ON public.mc_project_watchlist USING btree (user_id);
CREATE INDEX idx_nominal_roll_archived ON public.nominal_roll USING btree (is_archived);
CREATE INDEX nominal_roll_name_idx ON public.nominal_roll USING btree (name);
CREATE INDEX idx_portfolios_chapter_id ON public.portfolios USING btree (chapter_id);
CREATE INDEX idx_programmes_portfolio_id ON public.programmes USING btree (portfolio_id);
CREATE INDEX idx_project_shared_viewers_nominal_roll_id ON public.project_shared_viewers USING btree (nominal_roll_id);
CREATE INDEX idx_project_shared_viewers_project_id ON public.project_shared_viewers USING btree (project_id);
CREATE INDEX idx_projects_portfolio_id ON public.projects USING btree (portfolio_id);
CREATE INDEX idx_projects_programme_id ON public.projects USING btree (programme_id);
CREATE INDEX idx_pulse_check_flags_notification ON public.pulse_check_flags USING btree (notification_sent_at);
CREATE INDEX idx_pulse_check_flags_project ON public.pulse_check_flags USING btree (project_id, test_type);
CREATE INDEX idx_survey_metrics_survey_id ON public.survey_metrics USING btree (survey_id);
CREATE INDEX idx_surveys_portfolio_id ON public.surveys USING btree (portfolio_id);
CREATE INDEX idx_surveys_programme_id ON public.surveys USING btree (programme_id);
CREATE INDEX idx_activity_logs_created_at ON public.user_activity_logs USING btree (created_at);
CREATE INDEX idx_activity_logs_event_type ON public.user_activity_logs USING btree (event_type);
CREATE INDEX idx_activity_logs_user_id ON public.user_activity_logs USING btree (user_id);
CREATE INDEX idx_activity_logs_user_role ON public.user_activity_logs USING btree (user_role);

-- =============================================================================
-- 9. FUNCTIONS & STORED PROCEDURES
-- =============================================================================

-- Timestamp update trigger function
CREATE OR REPLACE FUNCTION public.update_timestamp()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

-- Role verification security function
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = _user_id AND role = _role
  );
END;
$function$;

-- Project membership verification function
CREATE OR REPLACE FUNCTION public.is_project_member(_user_id uuid, _project_id text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  _email text;
BEGIN
  IF _user_id IS NULL THEN RETURN false; END IF;
  SELECT lower(email) INTO _email FROM auth.users WHERE id = _user_id;
  RETURN EXISTS (
    SELECT 1
    FROM public.project_team_members ptm
    JOIN public.nominal_roll nr ON nr.id = ptm.team_member_id
    WHERE ptm.project_id = _project_id
      AND lower(nr.email_address) = _email
      AND nr.is_archived = false
  );
END;
$function$;

-- Handle new auth user registration
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$function$;

-- Prevent sensitive profile self-updates
CREATE OR REPLACE FUNCTION public.prevent_profile_sensitive_updates()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  is_privileged boolean;
BEGIN
  is_privileged := public.has_role(auth.uid(), 'superadmin'::public.app_role) 
                OR public.has_role(auth.uid(), 'uxsc'::public.app_role);
  IF NOT is_privileged THEN
    IF NEW.user_type IS DISTINCT FROM OLD.user_type THEN
      RAISE EXCEPTION 'You cannot change your user_type';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

-- Sync user type to roles table
CREATE OR REPLACE FUNCTION public.sync_user_type_to_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  mapped_role public.app_role;
BEGIN
  IF NEW.user_type IS NOT NULL AND (OLD.user_type IS NULL OR NEW.user_type != OLD.user_type) THEN
    CASE NEW.user_type
      WHEN 'di_uxsc' THEN mapped_role := 'uxsc'::public.app_role;
      WHEN 'di_member' THEN mapped_role := 'user_di'::public.app_role;
      WHEN 'dsta_staff_non_di' THEN mapped_role := 'dsta_user'::public.app_role;
      WHEN 'vendor_di' THEN mapped_role := 'user_vendor'::public.app_role;
      WHEN 'vendor_non_di' THEN mapped_role := 'user_non_di'::public.app_role;
      WHEN 'iwf_di' THEN mapped_role := 'user_iwf'::public.app_role;
      WHEN 'vendor' THEN mapped_role := 'user_vendor'::public.app_role;
      WHEN 'dhmc' THEN mapped_role := 'dhmc'::public.app_role;
      WHEN 'mc' THEN mapped_role := 'mc'::public.app_role;
      ELSE mapped_role := 'user_di'::public.app_role;
    END CASE;
    
    INSERT INTO public.user_roles (user_id, role, display_name)
    VALUES (NEW.id, mapped_role, NEW.display_name)
    ON CONFLICT (user_id) 
    DO UPDATE SET role = mapped_role, display_name = NEW.display_name;
  ELSIF NEW.user_type IS NULL AND OLD.user_type IS NOT NULL THEN
    DELETE FROM public.user_roles WHERE user_id = NEW.id;
  END IF;
  
  IF NEW.display_name IS DISTINCT FROM OLD.display_name THEN
    UPDATE public.user_roles SET display_name = NEW.display_name WHERE user_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

-- Sync work email to nominal roll
CREATE OR REPLACE FUNCTION public.sync_work_email_to_nominal_roll()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF NEW.work_email IS NOT NULL AND NEW.display_name IS NOT NULL THEN
    UPDATE public.nominal_roll 
    SET email_address = NEW.work_email
    WHERE lower(trim(name)) = lower(trim(NEW.display_name))
      AND (email_address IS NULL OR email_address = '');
  END IF;
  RETURN NEW;
END;
$function$;

-- Sync display names to user roles
CREATE OR REPLACE FUNCTION public.sync_user_roles_display_name()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF NEW.display_name IS NOT NULL AND (OLD.display_name IS NULL OR NEW.display_name != OLD.display_name) THEN
    UPDATE public.user_roles SET display_name = NEW.display_name WHERE user_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

-- Hierarchy synchronizations
CREATE OR REPLACE FUNCTION public.sync_programme_chapter_name()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  SELECT c.name INTO NEW.chapter_name
  FROM public.portfolios p
  JOIN public.chapters c ON p.chapter_id = c.id
  WHERE p.id = NEW.portfolio_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_project_portfolio_name()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF NEW.portfolio_id IS NOT NULL THEN
    SELECT name INTO NEW.portfolio_name FROM public.portfolios WHERE id = NEW.portfolio_id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_project_programme_name()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF NEW.programme_id IS NOT NULL THEN
    SELECT name INTO NEW.programme_name FROM public.programmes WHERE id = NEW.programme_id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_survey_hierarchy_names()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF NEW.portfolio_id IS NOT NULL THEN
    SELECT name INTO NEW.portfolio_name FROM public.portfolios WHERE id = NEW.portfolio_id;
  END IF;
  IF NEW.programme_id IS NOT NULL THEN
    SELECT name INTO NEW.programme_name FROM public.programmes WHERE id = NEW.programme_id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_survey_response_hierarchy()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  SELECT portfolio_id, programme_id, portfolio_name, programme_name
  INTO NEW.portfolio_id, NEW.programme_id, NEW.portfolio_name, NEW.programme_name
  FROM public.surveys WHERE id = NEW.survey_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_survey_metrics_hierarchy()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  SELECT portfolio_id, programme_id, portfolio_name, programme_name
  INTO NEW.portfolio_id, NEW.programme_id, NEW.portfolio_name, NEW.programme_name
  FROM public.surveys WHERE id = NEW.survey_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_project_team_member_names()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  SELECT name INTO NEW.project_name FROM public.projects WHERE id = NEW.project_id;
  SELECT name INTO NEW.team_member_name FROM public.nominal_roll WHERE id = NEW.team_member_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_vendor_ux_team_project_data()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF OLD.name IS DISTINCT FROM NEW.name OR OLD.chapter_id IS DISTINCT FROM NEW.chapter_id THEN
    UPDATE public.vendor_ux_team 
    SET project_name = NEW.name, chapter_id = NEW.chapter_id
    WHERE project_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_vendor_ux_team_chapter_data()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    UPDATE public.vendor_ux_team SET chapter_name = NEW.name WHERE chapter_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.sync_response_project_chapter()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  SELECT project_name, chapter_name INTO NEW.project_name, NEW.chapter_name
  FROM public.surveys WHERE id = NEW.survey_id;
  RETURN NEW;
END;
$function$;

-- Cascade rename utilities
CREATE OR REPLACE FUNCTION public.update_chapter_name_across_tables()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    UPDATE public.surveys SET chapter_name = NEW.name WHERE chapter_id = NEW.id;
    UPDATE public.survey_metrics SET chapter_name = NEW.name WHERE survey_id IN (SELECT id FROM public.surveys WHERE chapter_id = NEW.id);
    UPDATE public.survey_responses SET chapter_name = NEW.name WHERE survey_id IN (SELECT id FROM public.surveys WHERE chapter_id = NEW.id);
    UPDATE public.nominal_roll SET chapter = NEW.name WHERE chapter = OLD.name;
    UPDATE public.programmes SET chapter_name = NEW.name WHERE chapter_name = OLD.name;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_project_name_across_tables()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    UPDATE public.surveys SET project_name = NEW.name WHERE project_id = NEW.id;
    UPDATE public.survey_metrics SET project_name = NEW.name WHERE survey_id IN (SELECT id FROM public.surveys WHERE project_id = NEW.id);
    UPDATE public.survey_responses SET project_name = NEW.name WHERE survey_id IN (SELECT id FROM public.surveys WHERE project_id = NEW.id);
    UPDATE public.project_team_members SET project_name = NEW.name WHERE project_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_project_programme_names()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    UPDATE public.projects SET programme_name = NEW.name WHERE programme_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_project_team_members_member_name()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    UPDATE public.project_team_members SET team_member_name = NEW.name WHERE team_member_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_project_team_members_project_name()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF OLD.name IS DISTINCT FROM NEW.name THEN
    UPDATE public.project_team_members SET project_name = NEW.name WHERE project_id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

-- Remarks & Timestamp functions
CREATE OR REPLACE FUNCTION public.update_pulse_below_target_remarks(_project_id text, _remarks text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  UPDATE public.projects SET pulse_below_target_remarks = _remarks WHERE id = _project_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_pulse_hold_remarks(_project_id text, _hold_reason text, _hold_date timestamp with time zone)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  UPDATE public.projects 
  SET pulse_hold_reason = _hold_reason, pulse_hold_date = _hold_date 
  WHERE id = _project_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_survey_remarks_timestamp()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF (OLD.remarks IS DISTINCT FROM NEW.remarks) OR (OLD.team_remarks IS DISTINCT FROM NEW.team_remarks) THEN
    NEW.created_at = now();
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_survey_metrics_timestamp()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.validate_utility_metric_validation()
RETURNS trigger LANGUAGE plpgsql AS $function$
BEGIN
  IF NEW.validated = true AND (OLD.validated IS NULL OR OLD.validated = false) THEN
    NEW.last_validated_date = now();
  ELSIF NEW.validated = false THEN
    NEW.last_validated_date = NULL;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_metrics_threshold()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_new_test_result()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $function$
BEGIN
  PERFORM pg_notify('pgrst', json_build_object('table', TG_TABLE_NAME, 'action', TG_OP, 'record', row_to_json(NEW))::text);
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_survey_started()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $function$
BEGIN
  PERFORM pg_notify('pgrst', json_build_object('table', TG_TABLE_NAME, 'action', TG_OP, 'record', row_to_json(NEW))::text);
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.notify_project_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER AS $function$
BEGIN
  PERFORM pg_notify('pgrst', json_build_object('table', TG_TABLE_NAME, 'action', TG_OP, 'record', row_to_json(NEW))::text);
  RETURN NEW;
END;
$function$;

-- Survey Metrics Calculation Engine
CREATE OR REPLACE FUNCTION public.calculate_survey_metrics(survey_id_param uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  test_type TEXT;
  response_count_var INTEGER;
  chapter_name_var TEXT;
  project_name_var TEXT;
  calculated_sus NUMERIC;
  calculated_csat_index NUMERIC;
  calculated_csat NUMERIC;
BEGIN
  SELECT testing_type, chapter_name, project_name 
  INTO test_type, chapter_name_var, project_name_var 
  FROM public.surveys WHERE id = survey_id_param;
  
  IF test_type IS NULL THEN
    RAISE EXCEPTION 'Survey not found or has no testing type';
  END IF;
  
  IF test_type = 'baseline' THEN RETURN; END IF;
  
  SELECT COUNT(*) INTO response_count_var FROM public.survey_responses WHERE survey_id = survey_id_param;
  
  IF response_count_var = 0 THEN
    INSERT INTO public.survey_metrics (
      survey_id, testing_type, response_count, chapter_name, project_name,
      "SUS", "Projected SUS", "CSAT Index", csat
    )
    VALUES (survey_id_param, test_type, 0, chapter_name_var, project_name_var, NULL, NULL, NULL, NULL)
    ON CONFLICT (survey_id) DO UPDATE SET
      response_count = 0, chapter_name = EXCLUDED.chapter_name, project_name = EXCLUDED.project_name,
      "SUS" = NULL, "Projected SUS" = NULL, "CSAT Index" = NULL, csat = NULL, updated_at = now();
    RETURN;
  END IF;
  
  SELECT (SUM(CASE WHEN (responses->>'csat')::numeric >= 5 THEN 1 ELSE 0 END)::NUMERIC / COUNT(*)) * 100
  INTO calculated_csat
  FROM public.survey_responses 
  WHERE survey_id = survey_id_param AND responses->>'csat' IS NOT NULL;
  
  IF test_type = 'system' THEN
    SELECT AVG((((responses->>'q1')::numeric + (responses->>'q3')::numeric + (responses->>'q5')::numeric + 
        (responses->>'q7')::numeric + (responses->>'q9')::numeric - 5) + 
       (25 - ((responses->>'q2')::numeric + (responses->>'q4')::numeric + (responses->>'q6')::numeric + 
        (responses->>'q8')::numeric + (responses->>'q10')::numeric))) * 2.5)
    INTO calculated_sus
    FROM public.survey_responses WHERE survey_id = survey_id_param;
    
    INSERT INTO public.survey_metrics (
      survey_id, testing_type, response_count, chapter_name, project_name,
      "SUS", "Projected SUS", "CSAT Index", csat
    )
    VALUES (survey_id_param, test_type, response_count_var, chapter_name_var, project_name_var,
      ROUND(calculated_sus, 1), NULL, NULL, ROUND(calculated_csat, 1))
    ON CONFLICT (survey_id) DO UPDATE SET
      response_count = response_count_var, chapter_name = EXCLUDED.chapter_name, project_name = EXCLUDED.project_name,
      "SUS" = ROUND(calculated_sus, 1), "Projected SUS" = NULL, "CSAT Index" = NULL,
      csat = ROUND(calculated_csat, 1), updated_at = now();
      
  ELSIF test_type = 'prototype' THEN
    WITH response_metrics AS (
      SELECT
        AVG((((responses->>'q1')::numeric + (responses->>'q3')::numeric + (responses->>'q5')::numeric + 
            (responses->>'q7')::numeric + (responses->>'q9')::numeric - 5) + 
           (25 - ((responses->>'q2')::numeric + (responses->>'q4')::numeric + (responses->>'q6')::numeric + 
            (responses->>'q8')::numeric + (responses->>'q10')::numeric))) * 2.5) AS sus_score
      FROM public.survey_responses WHERE survey_id = survey_id_param
    )
    SELECT ROUND(sus_score, 1) INTO calculated_sus FROM response_metrics;

    INSERT INTO public.survey_metrics (
      survey_id, testing_type, response_count, chapter_name, project_name,
      "SUS", "Projected SUS", "CSAT Index", csat
    )
    VALUES (survey_id_param, test_type, response_count_var, chapter_name_var, project_name_var,
      NULL, calculated_sus, NULL, ROUND(calculated_csat, 1))
    ON CONFLICT (survey_id) DO UPDATE SET
      response_count = response_count_var, chapter_name = EXCLUDED.chapter_name, project_name = EXCLUDED.project_name,
      "SUS" = NULL, "Projected SUS" = calculated_sus, "CSAT Index" = NULL,
      csat = ROUND(calculated_csat, 1), updated_at = now();
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.recalculate_survey_metrics()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE
  survey_record RECORD;
BEGIN
  FOR survey_record IN SELECT id FROM public.surveys LOOP
    PERFORM public.calculate_survey_metrics(survey_record.id);
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_survey_metrics_on_response_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM public.calculate_survey_metrics(OLD.survey_id);
    RETURN OLD;
  ELSE
    PERFORM public.calculate_survey_metrics(NEW.survey_id);
    RETURN NEW;
  END IF;
END;
$function$;

-- =============================================================================
-- 10. TRIGGERS
-- =============================================================================
CREATE TRIGGER update_announcements_timestamp BEFORE UPDATE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();
CREATE TRIGGER sync_vendor_ux_team_on_chapter_update AFTER UPDATE ON public.chapters FOR EACH ROW EXECUTE FUNCTION public.sync_vendor_ux_team_chapter_data();
CREATE TRIGGER update_chapter_name_trigger AFTER UPDATE ON public.chapters FOR EACH ROW EXECUTE FUNCTION public.update_chapter_name_across_tables();
CREATE TRIGGER validate_utility_metric_validation_trigger BEFORE INSERT OR UPDATE ON public.custom_metrics_ops_impact FOR EACH ROW EXECUTE FUNCTION public.validate_utility_metric_validation();
CREATE TRIGGER update_custom_question_templates_updated_at BEFORE UPDATE ON public.custom_question_templates FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();
CREATE TRIGGER update_email_notification_configs_timestamp BEFORE UPDATE ON public.email_notification_configs FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();
CREATE TRIGGER update_help_articles_timestamp BEFORE UPDATE ON public.help_articles FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();
CREATE TRIGGER update_key_results_timestamp BEFORE UPDATE ON public.key_results FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();
CREATE TRIGGER update_project_team_members_member_name_trigger AFTER UPDATE ON public.nominal_roll FOR EACH ROW EXECUTE FUNCTION public.update_project_team_members_member_name();
CREATE TRIGGER update_objectives_timestamp BEFORE UPDATE ON public.objectives FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();
CREATE TRIGGER prevent_profile_sensitive_updates_trigger BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.prevent_profile_sensitive_updates();
CREATE TRIGGER sync_profile_to_user_roles AFTER UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.sync_user_type_to_role();
CREATE TRIGGER sync_work_email_to_nominal_roll_trigger AFTER INSERT OR UPDATE OF work_email, display_name, onboarding_completed, user_type ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.sync_work_email_to_nominal_roll();
CREATE TRIGGER sync_programme_chapter_name_trigger BEFORE INSERT OR UPDATE ON public.programmes FOR EACH ROW EXECUTE FUNCTION public.sync_programme_chapter_name();
CREATE TRIGGER update_project_programme_names_trigger AFTER UPDATE ON public.programmes FOR EACH ROW EXECUTE FUNCTION public.update_project_programme_names();
CREATE TRIGGER sync_project_team_member_names_trigger BEFORE INSERT OR UPDATE ON public.project_team_members FOR EACH ROW EXECUTE FUNCTION public.sync_project_team_member_names();
CREATE TRIGGER sync_project_portfolio_name_trigger BEFORE INSERT OR UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.sync_project_portfolio_name();
CREATE TRIGGER sync_project_programme_name_trigger BEFORE INSERT OR UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.sync_project_programme_name();
CREATE TRIGGER sync_vendor_ux_team_on_project_update AFTER UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.sync_vendor_ux_team_project_data();
CREATE TRIGGER trg_notify_project_change AFTER INSERT OR UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.notify_project_change();
CREATE TRIGGER trigger_update_project_name_cascade AFTER UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.update_project_name_across_tables();
CREATE TRIGGER update_project_team_members_project_name_trigger AFTER UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.update_project_team_members_project_name();
CREATE TRIGGER update_scorecards_timestamp BEFORE UPDATE ON public.scorecards FOR EACH ROW EXECUTE FUNCTION public.update_timestamp();
CREATE TRIGGER sync_survey_metrics_hierarchy_trigger BEFORE INSERT OR UPDATE ON public.survey_metrics FOR EACH ROW EXECUTE FUNCTION public.sync_survey_metrics_hierarchy();
CREATE TRIGGER update_survey_metrics_timestamp_trigger BEFORE UPDATE ON public.survey_metrics FOR EACH ROW EXECUTE FUNCTION public.update_survey_metrics_timestamp();
CREATE TRIGGER sync_survey_response_hierarchy_trigger BEFORE INSERT OR UPDATE ON public.survey_responses FOR EACH ROW EXECUTE FUNCTION public.sync_survey_response_hierarchy();
CREATE TRIGGER trg_survey_response_notify AFTER INSERT ON public.survey_responses FOR EACH ROW EXECUTE FUNCTION public.notify_new_test_result();
CREATE TRIGGER trigger_sync_response_project_chapter BEFORE INSERT ON public.survey_responses FOR EACH ROW EXECUTE FUNCTION public.sync_response_project_chapter();
CREATE TRIGGER trigger_update_survey_metrics AFTER INSERT OR DELETE OR UPDATE ON public.survey_responses FOR EACH ROW EXECUTE FUNCTION public.update_survey_metrics_on_response_change();
CREATE TRIGGER update_survey_remarks_timestamp_trigger BEFORE UPDATE ON public.survey_responses FOR EACH ROW EXECUTE FUNCTION public.update_survey_remarks_timestamp();
CREATE TRIGGER sync_survey_hierarchy_names_trigger BEFORE INSERT OR UPDATE ON public.surveys FOR EACH ROW EXECUTE FUNCTION public.sync_survey_hierarchy_names();
CREATE TRIGGER trg_survey_started_notify AFTER INSERT ON public.surveys FOR EACH ROW EXECUTE FUNCTION public.notify_survey_started();

-- =============================================================================
-- 11. ROW LEVEL SECURITY (RLS) ENABLEMENT
-- =============================================================================
ALTER TABLE public.allowed_email_domains ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_metrics_desirability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_metrics_ops_impact ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_metrics_others ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_metrics_usability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_question_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_notification_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_send_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.help_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.key_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mc_project_watchlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nominal_roll ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.objectives ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.programmes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_shared_viewers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pulse_check_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scorecards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_metrics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.survey_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.surveys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_ux_team ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- 12. ROW LEVEL SECURITY POLICIES
-- =============================================================================

-- Allowed Email Domains
CREATE POLICY "Anyone can read allowed domains" ON public.allowed_email_domains AS PERMISSIVE FOR SELECT TO public USING (true);
CREATE POLICY "Superadmins can delete domains" ON public.allowed_email_domains AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can insert domains" ON public.allowed_email_domains AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can update domains" ON public.allowed_email_domains AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'superadmin'::app_role));

-- Announcements
CREATE POLICY "Authenticated users can read announcements" ON public.announcements AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Superadmins can delete announcements" ON public.announcements AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can insert announcements" ON public.announcements AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can update announcements" ON public.announcements AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'superadmin'::app_role)) WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

-- Chapters
CREATE POLICY "Authenticated users can read chapters" ON public.chapters AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and UXSC can insert chapters" ON public.chapters AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can update chapters" ON public.chapters AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))) WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can delete chapters" ON public.chapters AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

-- Custom Metrics (Desirability, Ops Impact, Others, Usability)
CREATE POLICY "Authenticated users can read desirability metrics" ON public.custom_metrics_desirability AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert desirability metrics" ON public.custom_metrics_desirability AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update desirability metrics" ON public.custom_metrics_desirability AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete desirability metrics" ON public.custom_metrics_desirability AS PERMISSIVE FOR DELETE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read ops_impact metrics" ON public.custom_metrics_ops_impact AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert ops_impact metrics" ON public.custom_metrics_ops_impact AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update ops_impact metrics" ON public.custom_metrics_ops_impact AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete ops_impact metrics" ON public.custom_metrics_ops_impact AS PERMISSIVE FOR DELETE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read custom_metrics_others" ON public.custom_metrics_others AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert custom_metrics_others" ON public.custom_metrics_others AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update custom_metrics_others" ON public.custom_metrics_others AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete custom_metrics_others" ON public.custom_metrics_others AS PERMISSIVE FOR DELETE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read usability metrics" ON public.custom_metrics_usability AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert usability metrics" ON public.custom_metrics_usability AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update usability metrics" ON public.custom_metrics_usability AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete usability metrics" ON public.custom_metrics_usability AS PERMISSIVE FOR DELETE TO authenticated USING (true);

-- Custom Question Templates
CREATE POLICY "Authenticated users can read custom question templates" ON public.custom_question_templates AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and UXSC can insert templates" ON public.custom_question_templates AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can update templates" ON public.custom_question_templates AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))) WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can delete templates" ON public.custom_question_templates AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

-- Email Configurations & History
CREATE POLICY "Superadmins can read configs" ON public.email_notification_configs AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can insert configs" ON public.email_notification_configs AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can update configs" ON public.email_notification_configs AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'superadmin'::app_role)) WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can delete configs" ON public.email_notification_configs AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Superadmins can read history" ON public.email_send_history AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can insert history" ON public.email_send_history AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

-- Email Verifications
CREATE POLICY "Users can create own verification" ON public.email_verifications AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Users can view own verification" ON public.email_verifications AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Users can update own verification" ON public.email_verifications AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() = user_id));

-- Feedback Submissions
CREATE POLICY "Anyone can submit feedback" ON public.feedback_submissions AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Superadmins can read feedback" ON public.feedback_submissions AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'superadmin'::app_role));

-- Help Articles
CREATE POLICY "Anyone can read published articles" ON public.help_articles AS PERMISSIVE FOR SELECT TO authenticated USING ((is_published = true));
CREATE POLICY "Superadmins can manage all articles" ON public.help_articles AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'superadmin'::app_role)) WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

-- Key Results & Objectives
CREATE POLICY "Authenticated users can read key results" ON public.key_results AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert key results" ON public.key_results AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update key results" ON public.key_results AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete key results" ON public.key_results AS PERMISSIVE FOR DELETE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read objectives" ON public.objectives AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert objectives" ON public.objectives AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update objectives" ON public.objectives AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete objectives" ON public.objectives AS PERMISSIVE FOR DELETE TO authenticated USING (true);

-- MC Watchlist
CREATE POLICY "Users can view their own watchlist" ON public.mc_project_watchlist AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Users can add to their own watchlist" ON public.mc_project_watchlist AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Users can remove from their own watchlist" ON public.mc_project_watchlist AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() = user_id));

-- Nominal Roll (Staff Directory)
CREATE POLICY "Authenticated users can read active nominal roll" ON public.nominal_roll AS PERMISSIVE FOR SELECT TO authenticated USING ((is_archived = false));
CREATE POLICY "Admins and UXSC can read all nominal roll" ON public.nominal_roll AS PERMISSIVE FOR SELECT TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can insert nominal roll" ON public.nominal_roll AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can update nominal roll" ON public.nominal_roll AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))) WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can delete nominal roll" ON public.nominal_roll AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

-- Portfolios & Programmes
CREATE POLICY "Authenticated users can read portfolios" ON public.portfolios AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and UXSC can insert portfolios" ON public.portfolios AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can update portfolios" ON public.portfolios AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))) WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can delete portfolios" ON public.portfolios AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

CREATE POLICY "Authenticated users can read programmes" ON public.programmes AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and UXSC can insert programmes" ON public.programmes AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can update programmes" ON public.programmes AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))) WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can delete programmes" ON public.programmes AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

-- Profiles
CREATE POLICY "Profiles are viewable by authenticated users" ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can insert their own profile" ON public.profiles AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = id));
CREATE POLICY "Users can update their own profile" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() = id)) WITH CHECK ((auth.uid() = id));
CREATE POLICY "Admins can update any profile" ON public.profiles AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))) WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

-- Projects & Team Members
CREATE POLICY "Projects are viewable by authenticated users" ON public.projects AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and UXSC can insert projects" ON public.projects AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins, UXSC, and team members can update projects" ON public.projects AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role) OR is_project_member(auth.uid(), id))) WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role) OR is_project_member(auth.uid(), id)));
CREATE POLICY "Admins and UXSC can delete projects" ON public.projects AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

CREATE POLICY "Authenticated users can read team members" ON public.project_team_members AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and UXSC can insert team members" ON public.project_team_members AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can update team members" ON public.project_team_members AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))) WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can delete team members" ON public.project_team_members AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

-- Project Shared Viewers
CREATE POLICY "Authenticated users can view shared viewers" ON public.project_shared_viewers AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Project team and admins can manage shared viewers" ON public.project_shared_viewers AS PERMISSIVE FOR ALL TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role) OR is_project_member(auth.uid(), project_id))) WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role) OR is_project_member(auth.uid(), project_id)));

-- Pulse Check Flags & Scorecards
CREATE POLICY "Authenticated users can read pulse flags" ON public.pulse_check_flags AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert pulse flags" ON public.pulse_check_flags AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update pulse flags" ON public.pulse_check_flags AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete pulse flags" ON public.pulse_check_flags AS PERMISSIVE FOR DELETE TO authenticated USING (true);

CREATE POLICY "Authenticated users can read scorecards" ON public.scorecards AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert scorecards" ON public.scorecards AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update scorecards" ON public.scorecards AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete scorecards" ON public.scorecards AS PERMISSIVE FOR DELETE TO authenticated USING (true);

-- Surveys & Survey Responses
CREATE POLICY "Surveys are viewable by authenticated users" ON public.surveys AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone can view survey by ID for response submission" ON public.surveys AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Project members and admins can create surveys" ON public.surveys AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role) OR is_project_member(auth.uid(), project_id)));
CREATE POLICY "Project members and admins can update surveys" ON public.surveys AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role) OR is_project_member(auth.uid(), project_id))) WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role) OR is_project_member(auth.uid(), project_id)));
CREATE POLICY "Admins and UXSC can delete surveys" ON public.surveys AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

CREATE POLICY "Survey responses are viewable by authenticated users" ON public.survey_responses AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anyone can submit survey responses" ON public.survey_responses AS PERMISSIVE FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Admins and UXSC can update survey responses" ON public.survey_responses AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can delete survey responses" ON public.survey_responses AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));

-- Survey Metrics
CREATE POLICY "Survey metrics are viewable by authenticated users" ON public.survey_metrics AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert survey metrics" ON public.survey_metrics AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Authenticated users can update survey metrics" ON public.survey_metrics AS PERMISSIVE FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Authenticated users can delete survey metrics" ON public.survey_metrics AS PERMISSIVE FOR DELETE TO authenticated USING (true);

-- User Activity Logs
CREATE POLICY "Activity logs are viewable by authenticated users" ON public.user_activity_logs AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users can insert activity logs" ON public.user_activity_logs AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (true);

-- User Roles
CREATE POLICY "User roles are viewable by authenticated users" ON public.user_roles AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Only superadmins can manage user roles" ON public.user_roles AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'superadmin'::app_role)) WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

-- Vendor UX Team
CREATE POLICY "Authenticated users can read vendor ux team" ON public.vendor_ux_team AS PERMISSIVE FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins and UXSC can insert vendor ux team" ON public.vendor_ux_team AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can update vendor ux team" ON public.vendor_ux_team AS PERMISSIVE FOR UPDATE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role))) WITH CHECK ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
CREATE POLICY "Admins and UXSC can delete vendor ux team" ON public.vendor_ux_team AS PERMISSIVE FOR DELETE TO authenticated USING ((has_role(auth.uid(), 'superadmin'::app_role) OR has_role(auth.uid(), 'uxsc'::app_role)));
