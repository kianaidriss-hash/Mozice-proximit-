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
    PostgrestVersion: "17.2"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admin_logs: {
        Row: {
          action: string
          admin_id: string | null
          created_at: string
          details: Json | null
          id: string
          target_id: string | null
          target_type: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Update: {
          action?: string
          admin_id?: string | null
          created_at?: string
          details?: Json | null
          id?: string
          target_id?: string | null
          target_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_logs_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_logs_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"]
          address: string | null
          banner_url: string | null
          city: string | null
          created_at: string
          description: string | null
          district: string | null
          id: string
          is_verified: boolean
          latitude: number | null
          logo_url: string | null
          longitude: number | null
          maps_url: string | null
          name: string
          opening_hours: string | null
          owner_id: string
          phone: string | null
          street: string | null
          updated_at: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          account_type: Database["public"]["Enums"]["account_type"]
          address?: string | null
          banner_url?: string | null
          city?: string | null
          created_at?: string
          description?: string | null
          district?: string | null
          id?: string
          is_verified?: boolean
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          maps_url?: string | null
          name: string
          opening_hours?: string | null
          owner_id?: string
          phone?: string | null
          street?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"]
          address?: string | null
          banner_url?: string | null
          city?: string | null
          created_at?: string
          description?: string | null
          district?: string | null
          id?: string
          is_verified?: boolean
          latitude?: number | null
          logo_url?: string | null
          longitude?: number | null
          maps_url?: string | null
          name?: string
          opening_hours?: string | null
          owner_id?: string
          phone?: string | null
          street?: string | null
          updated_at?: string
          whatsapp?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "businesses_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "businesses_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cities: {
        Row: {
          country: string
          id: string
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          country?: string
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          country?: string
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          business_id: string
          client_email: string | null
          client_id: string | null
          client_name: string
          client_phone: string | null
          created_at: string
          id: string
          last_message_at: string
          listing_id: string | null
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          client_email?: string | null
          client_id?: string | null
          client_name: string
          client_phone?: string | null
          created_at?: string
          id?: string
          last_message_at?: string
          listing_id?: string | null
          owner_id: string
        }
        Update: {
          business_id?: string
          client_email?: string | null
          client_id?: string | null
          client_name?: string
          client_phone?: string | null
          created_at?: string
          id?: string
          last_message_at?: string
          listing_id?: string | null
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      districts: {
        Row: {
          city_id: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          city_id: string
          id?: string
          name: string
        }
        Update: {
          city_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "districts_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          user_id?: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_events: {
        Row: {
          business_id: string
          created_at: string
          event_type: Database["public"]["Enums"]["listing_event_type"]
          id: string
          listing_id: string | null
          viewer_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          event_type: Database["public"]["Enums"]["listing_event_type"]
          id?: string
          listing_id?: string | null
          viewer_id?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          event_type?: Database["public"]["Enums"]["listing_event_type"]
          id?: string
          listing_id?: string | null
          viewer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "listing_events_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_events_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_events_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_events_viewer_id_fkey"
            columns: ["viewer_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      listing_images: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          owner_id: string
          sort_order: number
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          owner_id?: string
          sort_order?: number
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          owner_id?: string
          sort_order?: number
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "listing_images_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_images_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listing_images_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      listings: {
        Row: {
          address: string | null
          amenities: string[]
          bathrooms: number | null
          bedrooms: number | null
          business_id: string
          category: Database["public"]["Enums"]["account_type"]
          city: string | null
          conditions: string | null
          created_at: string
          currency: string
          description: string | null
          district: string | null
          id: string
          is_sponsored: boolean
          is_verified: boolean
          latitude: number | null
          longitude: number | null
          maps_url: string | null
          opening_hours: string | null
          owner_id: string
          phone: string | null
          phone_clicks: number
          price_day: number | null
          price_hour: number | null
          price_month: number | null
          price_night: number | null
          price_sejour: number | null
          price_week: number | null
          rating_avg: number
          rejection_reason: string | null
          reviews_count: number
          seats: number | null
          services: string[]
          status: Database["public"]["Enums"]["listing_status"]
          street: string | null
          title: string
          transmission: string | null
          updated_at: string
          vehicle_brand: string | null
          vehicle_model: string | null
          vehicle_year: number | null
          video_thumbnail_url: string | null
          video_url: string | null
          views_count: number
          whatsapp: string | null
          whatsapp_clicks: number
          with_driver: boolean | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          amenities?: string[]
          bathrooms?: number | null
          bedrooms?: number | null
          business_id: string
          category: Database["public"]["Enums"]["account_type"]
          city?: string | null
          conditions?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          district?: string | null
          id?: string
          is_sponsored?: boolean
          is_verified?: boolean
          latitude?: number | null
          longitude?: number | null
          maps_url?: string | null
          opening_hours?: string | null
          owner_id?: string
          phone?: string | null
          phone_clicks?: number
          price_day?: number | null
          price_hour?: number | null
          price_month?: number | null
          price_night?: number | null
          price_sejour?: number | null
          price_week?: number | null
          rating_avg?: number
          rejection_reason?: string | null
          reviews_count?: number
          seats?: number | null
          services?: string[]
          status?: Database["public"]["Enums"]["listing_status"]
          street?: string | null
          title: string
          transmission?: string | null
          updated_at?: string
          vehicle_brand?: string | null
          vehicle_model?: string | null
          vehicle_year?: number | null
          video_thumbnail_url?: string | null
          video_url?: string | null
          views_count?: number
          whatsapp?: string | null
          whatsapp_clicks?: number
          with_driver?: boolean | null
        }
        Update: {
          address?: string | null
          amenities?: string[]
          bathrooms?: number | null
          bedrooms?: number | null
          business_id?: string
          category?: Database["public"]["Enums"]["account_type"]
          city?: string | null
          conditions?: string | null
          created_at?: string
          currency?: string
          description?: string | null
          district?: string | null
          id?: string
          is_sponsored?: boolean
          is_verified?: boolean
          latitude?: number | null
          longitude?: number | null
          maps_url?: string | null
          opening_hours?: string | null
          owner_id?: string
          phone?: string | null
          phone_clicks?: number
          price_day?: number | null
          price_hour?: number | null
          price_month?: number | null
          price_night?: number | null
          price_sejour?: number | null
          price_week?: number | null
          rating_avg?: number
          rejection_reason?: string | null
          reviews_count?: number
          seats?: number | null
          services?: string[]
          status?: Database["public"]["Enums"]["listing_status"]
          street?: string | null
          title?: string
          transmission?: string | null
          updated_at?: string
          vehicle_brand?: string | null
          vehicle_model?: string | null
          vehicle_year?: number | null
          video_thumbnail_url?: string | null
          video_url?: string | null
          views_count?: number
          whatsapp?: string | null
          whatsapp_clicks?: number
          with_driver?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "listings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string | null
          conversation_id: string
          created_at: string
          id: string
          image_url: string | null
          is_read: boolean
          sender_id: string
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          conversation_id: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_read?: boolean
          sender_id?: string
          sender_role?: string
        }
        Update: {
          body?: string | null
          conversation_id?: string
          created_at?: string
          id?: string
          image_url?: string | null
          is_read?: boolean
          sender_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          is_read: boolean
          link: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          title: string
          type?: string
          user_id?: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          is_read?: boolean
          link?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          currency: string
          id: string
          owner_id: string
          paid_at: string | null
          plan_id: string | null
          provider: string
          reference: string | null
          status: Database["public"]["Enums"]["payment_status"]
          subscription_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          currency?: string
          id?: string
          owner_id?: string
          paid_at?: string | null
          plan_id?: string | null
          provider?: string
          reference?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          subscription_id?: string | null
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          currency?: string
          id?: string
          owner_id?: string
          paid_at?: string | null
          plan_id?: string | null
          provider?: string
          reference?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          subscription_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      profiles: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"] | null
          avatar_url: string | null
          city: string | null
          created_at: string
          email: string | null
          first_name: string | null
          id: string
          is_suspended: boolean
          last_name: string | null
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          secret_answer_hash: string | null
          secret_phrase_hash: string | null
          secret_question: string | null
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          account_type?: Database["public"]["Enums"]["account_type"] | null
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id: string
          is_suspended?: boolean
          last_name?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          secret_answer_hash?: string | null
          secret_phrase_hash?: string | null
          secret_question?: string | null
          updated_at?: string
          username?: string | null
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"] | null
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          id?: string
          is_suspended?: boolean
          last_name?: string | null
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          secret_answer_hash?: string | null
          secret_phrase_hash?: string | null
          secret_question?: string | null
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      reports: {
        Row: {
          created_at: string
          id: string
          listing_id: string | null
          reason: string
          reporter_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id?: string | null
          reason: string
          reporter_id?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string | null
          reason?: string
          reporter_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_dishes: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          image_url: string | null
          is_available: boolean
          listing_id: string
          name: string
          owner_id: string
          price: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean
          listing_id: string
          name: string
          owner_id?: string
          price?: number
          sort_order?: number
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          image_url?: string | null
          is_available?: boolean
          listing_id?: string
          name?: string
          owner_id?: string
          price?: number
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_dishes_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_dishes_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_dishes_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          author_id: string | null
          author_name: string
          comment: string | null
          created_at: string
          id: string
          listing_id: string
          rating: number
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_name: string
          comment?: string | null
          created_at?: string
          id?: string
          listing_id: string
          rating: number
        }
        Update: {
          author_id?: string | null
          author_name?: string
          comment?: string | null
          created_at?: string
          id?: string
          listing_id?: string
          rating?: number
        }
        Relationships: [
          {
            foreignKeyName: "reviews_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_plans: {
        Row: {
          account_type: Database["public"]["Enums"]["account_type"]
          billing_period: Database["public"]["Enums"]["billing_period"]
          chariow_checkout_url: string | null
          chariow_product_id: string | null
          created_at: string
          currency: string
          features: string[]
          id: string
          is_active: boolean
          name: string
          price: number
          trial_days: number
        }
        ComputedFields: never
        Insert: {
          account_type: Database["public"]["Enums"]["account_type"]
          billing_period: Database["public"]["Enums"]["billing_period"]
          chariow_checkout_url?: string | null
          chariow_product_id?: string | null
          created_at?: string
          currency?: string
          features?: string[]
          id?: string
          is_active?: boolean
          name: string
          price: number
          trial_days?: number
        }
        Update: {
          account_type?: Database["public"]["Enums"]["account_type"]
          billing_period?: Database["public"]["Enums"]["billing_period"]
          chariow_checkout_url?: string | null
          chariow_product_id?: string | null
          created_at?: string
          currency?: string
          features?: string[]
          id?: string
          is_active?: boolean
          name?: string
          price?: number
          trial_days?: number
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          business_id: string
          created_at: string
          expires_at: string
          id: string
          owner_id: string
          plan_id: string | null
          started_at: string
          status: Database["public"]["Enums"]["subscription_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          expires_at: string
          id?: string
          owner_id?: string
          plan_id?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          owner_id?: string
          plan_id?: string | null
          started_at?: string
          status?: Database["public"]["Enums"]["subscription_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      user_licenses: {
        Row: {
          business_id: string
          created_at: string
          expires_at: string | null
          id: string
          license_key: string
          owner_id: string
          plan_id: string | null
          status: Database["public"]["Enums"]["license_status"]
          validated_at: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          license_key: string
          owner_id?: string
          plan_id?: string | null
          status?: Database["public"]["Enums"]["license_status"]
          validated_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          license_key?: string
          owner_id?: string
          plan_id?: string | null
          status?: Database["public"]["Enums"]["license_status"]
          validated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_licenses_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_licenses_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_licenses_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_licenses_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "subscription_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      video_comments: {
        Row: {
          content: string
          created_at: string
          id: string
          user_id: string | null
          video_id: string
          visitor_id: string | null
          visitor_name: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          user_id?: string | null
          video_id: string
          visitor_id?: string | null
          visitor_name?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          user_id?: string | null
          video_id?: string
          visitor_id?: string | null
          visitor_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_comments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_comments_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_interaction_log: {
        Row: {
          created_at: string
          id: string
          kind: string
          video_id: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          video_id: string
          visitor_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          video_id?: string
          visitor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_interaction_log_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      video_likes: {
        Row: {
          created_at: string
          id: string
          user_id: string | null
          video_id: string
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id?: string | null
          video_id: string
          visitor_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string | null
          video_id?: string
          visitor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "video_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_likes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_likes_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "videos"
            referencedColumns: ["id"]
          },
        ]
      }
      videos: {
        Row: {
          business_id: string | null
          caption: string | null
          comments_count: number
          created_at: string
          id: string
          is_published: boolean
          likes_count: number
          listing_id: string | null
          thumbnail_url: string | null
          updated_at: string
          user_id: string
          video_url: string
          views_count: number
        }
        ComputedFields: never
        Insert: {
          business_id?: string | null
          caption?: string | null
          comments_count?: number
          created_at?: string
          id?: string
          is_published?: boolean
          likes_count?: number
          listing_id?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          user_id?: string
          video_url: string
          views_count?: number
        }
        Update: {
          business_id?: string | null
          caption?: string | null
          comments_count?: number
          created_at?: string
          id?: string
          is_published?: boolean
          likes_count?: number
          listing_id?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          user_id?: string
          video_url?: string
          views_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "videos_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "videos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "public_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      public_profiles: {
        Row: {
          avatar_url: string | null
          city: string | null
          first_name: string | null
          id: string | null
          last_name: string | null
          username: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          city?: string | null
          first_name?: string | null
          id?: string | null
          last_name?: string | null
          username?: string | null
        }
        Update: {
          avatar_url?: string | null
          city?: string | null
          first_name?: string | null
          id?: string | null
          last_name?: string | null
          username?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      add_video_comment: {
        Args: {
          p_content: string
          p_video_id: string
          p_visitor_id?: string
          p_visitor_name?: string
        }
        Returns: Json
      }
      business_is_visible: { Args: { bid: string }; Returns: boolean }
      expire_trials: { Args: Record<PropertyKey, never>; Returns: number }
      get_user_role: {
        Args: { uid: string }
        Returns: Database["public"]["Enums"]["user_role"]
      }
      get_user_suspended: { Args: { uid: string }; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_conversation_participant: { Args: { cid: string }; Returns: boolean }
      listing_is_public: { Args: { lid: string }; Returns: boolean }
      toggle_video_like: {
        Args: { p_video_id: string; p_visitor_id?: string }
        Returns: Json
      }
      track_listing_event: {
        Args: {
          p_event_type: Database["public"]["Enums"]["listing_event_type"]
          p_listing_id: string
        }
        Returns: undefined
      }
      track_video_view: { Args: { p_video_id: string }; Returns: undefined }
    }
    Enums: {
      account_type: "hotel" | "apartment" | "restaurant" | "car_rental"
      billing_period: "monthly" | "yearly"
      license_status: "active" | "expired" | "invalid" | "pending"
      listing_event_type:
        | "profile_view"
        | "listing_view"
        | "phone_click"
        | "whatsapp_click"
      listing_status:
        | "draft"
        | "pending"
        | "published"
        | "rejected"
        | "suspended"
        | "expired"
      payment_status: "succeeded" | "failed" | "pending"
      subscription_status:
        | "trial"
        | "active"
        | "expired"
        | "suspended"
        | "cancelled"
      user_role: "user" | "admin"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      account_type: ["hotel", "apartment", "restaurant", "car_rental"],
      billing_period: ["monthly", "yearly"],
      license_status: ["active", "expired", "invalid", "pending"],
      listing_event_type: [
        "profile_view",
        "listing_view",
        "phone_click",
        "whatsapp_click",
      ],
      listing_status: [
        "draft",
        "pending",
        "published",
        "rejected",
        "suspended",
        "expired",
      ],
      payment_status: ["succeeded", "failed", "pending"],
      subscription_status: [
        "trial",
        "active",
        "expired",
        "suspended",
        "cancelled",
      ],
      user_role: ["user", "admin"],
    },
  },
} as const
