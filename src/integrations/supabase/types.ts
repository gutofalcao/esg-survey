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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_usage_logs: {
        Row: {
          completed_at: string | null
          created_at: string
          error_code: string | null
          estimated_cost_usd: number | null
          function_name: string
          id: string
          input_chars: number | null
          model: string | null
          organization_id: string
          status: string
          tokens_in: number | null
          tokens_out: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          estimated_cost_usd?: number | null
          function_name: string
          id?: string
          input_chars?: number | null
          model?: string | null
          organization_id: string
          status?: string
          tokens_in?: number | null
          tokens_out?: number | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          error_code?: string | null
          estimated_cost_usd?: number | null
          function_name?: string
          id?: string
          input_chars?: number | null
          model?: string | null
          organization_id?: string
          status?: string
          tokens_in?: number | null
          tokens_out?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_logs_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_email: string | null
          actor_id: string | null
          created_at: string
          details: NonNullable<Json>
          id: string
          organization_id: string | null
          target_id: string | null
          target_label: string | null
          target_type: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          organization_id?: string | null
          target_id?: string | null
          target_label?: string | null
          target_type: string
        }
        Update: {
          action?: string
          actor_email?: string | null
          actor_id?: string | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          organization_id?: string | null
          target_id?: string | null
          target_label?: string | null
          target_type?: string
        }
        Relationships: []
      }
      emission_sources: {
        Row: {
          category_id: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          description: string
          emission_factor: number
          emission_factor_unit: string
          gas: string
          gwp: number
          id: string
          input_unit: string
          is_biomass: boolean
          methodology: string
          monitoring_frequency: string
          organization_id: string
          scope: number
          source: string
          updated_at: string
          years: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string
          emission_factor?: number
          emission_factor_unit?: string
          gas?: string
          gwp?: number
          id?: string
          input_unit?: string
          is_biomass?: boolean
          methodology?: string
          monitoring_frequency?: string
          organization_id: string
          scope: number
          source: string
          updated_at?: string
          years?: NonNullable<Json>
        }
        Update: {
          category_id?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string
          emission_factor?: number
          emission_factor_unit?: string
          gas?: string
          gwp?: number
          id?: string
          input_unit?: string
          is_biomass?: boolean
          methodology?: string
          monitoring_frequency?: string
          organization_id?: string
          scope?: number
          source?: string
          updated_at?: string
          years?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "fk_emission_sources_org"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_acceptances: {
        Row: {
          accepted_at: string
          document_type: string
          id: string
          legal_version: string
          source: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          document_type: string
          id?: string
          legal_version: string
          source?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          document_type?: string
          id?: string
          legal_version?: string
          source?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      monthly_targets: {
        Row: {
          created_at: string
          id: string
          month: number
          organization_id: string
          scope: number | null
          target_tco2e: number
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month: number
          organization_id: string
          scope?: number | null
          target_tco2e?: number
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          id?: string
          month?: number
          organization_id?: string
          scope?: number | null
          target_tco2e?: number
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "monthly_targets_org_fk"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_invitations: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          organization_id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["org_role"]
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["org_role"]
          token?: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          organization_id?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["org_role"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_invitations_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          role: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          role?: Database["public"]["Enums"]["org_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          base_year: number
          cnpj: string
          consolidation_approach: string
          created_at: string
          created_by: string | null
          deleted_at: string | null
          deleted_by: string | null
          id: string
          inventory_years: NonNullable<Json>
          logo_path: string | null
          name: string
          responsible_email: string
          responsible_person: string
          sector: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_year?: number
          cnpj?: string
          consolidation_approach?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          inventory_years?: NonNullable<Json>
          logo_path?: string | null
          name?: string
          responsible_email?: string
          responsible_person?: string
          sector?: string
          updated_at?: string
        }
        Update: {
          base_year?: number
          cnpj?: string
          consolidation_approach?: string
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          inventory_years?: NonNullable<Json>
          logo_path?: string | null
          name?: string
          responsible_email?: string
          responsible_person?: string
          sector?: string
          updated_at?: string
        }
        Relationships: []
      }
      period_entries: {
        Row: {
          activity_value: number
          closed_at: string | null
          closed_by: string | null
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          emission_kgco2e: number
          id: string
          notes: string
          organization_id: string
          period_index: number
          period_type: string
          reviewed_at: string | null
          reviewed_by: string | null
          source_id: string
          status: string
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          activity_value?: number
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          emission_kgco2e?: number
          id?: string
          notes?: string
          organization_id: string
          period_index: number
          period_type?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_id: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          year: number
        }
        Update: {
          activity_value?: number
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          emission_kgco2e?: number
          id?: string
          notes?: string
          organization_id?: string
          period_index?: number
          period_type?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_id?: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "period_entries_org_fk"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "period_entries_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "emission_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      production_data: {
        Row: {
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          description: string
          id: string
          organization_id: string
          unit: string
          updated_at: string
          volume: number
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string
          id?: string
          organization_id: string
          unit?: string
          updated_at?: string
          volume?: number
          year: number
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string
          id?: string
          organization_id?: string
          unit?: string
          updated_at?: string
          volume?: number
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_production_data_org"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      reduction_actions: {
        Row: {
          category_id: string
          created_at: string
          deadline: string
          deleted_at: string | null
          deleted_by: string | null
          description: string
          estimated_reduction: number
          id: string
          investment_brl: number
          organization_id: string
          responsible: string
          scope: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          deadline?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string
          estimated_reduction?: number
          id?: string
          investment_brl?: number
          organization_id: string
          responsible?: string
          scope: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category_id?: string
          created_at?: string
          deadline?: string
          deleted_at?: string | null
          deleted_by?: string | null
          description?: string
          estimated_reduction?: number
          id?: string
          investment_brl?: number
          organization_id?: string
          responsible?: string
          scope?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_reduction_actions_org"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      reduction_targets: {
        Row: {
          base_year: number
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          id: string
          intensity_metric: string | null
          organization_id: string
          reduction_percent: number
          scope: number
          target_year: number
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_year: number
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          intensity_metric?: string | null
          organization_id: string
          reduction_percent: number
          scope: number
          target_year: number
          type?: string
          updated_at?: string
        }
        Update: {
          base_year?: number
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          intensity_metric?: string | null
          organization_id?: string
          reduction_percent?: number
          scope?: number
          target_year?: number
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_reduction_targets_org"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      ref_emission_factors: {
        Row: {
          category: string
          ch4_ef: number
          co2_biogenic: number | null
          co2_ef: number
          created_at: string
          density: number | null
          id: string
          is_active: boolean
          key: string
          n2o_ef: number
          name: string
          notes: string
          source: string
          unit: string
          updated_at: string
          valid_from: string | null
          version: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          ch4_ef?: number
          co2_biogenic?: number | null
          co2_ef?: number
          created_at?: string
          density?: number | null
          id?: string
          is_active?: boolean
          key: string
          n2o_ef?: number
          name: string
          notes?: string
          source?: string
          unit: string
          updated_at?: string
          valid_from?: string | null
          version?: string
        }
        Update: {
          category?: string
          ch4_ef?: number
          co2_biogenic?: number | null
          co2_ef?: number
          created_at?: string
          density?: number | null
          id?: string
          is_active?: boolean
          key?: string
          n2o_ef?: number
          name?: string
          notes?: string
          source?: string
          unit?: string
          updated_at?: string
          valid_from?: string | null
          version?: string
        }
        Relationships: []
      }
      ref_grid_factors: {
        Row: {
          created_at: string
          factor_tco2_mwh: number
          id: string
          is_active: boolean
          notes: string
          source: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          factor_tco2_mwh: number
          id?: string
          is_active?: boolean
          notes?: string
          source?: string
          updated_at?: string
          year: number
        }
        Update: {
          created_at?: string
          factor_tco2_mwh?: number
          id?: string
          is_active?: boolean
          notes?: string
          source?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      ref_gwp_values: {
        Row: {
          created_at: string
          gas: string
          gwp: number
          id: string
          is_active: boolean
          notes: string
          reference_set: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gas: string
          gwp: number
          id?: string
          is_active?: boolean
          notes?: string
          reference_set?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          gas?: string
          gwp?: number
          id?: string
          is_active?: boolean
          notes?: string
          reference_set?: string
          updated_at?: string
        }
        Relationships: []
      }
      ref_methodology_sources: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          name: string
          notes: string
          published_at: string | null
          publisher: string
          updated_at: string
          url: string
          version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          notes?: string
          published_at?: string | null
          publisher?: string
          updated_at?: string
          url?: string
          version?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          notes?: string
          published_at?: string | null
          publisher?: string
          updated_at?: string
          url?: string
          version?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verification_certificates: {
        Row: {
          certificate_type: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          expiry_date: string | null
          file_name: string
          file_path: string
          id: string
          issue_date: string | null
          issuing_body: string
          notes: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          certificate_type?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          expiry_date?: string | null
          file_name: string
          file_path: string
          id?: string
          issue_date?: string | null
          issuing_body?: string
          notes?: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          certificate_type?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          expiry_date?: string | null
          file_name?: string
          file_path?: string
          id?: string
          issue_date?: string | null
          issuing_body?: string
          notes?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_verification_certs_org"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_invitation: { Args: { _token: string }; Returns: string }
      can_manage_org: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      can_write_org: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      cancel_organization: { Args: { _org_id: string }; Returns: undefined }
      finalize_ai_usage: {
        Args: {
          _error_code?: string
          _estimated_cost_usd?: number
          _log_id: string
          _status: string
          _tokens_in?: number
          _tokens_out?: number
        }
        Returns: undefined
      }
      has_accepted_legal_version: {
        Args: { _legal_version: string }
        Returns: boolean
      }
      has_app_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invitation_company_name: { Args: { _token: string }; Returns: string }
      is_org_member: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_organization_active: { Args: { _org_id: string }; Returns: boolean }
      is_organization_active_or_super_admin: {
        Args: { _org_id: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      org_role_of: {
        Args: { _org_id: string; _user_id: string }
        Returns: Database["public"]["Enums"]["org_role"]
      }
      organization_member_emails: {
        Args: { _org_id: string }
        Returns: {
          email: string
          user_id: string
        }[]
      }
      record_legal_acceptance: {
        Args: {
          _documents?: string[]
          _legal_version: string
          _source?: string
          _user_agent?: string
        }
        Returns: undefined
      }
      reserve_ai_usage: {
        Args: {
          _cooldown_seconds?: number
          _function_name: string
          _hourly_limit?: number
          _input_chars?: number
          _model?: string
          _monthly_limit?: number
          _org_id: string
        }
        Returns: string
      }
    }
    Enums: {
      app_role: "super_admin"
      org_role: "owner" | "admin" | "editor" | "viewer"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      app_role: ["super_admin"],
      org_role: ["owner", "admin", "editor", "viewer"],
    },
  },
} as const
