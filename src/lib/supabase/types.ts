export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      budget_items: {
        Row: {
          checked: boolean;
          currency: string;
          id: string;
          kind: string;
          name: string;
          note: string | null;
          position: number;
          qty: number;
          trip_id: string;
          unit: number;
        };
        Insert: {
          checked?: boolean;
          currency: string;
          id?: string;
          kind?: string;
          name: string;
          note?: string | null;
          position?: number;
          qty?: number;
          trip_id: string;
          unit: number;
        };
        Update: {
          checked?: boolean;
          currency?: string;
          id?: string;
          kind?: string;
          name?: string;
          note?: string | null;
          position?: number;
          qty?: number;
          trip_id?: string;
          unit?: number;
        };
        Relationships: [
          {
            foreignKeyName: "budget_items_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      checklist_items: {
        Row: {
          created_at: string;
          done: boolean;
          id: string;
          position: number;
          stage: string;
          text: string;
          trip_id: string;
        };
        Insert: {
          created_at?: string;
          done?: boolean;
          id?: string;
          position?: number;
          stage: string;
          text: string;
          trip_id: string;
        };
        Update: {
          created_at?: string;
          done?: boolean;
          id?: string;
          position?: number;
          stage?: string;
          text?: string;
          trip_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "checklist_items_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      flights: {
        Row: {
          airline: string | null;
          arrive_day_offset: number;
          arrive_time: string;
          booking_ref: string | null;
          created_at: string;
          depart_time: string;
          flight_date: string;
          flight_number: string | null;
          from_code: string;
          from_name: string | null;
          id: string;
          leg: string;
          note: string | null;
          stops: string | null;
          to_code: string;
          to_name: string | null;
          trip_id: string;
        };
        Insert: {
          airline?: string | null;
          arrive_day_offset?: number;
          arrive_time: string;
          booking_ref?: string | null;
          created_at?: string;
          depart_time: string;
          flight_date: string;
          flight_number?: string | null;
          from_code: string;
          from_name?: string | null;
          id?: string;
          leg?: string;
          note?: string | null;
          stops?: string | null;
          to_code: string;
          to_name?: string | null;
          trip_id: string;
        };
        Update: {
          airline?: string | null;
          arrive_day_offset?: number;
          arrive_time?: string;
          booking_ref?: string | null;
          created_at?: string;
          depart_time?: string;
          flight_date?: string;
          flight_number?: string | null;
          from_code?: string;
          from_name?: string | null;
          id?: string;
          leg?: string;
          note?: string | null;
          stops?: string | null;
          to_code?: string;
          to_name?: string | null;
          trip_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "flights_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      places: {
        Row: {
          category: string;
          cost_note: string | null;
          cost_override_usd_pp: number | null;
          cost_usd_pp: number | null;
          created_at: string;
          description: string | null;
          fixed_date: string | null;
          id: string;
          lat: number | null;
          lng: number | null;
          name: string;
          off_map: boolean;
          photo_credit: string | null;
          photo_license: string | null;
          photo_path: string | null;
          photo_source_url: string | null;
          slug: string | null;
          trip_id: string;
        };
        Insert: {
          category: string;
          cost_note?: string | null;
          cost_override_usd_pp?: number | null;
          cost_usd_pp?: number | null;
          created_at?: string;
          description?: string | null;
          fixed_date?: string | null;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          name: string;
          off_map?: boolean;
          photo_credit?: string | null;
          photo_license?: string | null;
          photo_path?: string | null;
          photo_source_url?: string | null;
          slug?: string | null;
          trip_id: string;
        };
        Update: {
          category?: string;
          cost_note?: string | null;
          cost_override_usd_pp?: number | null;
          cost_usd_pp?: number | null;
          created_at?: string;
          description?: string | null;
          fixed_date?: string | null;
          id?: string;
          lat?: number | null;
          lng?: number | null;
          name?: string;
          off_map?: boolean;
          photo_credit?: string | null;
          photo_license?: string | null;
          photo_path?: string | null;
          photo_source_url?: string | null;
          slug?: string | null;
          trip_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "places_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      plan_items: {
        Row: {
          day_date: string;
          id: string;
          place_id: string;
          position: number;
          trip_id: string;
        };
        Insert: {
          day_date: string;
          id?: string;
          place_id: string;
          position?: number;
          trip_id: string;
        };
        Update: {
          day_date?: string;
          id?: string;
          place_id?: string;
          position?: number;
          trip_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "plan_items_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: true;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "plan_items_trip_id_fkey";
            columns: ["trip_id"];
            isOneToOne: false;
            referencedRelation: "trips";
            referencedColumns: ["id"];
          },
        ];
      };
      route_cache: {
        Row: {
          created_at: string;
          distance_m: number | null;
          duration_s: number | null;
          geojson: Json;
          key: string;
        };
        Insert: {
          created_at?: string;
          distance_m?: number | null;
          duration_s?: number | null;
          geojson: Json;
          key: string;
        };
        Update: {
          created_at?: string;
          distance_m?: number | null;
          duration_s?: number | null;
          geojson?: Json;
          key?: string;
        };
        Relationships: [];
      };
      trips: {
        Row: {
          buffer_pct: number;
          city: string | null;
          playlist_url: string | null;
          cover_place_id: string | null;
          created_at: string;
          end_date: string;
          flights: string | null;
          food_usd_per_person_day: number;
          gbp_to_eur: number;
          hotel_address: string | null;
          hotel_check_in: string | null;
          hotel_check_out: string | null;
          hotel_lat: number | null;
          hotel_lng: number | null;
          hotel_name: string | null;
          hotel_notes: string | null;
          id: string;
          name: string;
          start_date: string;
          timezone: string;
          travelers: string[];
          usd_to_eur: number;
        };
        Insert: {
          buffer_pct?: number;
          city?: string | null;
          playlist_url?: string | null;
          cover_place_id?: string | null;
          created_at?: string;
          end_date: string;
          flights?: string | null;
          food_usd_per_person_day?: number;
          gbp_to_eur?: number;
          hotel_address?: string | null;
          hotel_check_in?: string | null;
          hotel_check_out?: string | null;
          hotel_lat?: number | null;
          hotel_lng?: number | null;
          hotel_name?: string | null;
          hotel_notes?: string | null;
          id?: string;
          name: string;
          start_date: string;
          timezone?: string;
          travelers?: string[];
          usd_to_eur?: number;
        };
        Update: {
          buffer_pct?: number;
          city?: string | null;
          playlist_url?: string | null;
          cover_place_id?: string | null;
          created_at?: string;
          end_date?: string;
          flights?: string | null;
          food_usd_per_person_day?: number;
          gbp_to_eur?: number;
          hotel_address?: string | null;
          hotel_check_in?: string | null;
          hotel_check_out?: string | null;
          hotel_lat?: number | null;
          hotel_lng?: number | null;
          hotel_name?: string | null;
          hotel_notes?: string | null;
          id?: string;
          name?: string;
          start_date?: string;
          timezone?: string;
          travelers?: string[];
          usd_to_eur?: number;
        };
        Relationships: [
          {
            foreignKeyName: "trips_cover_place_id_fkey";
            columns: ["cover_place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
        ];
      };
      votes: {
        Row: {
          person: string;
          place_id: string;
          value: number;
        };
        Insert: {
          person: string;
          place_id: string;
          value?: number;
        };
        Update: {
          person?: string;
          place_id?: string;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: "votes_place_id_fkey";
            columns: ["place_id"];
            isOneToOne: false;
            referencedRelation: "places";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      can_edit: { Args: never; Returns: boolean };
      keepalive: { Args: never; Returns: string };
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
