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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      brain_memories: {
        Row: {
          category: string
          content: string
          created_at: string
          deleted_at: string | null
          id: string
          legacy_note_id: string | null
          owner_key: string
          pinned: boolean
          research_session_id: string | null
          source: string
          source_url: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          content: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          legacy_note_id?: string | null
          owner_key: string
          pinned?: boolean
          research_session_id?: string | null
          source?: string
          source_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          category?: string
          content?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          legacy_note_id?: string | null
          owner_key?: string
          pinned?: boolean
          research_session_id?: string | null
          source?: string
          source_url?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brain_memories_research_session_id_fkey"
            columns: ["research_session_id"]
            isOneToOne: false
            referencedRelation: "research_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      brain_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          note: string | null
          owner_key: string
          research_session_id: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          note?: string | null
          owner_key: string
          research_session_id?: string | null
          source?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          note?: string | null
          owner_key?: string
          research_session_id?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "brain_notes_research_session_id_fkey"
            columns: ["research_session_id"]
            isOneToOne: false
            referencedRelation: "research_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_brief_cache: {
        Row: {
          brief_date: string
          category: string
          created_at: string
          id: string
          items: NonNullable<Json>
          status: string
        }
        ComputedFields: never
        Insert: {
          brief_date: string
          category: string
          created_at?: string
          id?: string
          items?: NonNullable<Json>
          status: string
        }
        Update: {
          brief_date?: string
          category?: string
          created_at?: string
          id?: string
          items?: NonNullable<Json>
          status?: string
        }
        Relationships: []
      }
      daily_brief_items: {
        Row: {
          category: string
          created_at: string
          headline_english: string
          headline_hindi: string
          headline_hinglish: string
          id: string
          published_at: string
          reliability_score: number
          source_name: string
          source_url: string
          summary_english: string
          summary_hindi: string
          summary_hinglish: string
          verification_notes: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          headline_english: string
          headline_hindi: string
          headline_hinglish: string
          id?: string
          published_at: string
          reliability_score: number
          source_name: string
          source_url: string
          summary_english: string
          summary_hindi: string
          summary_hinglish: string
          verification_notes: string
          verified?: boolean
        }
        Update: {
          category?: string
          created_at?: string
          headline_english?: string
          headline_hindi?: string
          headline_hinglish?: string
          id?: string
          published_at?: string
          reliability_score?: number
          source_name?: string
          source_url?: string
          summary_english?: string
          summary_hindi?: string
          summary_hinglish?: string
          verification_notes?: string
          verified?: boolean
        }
        Relationships: []
      }
      ipo_sync_state: {
        Row: {
          id: boolean
          last_attempt_date: string | null
          last_error_at: string | null
          last_success_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          last_attempt_date?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
        }
        Update: {
          id?: boolean
          last_attempt_date?: string | null
          last_error_at?: string | null
          last_success_at?: string | null
        }
        Relationships: []
      }
      ipos: {
        Row: {
          amount_raised: string | null
          close_date: string | null
          company_name: string
          created_at: string
          debt: string | null
          deleted_at: string | null
          description: string | null
          exchange: string
          exchange_info_url: string | null
          expiry_date: string | null
          face_value: string | null
          financials_source: string | null
          fresh_issue: string | null
          id: string
          ipo_type: string
          issue_size: string | null
          key_risks: NonNullable<Json>
          last_synced_at: string
          listing_date: string | null
          logo_url: string | null
          lot_size: number | null
          net_profit: string | null
          offer_for_sale: string | null
          official_url: string | null
          open_date: string | null
          price_band: string | null
          profit_growth: string | null
          prospectus_url: string | null
          provider: string
          provider_id: string | null
          revenue: string | null
          revenue_growth: string | null
          sector: string | null
          slug: string | null
          status: string
          symbol: string
          total_shares: string | null
          updated_at: string
          use_of_funds: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          amount_raised?: string | null
          close_date?: string | null
          company_name: string
          created_at?: string
          debt?: string | null
          deleted_at?: string | null
          description?: string | null
          exchange: string
          exchange_info_url?: string | null
          expiry_date?: string | null
          face_value?: string | null
          financials_source?: string | null
          fresh_issue?: string | null
          id?: string
          ipo_type: string
          issue_size?: string | null
          key_risks?: NonNullable<Json>
          last_synced_at?: string
          listing_date?: string | null
          logo_url?: string | null
          lot_size?: number | null
          net_profit?: string | null
          offer_for_sale?: string | null
          official_url?: string | null
          open_date?: string | null
          price_band?: string | null
          profit_growth?: string | null
          prospectus_url?: string | null
          provider?: string
          provider_id?: string | null
          revenue?: string | null
          revenue_growth?: string | null
          sector?: string | null
          slug?: string | null
          status: string
          symbol: string
          total_shares?: string | null
          updated_at?: string
          use_of_funds?: NonNullable<Json>
        }
        Update: {
          amount_raised?: string | null
          close_date?: string | null
          company_name?: string
          created_at?: string
          debt?: string | null
          deleted_at?: string | null
          description?: string | null
          exchange?: string
          exchange_info_url?: string | null
          expiry_date?: string | null
          face_value?: string | null
          financials_source?: string | null
          fresh_issue?: string | null
          id?: string
          ipo_type?: string
          issue_size?: string | null
          key_risks?: NonNullable<Json>
          last_synced_at?: string
          listing_date?: string | null
          logo_url?: string | null
          lot_size?: number | null
          net_profit?: string | null
          offer_for_sale?: string | null
          official_url?: string | null
          open_date?: string | null
          price_band?: string | null
          profit_growth?: string | null
          prospectus_url?: string | null
          provider?: string
          provider_id?: string | null
          revenue?: string | null
          revenue_growth?: string | null
          sector?: string | null
          slug?: string | null
          status?: string
          symbol?: string
          total_shares?: string | null
          updated_at?: string
          use_of_funds?: NonNullable<Json>
        }
        Relationships: []
      }
      research_rate_limits: {
        Row: {
          count: number
          owner_key: string
          user_id: string | null
          window_start: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          owner_key: string
          user_id?: string | null
          window_start: string
        }
        Update: {
          count?: number
          owner_key?: string
          user_id?: string | null
          window_start?: string
        }
        Relationships: []
      }
      research_sessions: {
        Row: {
          brain_analyzed_count: number
          created_at: string
          id: string
          key_findings: NonNullable<Json>
          messages: NonNullable<Json>
          owner_key: string
          pinned: boolean
          sources_used: NonNullable<Json>
          title: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          brain_analyzed_count?: number
          created_at?: string
          id?: string
          key_findings?: NonNullable<Json>
          messages?: NonNullable<Json>
          owner_key: string
          pinned?: boolean
          sources_used?: NonNullable<Json>
          title: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          brain_analyzed_count?: number
          created_at?: string
          id?: string
          key_findings?: NonNullable<Json>
          messages?: NonNullable<Json>
          owner_key?: string
          pinned?: boolean
          sources_used?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_owner_key_import: { Args: { p_owner_key: string }; Returns: Json }
      preview_owner_key_import: { Args: { p_owner_key: string }; Returns: Json }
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
    Enums: {},
  },
} as const
