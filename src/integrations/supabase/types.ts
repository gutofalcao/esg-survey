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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      company_info: {
        Row: {
          base_year: number
          cnpj: string
          consolidation_approach: string
          created_at: string
          id: string
          inventory_years: Json
          name: string
          responsible_email: string
          responsible_person: string
          sector: string
          updated_at: string
        }
        Insert: {
          base_year?: number
          cnpj?: string
          consolidation_approach?: string
          created_at?: string
          id?: string
          inventory_years?: Json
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
          id?: string
          inventory_years?: Json
          name?: string
          responsible_email?: string
          responsible_person?: string
          sector?: string
          updated_at?: string
        }
        Relationships: []
      }
      emission_sources: {
        Row: {
          category_id: string
          created_at: string
          description: string
          emission_factor: number
          emission_factor_unit: string
          gas: string
          gwp: number
          id: string
          input_unit: string
          is_biomass: boolean
          methodology: string
          scope: number
          source: string
          updated_at: string
          years: Json
        }
        Insert: {
          category_id: string
          created_at?: string
          description?: string
          emission_factor?: number
          emission_factor_unit?: string
          gas?: string
          gwp?: number
          id?: string
          input_unit?: string
          is_biomass?: boolean
          methodology?: string
          scope: number
          source: string
          updated_at?: string
          years?: Json
        }
        Update: {
          category_id?: string
          created_at?: string
          description?: string
          emission_factor?: number
          emission_factor_unit?: string
          gas?: string
          gwp?: number
          id?: string
          input_unit?: string
          is_biomass?: boolean
          methodology?: string
          scope?: number
          source?: string
          updated_at?: string
          years?: Json
        }
        Relationships: []
      }
      production_data: {
        Row: {
          created_at: string
          description: string
          id: string
          unit: string
          updated_at: string
          volume: number
          year: number
        }
        Insert: {
          created_at?: string
          description?: string
          id?: string
          unit?: string
          updated_at?: string
          volume?: number
          year: number
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          unit?: string
          updated_at?: string
          volume?: number
          year?: number
        }
        Relationships: []
      }
      reduction_actions: {
        Row: {
          category_id: string
          created_at: string
          deadline: string
          description: string
          estimated_reduction: number
          id: string
          investment_brl: number
          responsible: string
          scope: number
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          category_id: string
          created_at?: string
          deadline?: string
          description?: string
          estimated_reduction?: number
          id?: string
          investment_brl?: number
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
          description?: string
          estimated_reduction?: number
          id?: string
          investment_brl?: number
          responsible?: string
          scope?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      reduction_targets: {
        Row: {
          base_year: number
          created_at: string
          id: string
          intensity_metric: string | null
          reduction_percent: number
          scope: number
          target_year: number
          type: string
          updated_at: string
        }
        Insert: {
          base_year: number
          created_at?: string
          id?: string
          intensity_metric?: string | null
          reduction_percent: number
          scope: number
          target_year: number
          type?: string
          updated_at?: string
        }
        Update: {
          base_year?: number
          created_at?: string
          id?: string
          intensity_metric?: string | null
          reduction_percent?: number
          scope?: number
          target_year?: number
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      verification_certificates: {
        Row: {
          certificate_type: string
          created_at: string
          expiry_date: string | null
          file_name: string
          file_path: string
          id: string
          issue_date: string | null
          issuing_body: string
          notes: string
          updated_at: string
        }
        Insert: {
          certificate_type?: string
          created_at?: string
          expiry_date?: string | null
          file_name: string
          file_path: string
          id?: string
          issue_date?: string | null
          issuing_body?: string
          notes?: string
          updated_at?: string
        }
        Update: {
          certificate_type?: string
          created_at?: string
          expiry_date?: string | null
          file_name?: string
          file_path?: string
          id?: string
          issue_date?: string | null
          issuing_body?: string
          notes?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
