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
      api_football_usage: {
        Row: {
          day: string
          last_calendar_sync: string | null
          last_error: string | null
          last_error_at: string | null
          last_live_sync: string | null
          last_result: string | null
          next_allowed_at: string | null
          remaining: number | null
          requests: number
          update_requests: number
          updated_at: string
        }
        Insert: {
          day: string
          last_calendar_sync?: string | null
          last_error?: string | null
          last_error_at?: string | null
          last_live_sync?: string | null
          last_result?: string | null
          next_allowed_at?: string | null
          remaining?: number | null
          requests?: number
          update_requests?: number
          updated_at?: string
        }
        Update: {
          day?: string
          last_calendar_sync?: string | null
          last_error?: string | null
          last_error_at?: string | null
          last_live_sync?: string | null
          last_result?: string | null
          next_allowed_at?: string | null
          remaining?: number | null
          requests?: number
          update_requests?: number
          updated_at?: string
        }
        Relationships: []
      }
      app_secrets: {
        Row: {
          expires_at: string | null
          key: string
          updated_at: string
          value: string
        }
        Insert: {
          expires_at?: string | null
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          expires_at?: string | null
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      editorial_photos: {
        Row: { id: string; article_id: string | null; owner_id: string; created_at: string }
        Insert: { id: string; article_id?: string | null; owner_id: string }
        Update: never
        Relationships: []
      }
      article_photo_access: {
        Row: { article_id: string; photographer_id: string }
        Insert: { article_id: string; photographer_id: string }
        Update: never
        Relationships: []
      }
      articles: {
        Row: {
          archive_event_date: string | null
          article_type: Database["public"]["Enums"]["article_type"]
          author: string
          created_by: string | null
          approved_by: string | null
          approved_at: string | null
          content_origin: string | null
          is_original: boolean
          author_id: string | null
          category: Database["public"]["Enums"]["article_category"]
          content: string
          content_modified_at: string | null
          cover_fit: string
          created_at: string
          editor_id: string | null
          event_type: string | null
          excerpt: string
          featured: boolean
          gallery_images: Json | null
          id: string
          image_caption: string | null
          image_checked_at: string | null
          image_credit: string | null
          image_license: string | null
          image_original_url: string | null
          image_rejection_reason: string | null
          image_source_url: string | null
          image_status: string | null
          image_url: string | null
          is_archive_recovery: boolean
          is_live: boolean
          live_updates: Json | null
          match_id: string | null
          needs_source_review: boolean
          og_image: string | null
          podcast_audio_url: string | null
          podcast_duration: number | null
          published_at: string
          reading_time: number | null
          review_reason: string | null
          rewritten_at: string | null
          scheduled_at: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          source: string | null
          source_published_at: string | null
          source_url: string | null
          status: Database["public"]["Enums"]["article_status"]
          title: string
          updated_at: string
          video_provider: string | null
          video_url: string | null
        }
        Insert: {
          archive_event_date?: string | null
          article_type?: Database["public"]["Enums"]["article_type"]
          author?: string
          created_by?: string | null
          approved_by?: string | null
          approved_at?: string | null
          content_origin?: string | null
          is_original?: boolean
          author_id?: string | null
          category: Database["public"]["Enums"]["article_category"]
          content: string
          content_modified_at?: string | null
          cover_fit?: string
          created_at?: string
          editor_id?: string | null
          event_type?: string | null
          excerpt: string
          featured?: boolean
          gallery_images?: Json | null
          id?: string
          image_caption?: string | null
          image_checked_at?: string | null
          image_credit?: string | null
          image_license?: string | null
          image_original_url?: string | null
          image_rejection_reason?: string | null
          image_source_url?: string | null
          image_status?: string | null
          image_url?: string | null
          is_archive_recovery?: boolean
          is_live?: boolean
          live_updates?: Json | null
          match_id?: string | null
          needs_source_review?: boolean
          og_image?: string | null
          podcast_audio_url?: string | null
          podcast_duration?: number | null
          published_at?: string
          reading_time?: number | null
          review_reason?: string | null
          rewritten_at?: string | null
          scheduled_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          source?: string | null
          source_published_at?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["article_status"]
          title: string
          updated_at?: string
          video_provider?: string | null
          video_url?: string | null
        }
        Update: {
          archive_event_date?: string | null
          article_type?: Database["public"]["Enums"]["article_type"]
          author?: string
          created_by?: string | null
          approved_by?: string | null
          approved_at?: string | null
          content_origin?: string | null
          is_original?: boolean
          author_id?: string | null
          category?: Database["public"]["Enums"]["article_category"]
          content?: string
          content_modified_at?: string | null
          cover_fit?: string
          created_at?: string
          editor_id?: string | null
          event_type?: string | null
          excerpt?: string
          featured?: boolean
          gallery_images?: Json | null
          id?: string
          image_caption?: string | null
          image_checked_at?: string | null
          image_credit?: string | null
          image_license?: string | null
          image_original_url?: string | null
          image_rejection_reason?: string | null
          image_source_url?: string | null
          image_status?: string | null
          image_url?: string | null
          is_archive_recovery?: boolean
          is_live?: boolean
          live_updates?: Json | null
          match_id?: string | null
          needs_source_review?: boolean
          og_image?: string | null
          podcast_audio_url?: string | null
          podcast_duration?: number | null
          published_at?: string
          reading_time?: number | null
          review_reason?: string | null
          rewritten_at?: string | null
          scheduled_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          source?: string | null
          source_published_at?: string | null
          source_url?: string | null
          status?: Database["public"]["Enums"]["article_status"]
          title?: string
          updated_at?: string
          video_provider?: string | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "articles_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "articles_editor_id_fkey"
            columns: ["editor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_bans: {
        Row: {
          banned_until: string | null
          created_at: string
          created_by: string | null
          reason: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          banned_until?: string | null
          created_at?: string
          created_by?: string | null
          reason?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          banned_until?: string | null
          created_at?: string
          created_by?: string | null
          reason?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          author_color: string
          author_name: string
          author_type: Database["public"]["Enums"]["chat_author_type"]
          content: string
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          id: string
          is_staff: boolean
          media: Json | null
          persona_id: string | null
          pinned: boolean
          reply_to: string | null
          team: string | null
          topic_id: string | null
          user_id: string | null
        }
        Insert: {
          author_color?: string
          author_name: string
          author_type: Database["public"]["Enums"]["chat_author_type"]
          content?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          is_staff?: boolean
          media?: Json | null
          persona_id?: string | null
          pinned?: boolean
          reply_to?: string | null
          team?: string | null
          topic_id?: string | null
          user_id?: string | null
        }
        Update: {
          author_color?: string
          author_name?: string
          author_type?: Database["public"]["Enums"]["chat_author_type"]
          content?: string
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          id?: string
          is_staff?: boolean
          media?: Json | null
          persona_id?: string | null
          pinned?: boolean
          reply_to?: string | null
          team?: string | null
          topic_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_persona_id_fkey"
            columns: ["persona_id"]
            isOneToOne: false
            referencedRelation: "chat_personas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_reply_to_fkey"
            columns: ["reply_to"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_topic_id_fkey"
            columns: ["topic_id"]
            isOneToOne: false
            referencedRelation: "chat_topics"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_personas: {
        Row: {
          avatar_color: string
          bio: string | null
          created_at: string
          display_name: string
          handle: string
          id: string
          is_bot: boolean
          personality: string
          team: string | null
        }
        Insert: {
          avatar_color?: string
          bio?: string | null
          created_at?: string
          display_name: string
          handle: string
          id?: string
          is_bot?: boolean
          personality: string
          team?: string | null
        }
        Update: {
          avatar_color?: string
          bio?: string | null
          created_at?: string
          display_name?: string
          handle?: string
          id?: string
          is_bot?: boolean
          personality?: string
          team?: string | null
        }
        Relationships: []
      }
      chat_reports: {
        Row: {
          created_at: string
          id: string
          message_id: string
          reason: string
          reporter_id: string
          resolved_by: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          message_id: string
          reason?: string
          reporter_id: string
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          message_id?: string
          reason?: string
          reporter_id?: string
          resolved_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_topics: {
        Row: {
          article_slug: string | null
          category: string | null
          created_at: string
          id: string
          is_active: boolean
          title: string
        }
        Insert: {
          article_slug?: string | null
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          title: string
        }
        Update: {
          article_slug?: string | null
          category?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          title?: string
        }
        Relationships: []
      }
      football_fixtures: {
        Row: {
          away_score: number | null
          away_team_id: number | null
          away_team_logo: string | null
          away_team_name: string
          country: string | null
          elapsed: number | null
          finished_at: string | null
          fixture_id: number
          home_score: number | null
          home_team_id: number | null
          home_team_logo: string | null
          home_team_name: string
          kickoff_at: string
          league_id: number
          league_logo: string | null
          league_name: string
          round: string | null
          season: number | null
          status_long: string | null
          status_short: string
          updated_at: string
          venue: string | null
        }
        Insert: {
          away_score?: number | null
          away_team_id?: number | null
          away_team_logo?: string | null
          away_team_name?: string
          country?: string | null
          elapsed?: number | null
          finished_at?: string | null
          fixture_id: number
          home_score?: number | null
          home_team_id?: number | null
          home_team_logo?: string | null
          home_team_name?: string
          kickoff_at: string
          league_id: number
          league_logo?: string | null
          league_name?: string
          round?: string | null
          season?: number | null
          status_long?: string | null
          status_short?: string
          updated_at?: string
          venue?: string | null
        }
        Update: {
          away_score?: number | null
          away_team_id?: number | null
          away_team_logo?: string | null
          away_team_name?: string
          country?: string | null
          elapsed?: number | null
          finished_at?: string | null
          fixture_id?: number
          home_score?: number | null
          home_team_id?: number | null
          home_team_logo?: string | null
          home_team_name?: string
          kickoff_at?: string
          league_id?: number
          league_logo?: string | null
          league_name?: string
          round?: string | null
          season?: number | null
          status_long?: string | null
          status_short?: string
          updated_at?: string
          venue?: string | null
        }
        Relationships: []
      }
      football_standings: {
        Row: {
          league_id: number
          league_logo: string | null
          league_name: string
          rows: Json
          season: number
          updated_at: string
        }
        Insert: {
          league_id: number
          league_logo?: string | null
          league_name: string
          rows?: Json
          season: number
          updated_at?: string
        }
        Update: {
          league_id?: number
          league_logo?: string | null
          league_name?: string
          rows?: Json
          season?: number
          updated_at?: string
        }
        Relationships: []
      }
      ig_posts: {
        Row: {
          article_id: string
          caption: string | null
          error: string | null
          id: string
          ig_media_id: string | null
          image_url: string | null
          posted_at: string
          status: string
        }
        Insert: {
          article_id: string
          caption?: string | null
          error?: string | null
          id?: string
          ig_media_id?: string | null
          image_url?: string | null
          posted_at?: string
          status?: string
        }
        Update: {
          article_id?: string
          caption?: string | null
          error?: string | null
          id?: string
          ig_media_id?: string | null
          image_url?: string | null
          posted_at?: string
          status?: string
        }
        Relationships: []
      }
      match_events: {
        Row: {
          created_at: string
          event_key: string
          event_type: string
          id: string
          match_id: string
          payload: Json | null
        }
        Insert: {
          created_at?: string
          event_key: string
          event_type: string
          id?: string
          match_id: string
          payload?: Json | null
        }
        Update: {
          created_at?: string
          event_key?: string
          event_type?: string
          id?: string
          match_id?: string
          payload?: Json | null
        }
        Relationships: []
      }
      match_state: {
        Row: {
          away_name: string | null
          away_score: number
          clock: string | null
          home_name: string | null
          home_score: number
          league: string | null
          match_id: string
          state: string | null
          updated_at: string
        }
        Insert: {
          away_name?: string | null
          away_score?: number
          clock?: string | null
          home_name?: string | null
          home_score?: number
          league?: string | null
          match_id: string
          state?: string | null
          updated_at?: string
        }
        Update: {
          away_name?: string | null
          away_score?: number
          clock?: string | null
          home_name?: string | null
          home_score?: number
          league?: string | null
          match_id?: string
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      news_run_log: {
        Row: {
          ai_calls: number
          candidates: number
          detail: string | null
          drafts: Json
          duplicates: number
          error: string | null
          failure_kind: string | null
          finished_at: string | null
          id: string
          outcome: string
          pending: number
          priority_candidates: number
          published: number
          rejected: number
          sent_to_ai: number
          started_at: string
          top_priority: string | null
        }
        Insert: {
          ai_calls?: number
          candidates?: number
          detail?: string | null
          drafts?: Json
          duplicates?: number
          error?: string | null
          failure_kind?: string | null
          finished_at?: string | null
          id?: string
          outcome?: string
          pending?: number
          priority_candidates?: number
          published?: number
          rejected?: number
          sent_to_ai?: number
          started_at?: string
          top_priority?: string | null
        }
        Update: {
          ai_calls?: number
          candidates?: number
          detail?: string | null
          drafts?: Json
          duplicates?: number
          error?: string | null
          failure_kind?: string | null
          finished_at?: string | null
          id?: string
          outcome?: string
          pending?: number
          priority_candidates?: number
          published?: number
          rejected?: number
          sent_to_ai?: number
          started_at?: string
          top_priority?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          email: string | null
          id: string
          linkedin_url: string | null
          twitter_url: string | null
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          email?: string | null
          id: string
          linkedin_url?: string | null
          twitter_url?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          email?: string | null
          id?: string
          linkedin_url?: string | null
          twitter_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      rss_editorial_slots: {
        Row: {
          claimed_at: string
          slot_at: string
        }
        Insert: {
          claimed_at?: string
          slot_at: string
        }
        Update: {
          claimed_at?: string
          slot_at?: string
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
    }
    Views: {
      sports_api_usage_daily: {
        Row: {
          consultas_actualizacion: number | null
          consultas_totales: number | null
          fecha_utc: string | null
          proximo_ciclo: string | null
          restantes_proveedor: number | null
          resultado: string | null
          ultima_consulta: string | null
        }
        Insert: {
          consultas_actualizacion?: number | null
          consultas_totales?: number | null
          fecha_utc?: string | null
          proximo_ciclo?: string | null
          restantes_proveedor?: number | null
          resultado?: string | null
          ultima_consulta?: string | null
        }
        Update: {
          consultas_actualizacion?: number | null
          consultas_totales?: number | null
          fecha_utc?: string | null
          proximo_ciclo?: string | null
          restantes_proveedor?: number | null
          resultado?: string | null
          ultima_consulta?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      acquire_owned_rss_cycle: { Args: { p_owner: string }; Returns: boolean }
      acquire_rss_cycle: { Args: never; Returns: boolean }
      chat_leaderboard: {
        Args: { _days?: number; _limit?: number }
        Returns: {
          author_color: string
          author_name: string
          messages: number
          user_id: string
        }[]
      }
      claim_rss_editorial_slot: { Args: never; Returns: boolean }
      decode_html_entities: { Args: { txt: string }; Returns: string }
      change_editorial_photo: {
        Args: { p_photo: string; p_article: string | null; p_remove: boolean }
        Returns: undefined
      }
      my_submissions: {
        Args: never
        Returns: Pick<Database["public"]["Tables"]["articles"]["Row"], "id" | "slug" | "title" | "excerpt" | "content" | "category" | "status">[]
      }
      save_submission: {
        Args: { p_id: string | null; p_title: string; p_excerpt: string; p_content: string; p_category: Database["public"]["Enums"]["article_category"]; p_submit: boolean }
        Returns: string
      }
      reassign_article: { Args: { p_id: string; p_author: string; p_reason: string }; Returns: undefined }
      publish_scheduled_articles: { Args: never; Returns: undefined }
      release_owned_rss_cycle: { Args: { p_owner: string }; Returns: boolean }
      renew_owned_rss_cycle: { Args: { p_owner: string }; Returns: boolean }
      reserve_news_ai_call: {
        Args: { p_limit: number; p_log_id: string }
        Returns: boolean
      }
      sports_api_record: {
        Args: {
          _calendar?: boolean
          _live?: boolean
          _next_allowed_at?: string
          _remaining?: number
          _result: string
        }
        Returns: undefined
      }
      sports_api_reserve: {
        Args: { _kind: string; _total_cap?: number; _update_cap?: number }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "editor" | "redactor" | "fotografo" | "contributor"
      article_category:
        | "mundial-2026"
        | "futbol"
        | "formula-1"
        | "historias"
        | "nba"
        | "tenis"
        | "nfl"
        | "motogp"
        | "otros-deportes"
      article_status:
        | "draft"
        | "review"
        | "scheduled"
        | "published"
        | "archived"
      article_type:
        | "breaking"
        | "live"
        | "cronica"
        | "entrevista"
        | "reportaje"
        | "opinion"
        | "resultado"
        | "galeria"
        | "video"
        | "podcast"
        | "columna"
        | "noticia"
        | "analisis"
      chat_author_type: "user" | "ai" | "bot"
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
      app_role: ["admin", "editor", "redactor", "fotografo", "contributor"],
      article_category: [
        "mundial-2026",
        "futbol",
        "formula-1",
        "historias",
        "nba",
        "tenis",
        "nfl",
        "motogp",
        "otros-deportes",
      ],
      article_status: ["draft", "review", "scheduled", "published", "archived"],
      article_type: [
        "breaking",
        "live",
        "cronica",
        "entrevista",
        "reportaje",
        "opinion",
        "resultado",
        "galeria",
        "video",
        "podcast",
        "columna",
        "noticia",
        "analisis",
      ],
      chat_author_type: ["user", "ai", "bot"],
    },
  },
} as const
