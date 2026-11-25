export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      allowed_email_domains: {
        Row: {
          allowed_roles: string[]
          created_at: string
          description: string | null
          domain: string
          id: string
        }
        Insert: {
          allowed_roles?: string[]
          created_at?: string
          description?: string | null
          domain: string
          id?: string
        }
        Update: {
          allowed_roles?: string[]
          created_at?: string
          description?: string | null
          domain?: string
          id?: string
        }
        Relationships: []
      }
      announcements: {
        Row: {
          category: string
          content: string
          created_at: string
          id: string
          image_url: string | null
          is_published: boolean
          metadata: Json | null
          published_at: string | null
          target_user_id: string | null
          target_user_name: string | null
          title: string
          updated_at: string
          visibility: string[]
        }
        Insert: {
          category?: string
          content: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_published?: boolean
          metadata?: Json | null
          published_at?: string | null
          target_user_id?: string | null
          target_user_name?: string | null
          title: string
          updated_at?: string
          visibility?: string[]
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_published?: boolean
          metadata?: Json | null
          published_at?: string | null
          target_user_id?: string | null
          target_user_name?: string | null
          title?: string
          updated_at?: string
          visibility?: string[]
        }
        Relationships: []
      }
      chapters: {
        Row: {
          id: string
          name: string
        }
        Insert: {
          id: string
          name: string
        }
        Update: {
          id?: string
          name?: string
        }
        Relationships: []
      }
      custom_metrics_desirability: {
        Row: {
          category: string
          created_at: string
          id: string
          project_id: string
          testing_type: string | null
          value: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          project_id: string
          testing_type?: string | null
          value: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          project_id?: string
          testing_type?: string | null
          value?: string
        }
        Relationships: []
      }
      custom_metrics_ops_impact: {
        Row: {
          category: string
          created_at: string
          id: string
          last_validated_date: string | null
          project_id: string
          testing_type: string | null
          validated: boolean | null
          value: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          last_validated_date?: string | null
          project_id: string
          testing_type?: string | null
          validated?: boolean | null
          value: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          last_validated_date?: string | null
          project_id?: string
          testing_type?: string | null
          validated?: boolean | null
          value?: string
        }
        Relationships: []
      }
      custom_metrics_others: {
        Row: {
          category: string
          created_at: string
          id: string
          project_id: string
          testing_type: string | null
          value: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          project_id: string
          testing_type?: string | null
          value: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          project_id?: string
          testing_type?: string | null
          value?: string
        }
        Relationships: []
      }
      custom_metrics_usability: {
        Row: {
          category: string
          created_at: string
          id: string
          project_id: string
          testing_type: string | null
          value: string
        }
        Insert: {
          category: string
          created_at?: string
          id?: string
          project_id: string
          testing_type?: string | null
          value: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          project_id?: string
          testing_type?: string | null
          value?: string
        }
        Relationships: []
      }
      custom_question_templates: {
        Row: {
          created_at: string | null
          high_label: string | null
          id: string
          low_label: string | null
          metric_type: string
          metrics: string
          scale: number | null
          text: string
          type: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          high_label?: string | null
          id?: string
          low_label?: string | null
          metric_type: string
          metrics: string
          scale?: number | null
          text: string
          type: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          high_label?: string | null
          id?: string
          low_label?: string | null
          metric_type?: string
          metrics?: string
          scale?: number | null
          text?: string
          type?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      email_notification_configs: {
        Row: {
          additional_emails: string[] | null
          created_at: string
          created_by: string | null
          custom_prompt: string | null
          description: string | null
          email_type: string
          frequency: string
          id: string
          is_active: boolean
          last_sent_at: string | null
          recipients: string
          schedule_day_of_week: number | null
          schedule_week: number | null
          title: string
          updated_at: string
        }
        Insert: {
          additional_emails?: string[] | null
          created_at?: string
          created_by?: string | null
          custom_prompt?: string | null
          description?: string | null
          email_type: string
          frequency: string
          id?: string
          is_active?: boolean
          last_sent_at?: string | null
          recipients: string
          schedule_day_of_week?: number | null
          schedule_week?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          additional_emails?: string[] | null
          created_at?: string
          created_by?: string | null
          custom_prompt?: string | null
          description?: string | null
          email_type?: string
          frequency?: string
          id?: string
          is_active?: boolean
          last_sent_at?: string | null
          recipients?: string
          schedule_day_of_week?: number | null
          schedule_week?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      email_send_history: {
        Row: {
          config_id: string
          details: Json | null
          email_content: string | null
          id: string
          recipient_list: string[] | null
          recipients_count: number
          sent_at: string
          sent_by: string | null
          status: string
        }
        Insert: {
          config_id: string
          details?: Json | null
          email_content?: string | null
          id?: string
          recipient_list?: string[] | null
          recipients_count?: number
          sent_at?: string
          sent_by?: string | null
          status: string
        }
        Update: {
          config_id?: string
          details?: Json | null
          email_content?: string | null
          id?: string
          recipient_list?: string[] | null
          recipients_count?: number
          sent_at?: string
          sent_by?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_send_history_config_id_fkey"
            columns: ["config_id"]
            isOneToOne: false
            referencedRelation: "email_notification_configs"
            referencedColumns: ["id"]
          },
        ]
      }
      email_verifications: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          otp_code: string
          user_id: string
          verification_email: string
          verified: boolean
        }
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          otp_code: string
          user_id: string
          verification_email: string
          verified?: boolean
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          otp_code?: string
          user_id?: string
          verification_email?: string
          verified?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "email_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      feedback_submissions: {
        Row: {
          bug_context: string | null
          category: string
          contact_info: string
          created_at: string
          description: string
          id: string
          screenshot_urls: string[] | null
          submitted_by: string | null
        }
        Insert: {
          bug_context?: string | null
          category: string
          contact_info: string
          created_at?: string
          description: string
          id?: string
          screenshot_urls?: string[] | null
          submitted_by?: string | null
        }
        Update: {
          bug_context?: string | null
          category?: string
          contact_info?: string
          created_at?: string
          description?: string
          id?: string
          screenshot_urls?: string[] | null
          submitted_by?: string | null
        }
        Relationships: []
      }
      help_articles: {
        Row: {
          category: string
          content: string
          cover_image_url: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_published: boolean
          line_spacing: string
          order_index: number
          parent_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          category?: string
          content: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_published?: boolean
          line_spacing?: string
          order_index?: number
          parent_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          content?: string
          cover_image_url?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_published?: boolean
          line_spacing?: string
          order_index?: number
          parent_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "help_articles_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "help_articles"
            referencedColumns: ["id"]
          },
        ]
      }
      key_results: {
        Row: {
          confidence: Database["public"]["Enums"]["confidence_level"]
          created_at: string
          due_date: string | null
          id: string
          objective_id: string
          owner_id: string | null
          status: Database["public"]["Enums"]["okr_status"]
          title: string
          updated_at: string
        }
        Insert: {
          confidence?: Database["public"]["Enums"]["confidence_level"]
          created_at?: string
          due_date?: string | null
          id?: string
          objective_id: string
          owner_id?: string | null
          status?: Database["public"]["Enums"]["okr_status"]
          title: string
          updated_at?: string
        }
        Update: {
          confidence?: Database["public"]["Enums"]["confidence_level"]
          created_at?: string
          due_date?: string | null
          id?: string
          objective_id?: string
          owner_id?: string | null
          status?: Database["public"]["Enums"]["okr_status"]
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "key_results_objective_id_fkey"
            columns: ["objective_id"]
            isOneToOne: false
            referencedRelation: "objectives"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "key_results_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "nominal_roll"
            referencedColumns: ["id"]
          },
        ]
      }
      mc_project_watchlist: {
        Row: {
          created_at: string
          id: string
          project_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          project_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string
          user_id?: string
        }
        Relationships: []
      }
      nominal_roll: {
        Row: {
          appointment: string
          chapter: string
          created_at: string
          email_address: string | null
          id: string
          is_archived: boolean
          name: string
          role: string
          staff_type: string
          uxsc: boolean
        }
        Insert: {
          appointment: string
          chapter: string
          created_at?: string
          email_address?: string | null
          id?: string
          is_archived?: boolean
          name: string
          role: string
          staff_type?: string
          uxsc?: boolean
        }
        Update: {
          appointment?: string
          chapter?: string
          created_at?: string
          email_address?: string | null
          id?: string
          is_archived?: boolean
          name?: string
          role?: string
          staff_type?: string
          uxsc?: boolean
        }
        Relationships: []
      }
      objectives: {
        Row: {
          confidence: Database["public"]["Enums"]["confidence_level"] | null
          created_at: string
          custom_metrics: Json | null
          description: string | null
          due_date: string | null
          id: string
          last_tested: string | null
          owner_id: string | null
          project_id: string
          status: Database["public"]["Enums"]["okr_status"] | null
          test_sessions: number | null
          title: string
          updated_at: string
          users_engaged: number | null
        }
        Insert: {
          confidence?: Database["public"]["Enums"]["confidence_level"] | null
          created_at?: string
          custom_metrics?: Json | null
          description?: string | null
          due_date?: string | null
          id?: string
          last_tested?: string | null
          owner_id?: string | null
          project_id: string
          status?: Database["public"]["Enums"]["okr_status"] | null
          test_sessions?: number | null
          title: string
          updated_at?: string
          users_engaged?: number | null
        }
        Update: {
          confidence?: Database["public"]["Enums"]["confidence_level"] | null
          created_at?: string
          custom_metrics?: Json | null
          description?: string | null
          due_date?: string | null
          id?: string
          last_tested?: string | null
          owner_id?: string | null
          project_id?: string
          status?: Database["public"]["Enums"]["okr_status"] | null
          test_sessions?: number | null
          title?: string
          updated_at?: string
          users_engaged?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "objectives_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "nominal_roll"
            referencedColumns: ["id"]
          },
        ]
      }
      portfolios: {
        Row: {
          chapter_id: string
          created_at: string | null
          id: string
          name: string
          updated_at: string | null
        }
        Insert: {
          chapter_id: string
          created_at?: string | null
          id?: string
          name: string
          updated_at?: string | null
        }
        Update: {
          chapter_id?: string
          created_at?: string | null
          id?: string
          name?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "portfolios_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string | null
          email_verified: boolean
          has_seen_tour: boolean | null
          id: string
          onboarding_appointment: string | null
          onboarding_chapter: string | null
          onboarding_completed: boolean
          onboarding_pc: string | null
          onboarding_project: string[] | null
          onboarding_role: string | null
          updated_at: string
          user_type: Database["public"]["Enums"]["user_type"] | null
          work_email: string | null
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          email_verified?: boolean
          has_seen_tour?: boolean | null
          id: string
          onboarding_appointment?: string | null
          onboarding_chapter?: string | null
          onboarding_completed?: boolean
          onboarding_pc?: string | null
          onboarding_project?: string[] | null
          onboarding_role?: string | null
          updated_at?: string
          user_type?: Database["public"]["Enums"]["user_type"] | null
          work_email?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          email_verified?: boolean
          has_seen_tour?: boolean | null
          id?: string
          onboarding_appointment?: string | null
          onboarding_chapter?: string | null
          onboarding_completed?: boolean
          onboarding_pc?: string | null
          onboarding_project?: string[] | null
          onboarding_role?: string | null
          updated_at?: string
          user_type?: Database["public"]["Enums"]["user_type"] | null
          work_email?: string | null
        }
        Relationships: []
      }
      programmes: {
        Row: {
          chapter_name: string | null
          created_at: string | null
          id: string
          name: string
          portfolio_id: string
          updated_at: string | null
        }
        Insert: {
          chapter_name?: string | null
          created_at?: string | null
          id?: string
          name: string
          portfolio_id: string
          updated_at?: string | null
        }
        Update: {
          chapter_name?: string | null
          created_at?: string | null
          id?: string
          name?: string
          portfolio_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "programmes_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
        ]
      }
      project_shared_viewers: {
        Row: {
          created_at: string
          id: string
          nominal_roll_id: string
          project_id: string
          shared_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          nominal_roll_id: string
          project_id: string
          shared_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          nominal_roll_id?: string
          project_id?: string
          shared_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_shared_viewers_nominal_roll_id_fkey"
            columns: ["nominal_roll_id"]
            isOneToOne: false
            referencedRelation: "nominal_roll"
            referencedColumns: ["id"]
          },
        ]
      }
      project_team_members: {
        Row: {
          created_at: string
          id: string
          project_id: string
          project_name: string | null
          team_member_id: string
          team_member_name: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          project_id: string
          project_name?: string | null
          team_member_id: string
          team_member_name?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string
          project_name?: string | null
          team_member_id?: string
          team_member_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "project_team_members_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "project_team_members_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: false
            referencedRelation: "nominal_roll"
            referencedColumns: ["id"]
          },
        ]
      }
      projects: {
        Row: {
          chapter_id: string
          created_at: string
          id: string
          is_archived: boolean
          name: string
          portfolio_id: string | null
          portfolio_name: string | null
          programme_id: string | null
          programme_name: string | null
          project_status: string
          project_type: string
          pulse_below_target_remarks: string | null
          pulse_hold_date: string | null
          pulse_hold_reason: string | null
          support_modality: string[] | null
          vendor_ux_team_size: number | null
        }
        Insert: {
          chapter_id: string
          created_at?: string
          id: string
          is_archived?: boolean
          name: string
          portfolio_id?: string | null
          portfolio_name?: string | null
          programme_id?: string | null
          programme_name?: string | null
          project_status?: string
          project_type?: string
          pulse_below_target_remarks?: string | null
          pulse_hold_date?: string | null
          pulse_hold_reason?: string | null
          support_modality?: string[] | null
          vendor_ux_team_size?: number | null
        }
        Update: {
          chapter_id?: string
          created_at?: string
          id?: string
          is_archived?: boolean
          name?: string
          portfolio_id?: string | null
          portfolio_name?: string | null
          programme_id?: string | null
          programme_name?: string | null
          project_status?: string
          project_type?: string
          pulse_below_target_remarks?: string | null
          pulse_hold_date?: string | null
          pulse_hold_reason?: string | null
          support_modality?: string[] | null
          vendor_ux_team_size?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "projects_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
        ]
      }
      pulse_check_flags: {
        Row: {
          created_at: string
          flag_type: string
          flagged_at: string
          id: string
          notification_sent_at: string | null
          project_id: string
          sent_to: string[] | null
          test_type: string
        }
        Insert: {
          created_at?: string
          flag_type: string
          flagged_at?: string
          id?: string
          notification_sent_at?: string | null
          project_id: string
          sent_to?: string[] | null
          test_type: string
        }
        Update: {
          created_at?: string
          flag_type?: string
          flagged_at?: string
          id?: string
          notification_sent_at?: string | null
          project_id?: string
          sent_to?: string[] | null
          test_type?: string
        }
        Relationships: []
      }
      scorecards: {
        Row: {
          created_at: string
          custom_metrics: Json | null
          description: string | null
          id: string
          last_tested: string | null
          project_id: string
          test_sessions: number | null
          title: string
          updated_at: string
          users_engaged: number | null
        }
        Insert: {
          created_at?: string
          custom_metrics?: Json | null
          description?: string | null
          id?: string
          last_tested?: string | null
          project_id: string
          test_sessions?: number | null
          title: string
          updated_at?: string
          users_engaged?: number | null
        }
        Update: {
          created_at?: string
          custom_metrics?: Json | null
          description?: string | null
          id?: string
          last_tested?: string | null
          project_id?: string
          test_sessions?: number | null
          title?: string
          updated_at?: string
          users_engaged?: number | null
        }
        Relationships: []
      }
      survey_metrics: {
        Row: {
          chapter_name: string | null
          created_at: string
          csat: number | null
          "CSAT Index": number | null
          csat_index: number | null
          csat_score: number | null
          ease_of_use: number | null
          id: string
          look_and_feel: number | null
          new_csat_index: number | null
          performance: number | null
          portfolio_id: string | null
          portfolio_name: string | null
          programme_id: string | null
          programme_name: string | null
          project_name: string | null
          "Projected SUS": number | null
          response_count: number
          survey_id: string
          SUS: number | null
          sus_score: number | null
          testing_type: string
          updated_at: string
          user_needs: number | null
        }
        Insert: {
          chapter_name?: string | null
          created_at?: string
          csat?: number | null
          "CSAT Index"?: number | null
          csat_index?: number | null
          csat_score?: number | null
          ease_of_use?: number | null
          id?: string
          look_and_feel?: number | null
          new_csat_index?: number | null
          performance?: number | null
          portfolio_id?: string | null
          portfolio_name?: string | null
          programme_id?: string | null
          programme_name?: string | null
          project_name?: string | null
          "Projected SUS"?: number | null
          response_count?: number
          survey_id: string
          SUS?: number | null
          sus_score?: number | null
          testing_type: string
          updated_at?: string
          user_needs?: number | null
        }
        Update: {
          chapter_name?: string | null
          created_at?: string
          csat?: number | null
          "CSAT Index"?: number | null
          csat_index?: number | null
          csat_score?: number | null
          ease_of_use?: number | null
          id?: string
          look_and_feel?: number | null
          new_csat_index?: number | null
          performance?: number | null
          portfolio_id?: string | null
          portfolio_name?: string | null
          programme_id?: string | null
          programme_name?: string | null
          project_name?: string | null
          "Projected SUS"?: number | null
          response_count?: number
          survey_id?: string
          SUS?: number | null
          sus_score?: number | null
          testing_type?: string
          updated_at?: string
          user_needs?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "survey_metrics_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: true
            referencedRelation: "surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      survey_responses: {
        Row: {
          chapter_name: string | null
          created_at: string
          csat_index: number | null
          id: string
          portfolio_id: string | null
          portfolio_name: string | null
          programme_id: string | null
          programme_name: string | null
          project_name: string | null
          projected_sus: number | null
          remarks: string | null
          response_count: number | null
          responses: Json
          survey_id: string
          sus_score: number | null
          team_remarks: string | null
        }
        Insert: {
          chapter_name?: string | null
          created_at?: string
          csat_index?: number | null
          id?: string
          portfolio_id?: string | null
          portfolio_name?: string | null
          programme_id?: string | null
          programme_name?: string | null
          project_name?: string | null
          projected_sus?: number | null
          remarks?: string | null
          response_count?: number | null
          responses: Json
          survey_id: string
          sus_score?: number | null
          team_remarks?: string | null
        }
        Update: {
          chapter_name?: string | null
          created_at?: string
          csat_index?: number | null
          id?: string
          portfolio_id?: string | null
          portfolio_name?: string | null
          programme_id?: string | null
          programme_name?: string | null
          project_name?: string | null
          projected_sus?: number | null
          remarks?: string | null
          response_count?: number | null
          responses?: Json
          survey_id?: string
          sus_score?: number | null
          team_remarks?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "survey_responses_survey_id_fkey"
            columns: ["survey_id"]
            isOneToOne: false
            referencedRelation: "surveys"
            referencedColumns: ["id"]
          },
        ]
      }
      surveys: {
        Row: {
          additional_questions: Json | null
          chapter_id: string
          chapter_name: string
          created_at: string
          end_date: string
          id: string
          is_visible: boolean
          portfolio_id: string | null
          portfolio_name: string | null
          programme_id: string | null
          programme_name: string | null
          project_id: string
          project_name: string
          remarks: string | null
          start_date: string
          testing_type: string
        }
        Insert: {
          additional_questions?: Json | null
          chapter_id: string
          chapter_name: string
          created_at?: string
          end_date: string
          id?: string
          is_visible?: boolean
          portfolio_id?: string | null
          portfolio_name?: string | null
          programme_id?: string | null
          programme_name?: string | null
          project_id: string
          project_name: string
          remarks?: string | null
          start_date?: string
          testing_type: string
        }
        Update: {
          additional_questions?: Json | null
          chapter_id?: string
          chapter_name?: string
          created_at?: string
          end_date?: string
          id?: string
          is_visible?: boolean
          portfolio_id?: string | null
          portfolio_name?: string | null
          programme_id?: string | null
          programme_name?: string | null
          project_id?: string
          project_name?: string
          remarks?: string | null
          start_date?: string
          testing_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "surveys_portfolio_id_fkey"
            columns: ["portfolio_id"]
            isOneToOne: false
            referencedRelation: "portfolios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "surveys_programme_id_fkey"
            columns: ["programme_id"]
            isOneToOne: false
            referencedRelation: "programmes"
            referencedColumns: ["id"]
          },
        ]
      }
      user_activity_logs: {
        Row: {
          created_at: string
          event_name: string
          event_type: string
          id: string
          metadata: Json | null
          user_id: string
          user_role: string | null
        }
        Insert: {
          created_at?: string
          event_name: string
          event_type: string
          id?: string
          metadata?: Json | null
          user_id: string
          user_role?: string | null
        }
        Update: {
          created_at?: string
          event_name?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          user_id?: string
          user_role?: string | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          display_name: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          display_name?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          display_name?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vendor_ux_team: {
        Row: {
          chapter_id: string | null
          chapter_name: string | null
          created_at: string
          id: string
          project_id: string
          project_name: string | null
          updated_at: string
          vendor_ux_team_size: number
        }
        Insert: {
          chapter_id?: string | null
          chapter_name?: string | null
          created_at?: string
          id?: string
          project_id: string
          project_name?: string | null
          updated_at?: string
          vendor_ux_team_size?: number
        }
        Update: {
          chapter_id?: string | null
          chapter_name?: string | null
          created_at?: string
          id?: string
          project_id?: string
          project_name?: string | null
          updated_at?: string
          vendor_ux_team_size?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calculate_survey_metrics: {
        Args: { survey_id_param: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_project_member: {
        Args: { _project_id: string; _user_id: string }
        Returns: boolean
      }
      update_pulse_below_target_remarks: {
        Args: { _project_id: string; _remarks: string }
        Returns: undefined
      }
      update_pulse_hold_remarks: {
        Args: { _hold_date: string; _hold_reason: string; _project_id: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role:
        | "user_di"
        | "uxsc"
        | "superadmin"
        | "dsta_user"
        | "user_non_di"
        | "user_iwf"
        | "user_vendor"
        | "dhmc"
        | "mc"
      confidence_level: "high" | "medium" | "low"
      okr_status:
        | "on track"
        | "at risk"
        | "paused"
        | "achieved"
        | "dropped"
        | "not met"
      user_type:
        | "di_uxsc"
        | "di_member"
        | "dsta_staff_non_di"
        | "vendor_di"
        | "vendor_non_di"
        | "iwf_di"
        | "vendor"
        | "dhmc"
        | "mc"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "user_di",
        "uxsc",
        "superadmin",
        "dsta_user",
        "user_non_di",
        "user_iwf",
        "user_vendor",
        "dhmc",
        "mc",
      ],
      confidence_level: ["high", "medium", "low"],
      okr_status: [
        "on track",
        "at risk",
        "paused",
        "achieved",
        "dropped",
        "not met",
      ],
      user_type: [
        "di_uxsc",
        "di_member",
        "dsta_staff_non_di",
        "vendor_di",
        "vendor_non_di",
        "iwf_di",
        "vendor",
        "dhmc",
        "mc",
      ],
    },
  },
} as const
