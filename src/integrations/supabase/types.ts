export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      fantasy_drafts: {
        Row: {
          captain_id: string | null;
          name: string;
          roster: NonNullable<Json>;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          captain_id?: string | null;
          name: string;
          roster?: NonNullable<Json>;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          captain_id?: string | null;
          name?: string;
          roster?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          action_url: string;
          away_team: string;
          created_at: string;
          dedupe_key: string;
          home_team: string;
          id: string;
          kind: string;
          message: string;
          read_at: string | null;
          sport: string;
          title: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          action_url: string;
          away_team: string;
          created_at?: string;
          dedupe_key: string;
          home_team: string;
          id?: string;
          kind: string;
          message: string;
          read_at?: string | null;
          sport: string;
          title: string;
          user_id: string;
        };
        Update: {
          action_url?: string;
          away_team?: string;
          created_at?: string;
          dedupe_key?: string;
          home_team?: string;
          id?: string;
          kind?: string;
          message?: string;
          read_at?: string | null;
          sport?: string;
          title?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      ranking_catalog: {
        Row: {
          id: string;
          kind: string;
          sport: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          kind: string;
          sport: string;
          title: string;
        };
        Update: {
          id?: string;
          kind?: string;
          sport?: string;
          title?: string;
        };
        Relationships: [];
      };
      ranking_entries: {
        Row: {
          catalog_id: string;
          choice: string;
          created_at: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          catalog_id: string;
          choice: string;
          created_at?: string;
          id?: string;
          user_id: string;
        };
        Update: {
          catalog_id?: string;
          choice?: string;
          created_at?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ranking_entries_catalog_id_fkey";
            columns: ["catalog_id"];
            isOneToOne: false;
            referencedRelation: "ranking_catalog";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "ranking_entries_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "ranking_members";
            referencedColumns: ["user_id"];
          },
        ];
      };
      ranking_members: {
        Row: {
          handle: string;
          joined_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          handle?: string;
          joined_at?: string;
          user_id: string;
        };
        Update: {
          handle?: string;
          joined_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      ranking_scores: {
        Row: {
          debates: number;
          handle: string;
          predictions: number;
          score: number;
          sport: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          debates?: number;
          handle: string;
          predictions?: number;
          score?: number;
          sport: string;
          user_id: string;
        };
        Update: {
          debates?: number;
          handle?: string;
          predictions?: number;
          score?: number;
          sport?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ranking_scores_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "ranking_members";
            referencedColumns: ["user_id"];
          },
        ];
      };
      user_favorites: {
        Row: {
          items: NonNullable<Json>;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          items?: NonNullable<Json>;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          items?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_community_totals: {
        Args: Record<PropertyKey, never>;
        Returns: { catalog_id: string; choice: string; votes: number }[];
      };
      get_participation_ranking: {
        Args: { page_number?: number; selected_sport?: string };
        Returns: Json;
      };
      valid_fantasy_draft: {
        Args: { captain: string; roster: Json };
        Returns: boolean;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
