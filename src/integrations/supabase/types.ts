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
      crop_evidence: {
        Row: {
          created_at: string
          crop_id: string
          duration_seconds: number | null
          farmer_id: string
          id: string
          kind: string
          mime_type: string
          size_bytes: number
          status: string
          storage_path: string
        }
        Insert: {
          created_at?: string
          crop_id: string
          duration_seconds?: number | null
          farmer_id: string
          id?: string
          kind: string
          mime_type: string
          size_bytes: number
          status?: string
          storage_path: string
        }
        Update: {
          created_at?: string
          crop_id?: string
          duration_seconds?: number | null
          farmer_id?: string
          id?: string
          kind?: string
          mime_type?: string
          size_bytes?: number
          status?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "crop_evidence_crop_id_fkey"
            columns: ["crop_id"]
            isOneToOne: false
            referencedRelation: "crops"
            referencedColumns: ["id"]
          },
        ]
      }
      crops: {
        Row: {
          available_from: string
          created_at: string
          district: string | null
          farmer_id: string
          harvest_date: string | null
          id: string
          lat: number | null
          lng: number | null
          location: string
          location_precision: string | null
          name: string
          notes: string | null
          price_per_kg: number
          quality: string
          quantity_kg: number
          reference_date: string | null
          reference_is_demo: boolean | null
          reference_market_id: string | null
          reference_market_name: string | null
          reference_max_price_per_kg: number | null
          reference_price_per_kg: number | null
          reference_source: string | null
          status: string
        }
        Insert: {
          available_from?: string
          created_at?: string
          district?: string | null
          farmer_id: string
          harvest_date?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          location?: string
          location_precision?: string | null
          name: string
          notes?: string | null
          price_per_kg: number
          quality?: string
          quantity_kg: number
          reference_date?: string | null
          reference_is_demo?: boolean | null
          reference_market_id?: string | null
          reference_market_name?: string | null
          reference_max_price_per_kg?: number | null
          reference_price_per_kg?: number | null
          reference_source?: string | null
          status?: string
        }
        Update: {
          available_from?: string
          created_at?: string
          district?: string | null
          farmer_id?: string
          harvest_date?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          location?: string
          location_precision?: string | null
          name?: string
          notes?: string | null
          price_per_kg?: number
          quality?: string
          quantity_kg?: number
          reference_date?: string | null
          reference_is_demo?: boolean | null
          reference_market_id?: string | null
          reference_market_name?: string | null
          reference_max_price_per_kg?: number | null
          reference_price_per_kg?: number | null
          reference_source?: string | null
          status?: string
        }
        Relationships: []
      }
      demands: {
        Row: {
          buyer_id: string
          created_at: string
          crop_name: string
          delivery_location: string
          id: string
          needed_by: string | null
          quantity_kg: number
          status: string
          target_price_per_kg: number
        }
        Insert: {
          buyer_id: string
          created_at?: string
          crop_name: string
          delivery_location?: string
          id?: string
          needed_by?: string | null
          quantity_kg: number
          status?: string
          target_price_per_kg: number
        }
        Update: {
          buyer_id?: string
          created_at?: string
          crop_name?: string
          delivery_location?: string
          id?: string
          needed_by?: string | null
          quantity_kg?: number
          status?: string
          target_price_per_kg?: number
        }
        Relationships: []
      }
      market_price_import_logs: {
        Row: {
          dataset_id: string
          filename: string | null
          id: string
          imported_at: string
          imported_by: string | null
          latest_reporting_date: string | null
          records_rejected: number
          records_total: number
          records_valid: number
          rejected_reasons: Json
          reporting_type: string
          source: string
        }
        Insert: {
          dataset_id: string
          filename?: string | null
          id?: string
          imported_at?: string
          imported_by?: string | null
          latest_reporting_date?: string | null
          records_rejected?: number
          records_total?: number
          records_valid?: number
          rejected_reasons?: Json
          reporting_type?: string
          source: string
        }
        Update: {
          dataset_id?: string
          filename?: string | null
          id?: string
          imported_at?: string
          imported_by?: string | null
          latest_reporting_date?: string | null
          records_rejected?: number
          records_total?: number
          records_valid?: number
          rejected_reasons?: Json
          reporting_type?: string
          source?: string
        }
        Relationships: []
      }
      market_price_sync_logs: {
        Row: {
          dataset_id: string
          error_message: string | null
          id: string
          latest_arrival_date: string | null
          records_fetched: number
          records_upserted: number
          source_url: string
          status: string
          synced_at: string
          unmatched_markets: string[]
        }
        Insert: {
          dataset_id: string
          error_message?: string | null
          id?: string
          latest_arrival_date?: string | null
          records_fetched?: number
          records_upserted?: number
          source_url: string
          status: string
          synced_at?: string
          unmatched_markets?: string[]
        }
        Update: {
          dataset_id?: string
          error_message?: string | null
          id?: string
          latest_arrival_date?: string | null
          records_fetched?: number
          records_upserted?: number
          source_url?: string
          status?: string
          synced_at?: string
          unmatched_markets?: string[]
        }
        Relationships: []
      }
      market_prices: {
        Row: {
          arrivals_qty: number | null
          arrivals_unit: string | null
          commodity: string
          created_at: string
          crop_name: string
          dataset_id: string | null
          district: string
          grade: string
          id: string
          is_demo: boolean
          last_updated_at: string
          market_id: string
          market_name: string
          max_price_per_kg: number | null
          min_price_per_kg: number | null
          modal_price_per_kg: number | null
          original_max_price: number | null
          original_min_price: number | null
          original_modal_price: number | null
          original_unit: string
          price_date: string
          price_per_kg: number
          raw_modal_quintal: number | null
          reporting_type: string
          source: string
          source_url: string | null
          state: string
          unit: string
          variety: string
        }
        Insert: {
          arrivals_qty?: number | null
          arrivals_unit?: string | null
          commodity?: string
          created_at?: string
          crop_name: string
          dataset_id?: string | null
          district?: string
          grade?: string
          id?: string
          is_demo?: boolean
          last_updated_at?: string
          market_id: string
          market_name?: string
          max_price_per_kg?: number | null
          min_price_per_kg?: number | null
          modal_price_per_kg?: number | null
          original_max_price?: number | null
          original_min_price?: number | null
          original_modal_price?: number | null
          original_unit?: string
          price_date?: string
          price_per_kg: number
          raw_modal_quintal?: number | null
          reporting_type?: string
          source?: string
          source_url?: string | null
          state?: string
          unit?: string
          variety?: string
        }
        Update: {
          arrivals_qty?: number | null
          arrivals_unit?: string | null
          commodity?: string
          created_at?: string
          crop_name?: string
          dataset_id?: string | null
          district?: string
          grade?: string
          id?: string
          is_demo?: boolean
          last_updated_at?: string
          market_id?: string
          market_name?: string
          max_price_per_kg?: number | null
          min_price_per_kg?: number | null
          modal_price_per_kg?: number | null
          original_max_price?: number | null
          original_min_price?: number | null
          original_modal_price?: number | null
          original_unit?: string
          price_date?: string
          price_per_kg?: number
          raw_modal_quintal?: number | null
          reporting_type?: string
          source?: string
          source_url?: string | null
          state?: string
          unit?: string
          variety?: string
        }
        Relationships: [
          {
            foreignKeyName: "market_prices_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
        ]
      }
      markets: {
        Row: {
          address: string
          agmarknet_aliases: string[]
          created_at: string
          demand_note: string | null
          district: string
          id: string
          is_demo: boolean
          lat: number
          lng: number
          market_type: string
          name: string
          phone: string | null
          photo_url: string | null
          rating: number | null
          rating_count: number | null
          rating_source: string | null
          slug: string | null
          state: string
          taluk: string | null
          website: string | null
        }
        Insert: {
          address?: string
          agmarknet_aliases?: string[]
          created_at?: string
          demand_note?: string | null
          district: string
          id?: string
          is_demo?: boolean
          lat: number
          lng: number
          market_type?: string
          name: string
          phone?: string | null
          photo_url?: string | null
          rating?: number | null
          rating_count?: number | null
          rating_source?: string | null
          slug?: string | null
          state?: string
          taluk?: string | null
          website?: string | null
        }
        Update: {
          address?: string
          agmarknet_aliases?: string[]
          created_at?: string
          demand_note?: string | null
          district?: string
          id?: string
          is_demo?: boolean
          lat?: number
          lng?: number
          market_type?: string
          name?: string
          phone?: string | null
          photo_url?: string | null
          rating?: number | null
          rating_count?: number | null
          rating_source?: string | null
          slug?: string | null
          state?: string
          taluk?: string | null
          website?: string | null
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          crop_id: string
          farmer_id: string
          id: string
          order_id: string
          price_per_kg: number
          quantity_kg: number
          status: string
        }
        Insert: {
          created_at?: string
          crop_id: string
          farmer_id: string
          id?: string
          order_id: string
          price_per_kg: number
          quantity_kg: number
          status?: string
        }
        Update: {
          created_at?: string
          crop_id?: string
          farmer_id?: string
          id?: string
          order_id?: string
          price_per_kg?: number
          quantity_kg?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_crop_id_fkey"
            columns: ["crop_id"]
            isOneToOne: false
            referencedRelation: "crops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          accepted_fare: number | null
          buyer_id: string
          created_at: string
          crop_name: string
          delivery_location: string
          demand_id: string | null
          id: string
          order_no: number
          status: string
          transporter_id: string | null
          updated_at: string
        }
        Insert: {
          accepted_fare?: number | null
          buyer_id: string
          created_at?: string
          crop_name: string
          delivery_location?: string
          demand_id?: string | null
          id?: string
          order_no?: number
          status?: string
          transporter_id?: string | null
          updated_at?: string
        }
        Update: {
          accepted_fare?: number | null
          buyer_id?: string
          created_at?: string
          crop_name?: string
          delivery_location?: string
          demand_id?: string | null
          id?: string
          order_no?: number
          status?: string
          transporter_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_demand_id_fkey"
            columns: ["demand_id"]
            isOneToOne: false
            referencedRelation: "demands"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          business_name: string | null
          created_at: string
          display_name: string
          id: string
          location: string | null
          phone: string | null
        }
        Insert: {
          business_name?: string | null
          created_at?: string
          display_name?: string
          id: string
          location?: string | null
          phone?: string | null
        }
        Update: {
          business_name?: string | null
          created_at?: string
          display_name?: string
          id?: string
          location?: string | null
          phone?: string | null
        }
        Relationships: []
      }
      transport_group_members: {
        Row: {
          confirmed: boolean
          created_at: string
          demo_label: string | null
          farmer_id: string | null
          group_id: string
          id: string
          pickup_location: string
          quantity_kg: number
        }
        Insert: {
          confirmed?: boolean
          created_at?: string
          demo_label?: string | null
          farmer_id?: string | null
          group_id: string
          id?: string
          pickup_location?: string
          quantity_kg: number
        }
        Update: {
          confirmed?: boolean
          created_at?: string
          demo_label?: string | null
          farmer_id?: string | null
          group_id?: string
          id?: string
          pickup_location?: string
          quantity_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "transport_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "transport_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_groups: {
        Row: {
          allocation_method: string
          created_at: string
          creator_id: string | null
          crop_name: string
          departure_date: string
          destination_market_id: string
          distance_km: number
          id: string
          is_demo: boolean
          pickup_district: string | null
          pickup_label: string
          pickup_lat: number | null
          pickup_lng: number | null
          rate_per_km: number
          status: string
          total_cost: number | null
          vehicle_capacity_kg: number
          vehicle_type: string
        }
        Insert: {
          allocation_method?: string
          created_at?: string
          creator_id?: string | null
          crop_name: string
          departure_date: string
          destination_market_id: string
          distance_km: number
          id?: string
          is_demo?: boolean
          pickup_district?: string | null
          pickup_label: string
          pickup_lat?: number | null
          pickup_lng?: number | null
          rate_per_km: number
          status?: string
          total_cost?: number | null
          vehicle_capacity_kg: number
          vehicle_type?: string
        }
        Update: {
          allocation_method?: string
          created_at?: string
          creator_id?: string | null
          crop_name?: string
          departure_date?: string
          destination_market_id?: string
          distance_km?: number
          id?: string
          is_demo?: boolean
          pickup_district?: string | null
          pickup_label?: string
          pickup_lat?: number | null
          pickup_lng?: number | null
          rate_per_km?: number
          status?: string
          total_cost?: number | null
          vehicle_capacity_kg?: number
          vehicle_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_groups_destination_market_id_fkey"
            columns: ["destination_market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_quotes: {
        Row: {
          created_at: string
          fare: number
          id: string
          note: string | null
          order_id: string
          status: string
          transporter_id: string
          vehicle_id: string | null
        }
        Insert: {
          created_at?: string
          fare: number
          id?: string
          note?: string | null
          order_id: string
          status?: string
          transporter_id: string
          vehicle_id?: string | null
        }
        Update: {
          created_at?: string
          fare?: number
          id?: string
          note?: string | null
          order_id?: string
          status?: string
          transporter_id?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transport_quotes_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_quotes_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      transport_requests: {
        Row: {
          created_at: string
          crop_id: string | null
          crop_name: string
          estimated_distance_km: number
          estimated_duration_min: number
          estimated_fare: number
          farmer_id: string
          id: string
          is_fare_estimated: boolean
          market_id: string
          note: string | null
          pickup_lat: number | null
          pickup_lng: number | null
          pickup_location: string
          preferred_date: string
          quantity_kg: number
          request_no: number
          status: string
          transporter_id: string
          updated_at: string
          vehicle_id: string
        }
        Insert: {
          created_at?: string
          crop_id?: string | null
          crop_name: string
          estimated_distance_km: number
          estimated_duration_min: number
          estimated_fare: number
          farmer_id: string
          id?: string
          is_fare_estimated?: boolean
          market_id: string
          note?: string | null
          pickup_lat?: number | null
          pickup_lng?: number | null
          pickup_location?: string
          preferred_date?: string
          quantity_kg: number
          request_no?: number
          status?: string
          transporter_id: string
          updated_at?: string
          vehicle_id: string
        }
        Update: {
          created_at?: string
          crop_id?: string | null
          crop_name?: string
          estimated_distance_km?: number
          estimated_duration_min?: number
          estimated_fare?: number
          farmer_id?: string
          id?: string
          is_fare_estimated?: boolean
          market_id?: string
          note?: string | null
          pickup_lat?: number | null
          pickup_lng?: number | null
          pickup_location?: string
          preferred_date?: string
          quantity_kg?: number
          request_no?: number
          status?: string
          transporter_id?: string
          updated_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transport_requests_crop_id_fkey"
            columns: ["crop_id"]
            isOneToOne: false
            referencedRelation: "crops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_requests_market_id_fkey"
            columns: ["market_id"]
            isOneToOne: false
            referencedRelation: "markets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transport_requests_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          available: boolean
          base_district: string | null
          base_lat: number | null
          base_lng: number | null
          base_location: string | null
          capacity_kg: number
          created_at: string
          id: string
          rate_per_km: number
          registration: string | null
          transporter_id: string
          vehicle_type: string
        }
        Insert: {
          available?: boolean
          base_district?: string | null
          base_lat?: number | null
          base_lng?: number | null
          base_location?: string | null
          capacity_kg: number
          created_at?: string
          id?: string
          rate_per_km: number
          registration?: string | null
          transporter_id: string
          vehicle_type: string
        }
        Update: {
          available?: boolean
          base_district?: string | null
          base_lat?: number | null
          base_lng?: number | null
          base_location?: string | null
          capacity_kg?: number
          created_at?: string
          id?: string
          rate_per_km?: number
          registration?: string | null
          transporter_id?: string
          vehicle_type?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _attach_crop_evidence: {
        Args: {
          _crop_id: string
          _duration: number
          _kind: string
          _path: string
        }
        Returns: string
      }
      _group_load: { Args: { _gid: string }; Returns: number }
      accept_quote: { Args: { _quote_id: string }; Returns: undefined }
      add_crop_evidence: {
        Args: {
          _crop_id: string
          _duration: number
          _kind: string
          _path: string
        }
        Returns: string
      }
      advance_farmer_transport: {
        Args: { _request_id: string; _status: string }
        Returns: undefined
      }
      advance_shipment: {
        Args: { _order_id: string; _status: string }
        Returns: undefined
      }
      can_view_order: { Args: { _order_id: string }; Returns: boolean }
      complete_onboarding: {
        Args: {
          _business: string
          _display_name: string
          _location: string
          _phone: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: undefined
      }
      confirm_group_participation: {
        Args: { _group_id: string }
        Returns: undefined
      }
      create_transport_group: {
        Args: {
          _capacity: number
          _crop: string
          _departure: string
          _distance_km: number
          _market_id: string
          _my_qty: number
          _pickup_district: string
          _pickup_label: string
          _pickup_lat: number
          _pickup_lng: number
          _rate: number
          _vehicle_type: string
        }
        Returns: string
      }
      crop_reference_price: {
        Args: { _crop: string; _district: string; _preferred_market_id?: string | null }
        Returns: {
          district: string
          is_demo: boolean
          market_count: number
          market_id: string
          market_name: string
          max_permitted_price_per_kg: number
          max_price_per_kg: number | null
          min_price_per_kg: number | null
          original_modal_price: number | null
          original_unit: string
          price_date: string
          price_per_kg: number
          selection_reason: string
          source: string
          source_url: string | null
          suggested_price_per_kg: number
          unit: string
          variety: string | null
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      join_transport_group: {
        Args: { _group_id: string; _pickup: string; _qty: number }
        Returns: undefined
      }
      leave_transport_group: { Args: { _group_id: string }; Returns: undefined }
      price_max_markup: { Args: never; Returns: number }
      propose_order: {
        Args: {
          _crop_name: string
          _delivery_location: string
          _demand_id: string
          _items: Json
        }
        Returns: string
      }
      publish_crop_listing: {
        Args: { _crop: Json; _evidence: Json }
        Returns: string
      }
      remove_crop_evidence: { Args: { _evidence_id: string }; Returns: string }
      request_vehicle_transport: {
        Args: {
          _crop_id: string | null
          _crop_name: string
          _estimated_distance_km: number
          _estimated_duration_min: number
          _estimated_fare: number
          _market_id: string
          _note: string | null
          _pickup_lat: number | null
          _pickup_lng: number | null
          _pickup_location: string
          _preferred_date: string
          _quantity_kg: number
          _vehicle_id: string
        }
        Returns: string
      }
      respond_order_item: {
        Args: { _accept: boolean; _item_id: string }
        Returns: undefined
      }
      respond_transport_request: {
        Args: { _accept: boolean; _note?: string | null; _request_id: string }
        Returns: undefined
      }
      submit_quote: {
        Args: {
          _fare: number
          _note: string
          _order_id: string
          _vehicle_id: string
        }
        Returns: undefined
      }
      upsert_official_market_prices: {
        Args: { _rows: Json }
        Returns: number
      }
    }
    Enums: {
      app_role: "farmer" | "buyer" | "transporter" | "admin"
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
      app_role: ["farmer", "buyer", "transporter", "admin"],
    },
  },
} as const
