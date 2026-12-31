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
        ComputedFields: never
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
        ComputedFields: never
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
      article_photo_access: {
        Row: {
          article_id: string
          photographer_id: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          photographer_id: string
        }
        Update: {
          article_id?: string
          photographer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_photo_access_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "article_photo_access_photographer_id_fkey"
            columns: ["photographer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_redirects: {
        Row: {
          created_at: string
          created_by: string | null
          from_slug: string
          reason: string | null
          to_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          from_slug: string
          reason?: string | null
          to_path: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          from_slug?: string
          reason?: string | null
          to_path?: string
        }
        Relationships: []
      }
      article_translations: {
        Row: {
          article_id: string
          content: string
          created_at: string
          editor_id: string | null
          excerpt: string
          image_caption: string | null
          lang: string
          method: string
          published_at: string | null
          seo_description: string | null
          seo_title: string | null
          slug: string
          source_hash: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          content: string
          created_at?: string
          editor_id?: string | null
          excerpt?: string
          image_caption?: string | null
          lang: string
          method: string
          published_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          source_hash: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          article_id?: string
          content?: string
          created_at?: string
          editor_id?: string | null
          excerpt?: string
          image_caption?: string | null
          lang?: string
          method?: string
          published_at?: string | null
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          source_hash?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "article_translations_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      article_views: {
        Row: {
          article: string
          day: string
          views: number
        }
        ComputedFields: never
        Insert: {
          article: string
          day: string
          views?: number
        }
        Update: {
          article?: string
          day?: string
          views?: number
        }
        Relationships: [
          {
            foreignKeyName: "article_views_article_fkey"
            columns: ["article"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      articles: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          archive_event_date: string | null
          article_type: Database["public"]["Enums"]["article_type"]
          author: string
          author_id: string | null
          category: Database["public"]["Enums"]["article_category"]
          content: string
          content_modified_at: string | null
          content_origin: string | null
          cover_fit: string
          created_at: string
          created_by: string | null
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
          is_original: boolean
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
          story_theme: string | null
          title: string
          updated_at: string
          video_provider: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          archive_event_date?: string | null
          article_type?: Database["public"]["Enums"]["article_type"]
          author?: string
          author_id?: string | null
          category: Database["public"]["Enums"]["article_category"]
          content: string
          content_modified_at?: string | null
          content_origin?: string | null
          cover_fit?: string
          created_at?: string
          created_by?: string | null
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
          is_original?: boolean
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
          story_theme?: string | null
          title: string
          updated_at?: string
          video_provider?: string | null
          video_url?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          archive_event_date?: string | null
          article_type?: Database["public"]["Enums"]["article_type"]
          author?: string
          author_id?: string | null
          category?: Database["public"]["Enums"]["article_category"]
          content?: string
          content_modified_at?: string | null
          content_origin?: string | null
          cover_fit?: string
          created_at?: string
          created_by?: string | null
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
          is_original?: boolean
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
          story_theme?: string | null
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
      bureau_invites: {
        Row: {
          bureau: string
          email: string
          expires: string
          id: string
        }
        ComputedFields: never
        Insert: {
          bureau: string
          email: string
          expires?: string
          id?: string
        }
        Update: {
          bureau?: string
          email?: string
          expires?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bureau_invites_bureau_fkey"
            columns: ["bureau"]
            isOneToOne: true
            referencedRelation: "bureaus"
            referencedColumns: ["slug"]
          },
        ]
      }
      bureau_series: {
        Row: {
          bureau: string
          commercial: boolean
          cover_url: string
          description: string
          destination: string
          logo: string
          name: string
          since: string | null
          slug: string
          sponsor: string
          topics: string
          until_day: string | null
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          bureau: string
          commercial?: boolean
          cover_url?: string
          description?: string
          destination?: string
          logo?: string
          name: string
          since?: string | null
          slug: string
          sponsor?: string
          topics?: string
          until_day?: string | null
          visible?: boolean
        }
        Update: {
          bureau?: string
          commercial?: boolean
          cover_url?: string
          description?: string
          destination?: string
          logo?: string
          name?: string
          since?: string | null
          slug?: string
          sponsor?: string
          topics?: string
          until_day?: string | null
          visible?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "bureau_series_bureau_fkey"
            columns: ["bureau"]
            isOneToOne: false
            referencedRelation: "bureaus"
            referencedColumns: ["slug"]
          },
        ]
      }
      bureau_stories: {
        Row: {
          article: string
          asset: string | null
          begins: string | null
          bureau: string | null
          confirmed: boolean | null
          cover: string | null
          ends_at: string | null
          feedback: string
          kind: string
          live_source: string | null
          poster: string | null
          recorded: string | null
          series: string | null
          simulcast: string | null
          stream: string | null
          topic: string | null
        }
        ComputedFields: never
        Insert: {
          article: string
          asset?: string | null
          begins?: string | null
          bureau?: string | null
          confirmed?: boolean | null
          cover?: string | null
          ends_at?: string | null
          feedback?: string
          kind: string
          live_source?: string | null
          poster?: string | null
          recorded?: string | null
          series?: string | null
          simulcast?: string | null
          stream?: string | null
          topic?: string | null
        }
        Update: {
          article?: string
          asset?: string | null
          begins?: string | null
          bureau?: string | null
          confirmed?: boolean | null
          cover?: string | null
          ends_at?: string | null
          feedback?: string
          kind?: string
          live_source?: string | null
          poster?: string | null
          recorded?: string | null
          series?: string | null
          simulcast?: string | null
          stream?: string | null
          topic?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bureau_stories_article_fkey"
            columns: ["article"]
            isOneToOne: true
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bureau_stories_asset_fkey"
            columns: ["asset"]
            isOneToOne: false
            referencedRelation: "dispatch_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bureau_stories_bureau_fkey"
            columns: ["bureau"]
            isOneToOne: false
            referencedRelation: "bureaus"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "bureau_stories_cover_fkey"
            columns: ["cover"]
            isOneToOne: false
            referencedRelation: "editorial_photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bureau_stories_poster_fkey"
            columns: ["poster"]
            isOneToOne: false
            referencedRelation: "dispatch_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bureau_stories_series_fkey"
            columns: ["series"]
            isOneToOne: false
            referencedRelation: "bureau_series"
            referencedColumns: ["slug"]
          },
        ]
      }
      bureaus: {
        Row: {
          account: string | null
          bio: string
          city: string
          country: string
          cover_url: string
          instagram: string
          name: string
          portrait: string
          portrait_y: number | null
          slug: string
          specialties: string
          tiktok: string
          visible: boolean
          youtube: string
        }
        ComputedFields: never
        Insert: {
          account?: string | null
          bio?: string
          city: string
          country: string
          cover_url?: string
          instagram?: string
          name: string
          portrait?: string
          portrait_y?: number | null
          slug: string
          specialties?: string
          tiktok?: string
          visible?: boolean
          youtube?: string
        }
        Update: {
          account?: string | null
          bio?: string
          city?: string
          country?: string
          cover_url?: string
          instagram?: string
          name?: string
          portrait?: string
          portrait_y?: number | null
          slug?: string
          specialties?: string
          tiktok?: string
          visible?: boolean
          youtube?: string
        }
        Relationships: [
          {
            foreignKeyName: "bureaus_account_fkey"
            columns: ["account"]
            isOneToOne: true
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
      cr7_goals: {
        Row: {
          competition: string | null
          created_at: string
          event_key: string | null
          fixture_id: number | null
          hidden: boolean
          id: string
          ig_posted_at: string | null
          minute: number | null
          opponent: string | null
          opponent_logo: string | null
          penalty: boolean
          scored_at: string
          source: string
          team: string
        }
        ComputedFields: never
        Insert: {
          competition?: string | null
          created_at?: string
          event_key?: string | null
          fixture_id?: number | null
          hidden?: boolean
          id?: string
          ig_posted_at?: string | null
          minute?: number | null
          opponent?: string | null
          opponent_logo?: string | null
          penalty?: boolean
          scored_at: string
          source?: string
          team?: string
        }
        Update: {
          competition?: string | null
          created_at?: string
          event_key?: string | null
          fixture_id?: number | null
          hidden?: boolean
          id?: string
          ig_posted_at?: string | null
          minute?: number | null
          opponent?: string | null
          opponent_logo?: string | null
          penalty?: boolean
          scored_at?: string
          source?: string
          team?: string
        }
        Relationships: []
      }
      cr7_hair_photos: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          image_url: string
          taken_on: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          image_url: string
          taken_on: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          image_url?: string
          taken_on?: string
        }
        Relationships: []
      }
      cr7_promise: {
        Row: {
          auto_instagram: boolean
          auto_sync: boolean
          base_count: number
          final_video_url: string | null
          goal: number
          hero_credit: string | null
          hero_image_url: string | null
          highlight_video_url: string | null
          id: number
          last_error: string | null
          last_goal_check: string | null
          last_schedule_check: string | null
          next_fixtures: NonNullable<Json>
          promise_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_instagram?: boolean
          auto_sync?: boolean
          base_count?: number
          final_video_url?: string | null
          goal?: number
          hero_credit?: string | null
          hero_image_url?: string | null
          highlight_video_url?: string | null
          id?: number
          last_error?: string | null
          last_goal_check?: string | null
          last_schedule_check?: string | null
          next_fixtures?: NonNullable<Json>
          promise_date?: string
          updated_at?: string
        }
        Update: {
          auto_instagram?: boolean
          auto_sync?: boolean
          base_count?: number
          final_video_url?: string | null
          goal?: number
          hero_credit?: string | null
          hero_image_url?: string | null
          highlight_video_url?: string | null
          id?: number
          last_error?: string | null
          last_goal_check?: string | null
          last_schedule_check?: string | null
          next_fixtures?: NonNullable<Json>
          promise_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      cr7_votes: {
        Row: {
          created_at: string
          month: string | null
          pick: string | null
          voter: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          month?: string | null
          pick?: string | null
          voter: string
        }
        Update: {
          created_at?: string
          month?: string | null
          pick?: string | null
          voter?: string
        }
        Relationships: []
      }
      dispatch_files: {
        Row: {
          article: string | null
          created_at: string | null
          id: string
          mime: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          article?: string | null
          created_at?: string | null
          id: string
          mime: string
          owner_id: string
        }
        Update: {
          article?: string | null
          created_at?: string | null
          id?: string
          mime?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispatch_files_article_fkey"
            columns: ["article"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      dispatch_limits: {
        Row: {
          mb: number
          seconds: number
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          mb: number
          seconds: number
          singleton?: boolean
        }
        Update: {
          mb?: number
          seconds?: number
          singleton?: boolean
        }
        Relationships: []
      }
      editorial_photos: {
        Row: {
          article_id: string | null
          created_at: string
          id: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          created_at?: string
          id: string
          owner_id: string
        }
        Update: {
          article_id?: string | null
          created_at?: string
          id?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "editorial_photos_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
          rows: NonNullable<Json>
          season: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          league_id: number
          league_logo?: string | null
          league_name: string
          rows?: NonNullable<Json>
          season: number
          updated_at?: string
        }
        Update: {
          league_id?: number
          league_logo?: string | null
          league_name?: string
          rows?: NonNullable<Json>
          season?: number
          updated_at?: string
        }
        Relationships: []
      }
      ig_card_posts: {
        Row: {
          caption: string
          card_key: string
          created_at: string
          error: string | null
          id: string
          ig_media_id: string | null
          kind: string
          league_id: number
          payload: NonNullable<Json>
          published_at: string | null
          status: string
          teams: string[]
        }
        ComputedFields: never
        Insert: {
          caption?: string
          card_key: string
          created_at?: string
          error?: string | null
          id?: string
          ig_media_id?: string | null
          kind: string
          league_id: number
          payload: NonNullable<Json>
          published_at?: string | null
          status?: string
          teams?: string[]
        }
        Update: {
          caption?: string
          card_key?: string
          created_at?: string
          error?: string | null
          id?: string
          ig_media_id?: string | null
          kind?: string
          league_id?: number
          payload?: NonNullable<Json>
          published_at?: string | null
          status?: string
          teams?: string[]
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
        ComputedFields: never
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
      live_access: {
        Row: {
          account: string
          channel: string
          enabled: boolean
          minutes: number
          official_tt: boolean
          official_yt: boolean
        }
        ComputedFields: never
        Insert: {
          account: string
          channel?: string
          enabled?: boolean
          minutes?: number
          official_tt?: boolean
          official_yt?: boolean
        }
        Update: {
          account?: string
          channel?: string
          enabled?: boolean
          minutes?: number
          official_tt?: boolean
          official_yt?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "live_access_account_fkey"
            columns: ["account"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      live_channels: {
        Row: {
          channel: string
          checked: string
          video: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          checked?: string
          video: string
        }
        Update: {
          channel?: string
          checked?: string
          video?: string
        }
        Relationships: []
      }
      live_history: {
        Row: {
          action: string
          actor: string | null
          at_time: string
          bureau: string | null
          details: NonNullable<Json>
          item: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor?: string | null
          at_time?: string
          bureau?: string | null
          details?: NonNullable<Json>
          item?: string | null
        }
        Update: {
          action?: string
          actor?: string | null
          at_time?: string
          bureau?: string | null
          details?: NonNullable<Json>
          item?: string | null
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
        ComputedFields: never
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
        ComputedFields: never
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
          drafts: NonNullable<Json>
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
        ComputedFields: never
        Insert: {
          ai_calls?: number
          candidates?: number
          detail?: string | null
          drafts?: NonNullable<Json>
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
          drafts?: NonNullable<Json>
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
        ComputedFields: never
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
      radar_channels: {
        Row: {
          auto_publish: boolean
          channel_id: string
          created_at: string
          created_by: string | null
          daily_limit: number
          exclude: string[]
          fetched_at: string
          handle: string | null
          id: string
          identity_note: string | null
          kind: string
          lang: string
          last_checked_at: string | null
          last_error: string | null
          last_video_at: string | null
          next_check_at: string
          priority: number
          shorts: boolean
          sport: string
          status: string
          thumb: string | null
          title: string
          uploads: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          auto_publish?: boolean
          channel_id: string
          created_at?: string
          created_by?: string | null
          daily_limit?: number
          exclude?: string[]
          fetched_at?: string
          handle?: string | null
          id?: string
          identity_note?: string | null
          kind?: string
          lang?: string
          last_checked_at?: string | null
          last_error?: string | null
          last_video_at?: string | null
          next_check_at?: string
          priority?: number
          shorts?: boolean
          sport?: string
          status?: string
          thumb?: string | null
          title: string
          uploads: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          auto_publish?: boolean
          channel_id?: string
          created_at?: string
          created_by?: string | null
          daily_limit?: number
          exclude?: string[]
          fetched_at?: string
          handle?: string | null
          id?: string
          identity_note?: string | null
          kind?: string
          lang?: string
          last_checked_at?: string | null
          last_error?: string | null
          last_video_at?: string | null
          next_check_at?: string
          priority?: number
          shorts?: boolean
          sport?: string
          status?: string
          thumb?: string | null
          title?: string
          uploads?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      radar_quota: {
        Row: {
          day: string
          runs: number
          units: number
        }
        ComputedFields: never
        Insert: {
          day: string
          runs?: number
          units?: number
        }
        Update: {
          day?: string
          runs?: number
          units?: number
        }
        Relationships: []
      }
      radar_settings: {
        Row: {
          enabled: boolean
          exclude: string[]
          id: boolean
          last_error: string | null
          last_result: string | null
          last_run_at: string | null
          lease_until: string | null
          unit_cap: number
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          exclude?: string[]
          id?: boolean
          last_error?: string | null
          last_result?: string | null
          last_run_at?: string | null
          lease_until?: string | null
          unit_cap?: number
        }
        Update: {
          enabled?: boolean
          exclude?: string[]
          id?: boolean
          last_error?: string | null
          last_result?: string | null
          last_run_at?: string | null
          lease_until?: string | null
          unit_cap?: number
        }
        Relationships: []
      }
      radar_stats: {
        Row: {
          channel: string | null
          clicks: number
          country: string
          day: string
          device: string
          impressions: number
          item: string
          line: string
          sport: string
          surface: string
        }
        ComputedFields: never
        Insert: {
          channel?: string | null
          clicks?: number
          country?: string
          day: string
          device: string
          impressions?: number
          item: string
          line: string
          sport: string
          surface: string
        }
        Update: {
          channel?: string | null
          clicks?: number
          country?: string
          day?: string
          device?: string
          impressions?: number
          item?: string
          line?: string
          sport?: string
          surface?: string
        }
        Relationships: [
          {
            foreignKeyName: "radar_stats_channel_fkey"
            columns: ["channel"]
            isOneToOne: false
            referencedRelation: "radar_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      radar_videos: {
        Row: {
          available: boolean
          channel: string
          competition: string | null
          created_at: string
          decided_at: string | null
          decided_by: string | null
          duration_s: number | null
          featured_until: string | null
          fetched_at: string
          kind: string
          lang: string | null
          locked: boolean
          published_at: string
          restricted: boolean
          sport: string
          starts_at: string | null
          status: string
          thumb: string | null
          title: string | null
          topic: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          channel: string
          competition?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          duration_s?: number | null
          featured_until?: string | null
          fetched_at?: string
          kind?: string
          lang?: string | null
          locked?: boolean
          published_at: string
          restricted?: boolean
          sport: string
          starts_at?: string | null
          status?: string
          thumb?: string | null
          title?: string | null
          topic?: string
          video_id: string
        }
        Update: {
          available?: boolean
          channel?: string
          competition?: string | null
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          duration_s?: number | null
          featured_until?: string | null
          fetched_at?: string
          kind?: string
          lang?: string | null
          locked?: boolean
          published_at?: string
          restricted?: boolean
          sport?: string
          starts_at?: string | null
          status?: string
          thumb?: string | null
          title?: string | null
          topic?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "radar_videos_channel_fkey"
            columns: ["channel"]
            isOneToOne: false
            referencedRelation: "radar_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      restream_connections: {
        Row: {
          access_token: string
          bureau: string
          checked_at: string | null
          connected_by: string | null
          expires_at: string
          label: string | null
          refresh_token: string
          slot: number
          updated_at: string
          username: string | null
          webchat_url: string | null
        }
        ComputedFields: never
        Insert: {
          access_token: string
          bureau: string
          checked_at?: string | null
          connected_by?: string | null
          expires_at: string
          label?: string | null
          refresh_token: string
          slot?: number
          updated_at?: string
          username?: string | null
          webchat_url?: string | null
        }
        Update: {
          access_token?: string
          bureau?: string
          checked_at?: string | null
          connected_by?: string | null
          expires_at?: string
          label?: string | null
          refresh_token?: string
          slot?: number
          updated_at?: string
          username?: string | null
          webchat_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restream_connections_bureau_fkey"
            columns: ["bureau"]
            isOneToOne: false
            referencedRelation: "bureaus"
            referencedColumns: ["slug"]
          },
        ]
      }
      restream_lives: {
        Row: {
          bureau: string
          ended_at: string | null
          event_id: string
          slot: number
          started_at: string
          tiktok_url: string | null
          title: string
          updated_at: string
          youtube_url: string | null
        }
        ComputedFields: never
        Insert: {
          bureau: string
          ended_at?: string | null
          event_id: string
          slot?: number
          started_at: string
          tiktok_url?: string | null
          title?: string
          updated_at?: string
          youtube_url?: string | null
        }
        Update: {
          bureau?: string
          ended_at?: string | null
          event_id?: string
          slot?: number
          started_at?: string
          tiktok_url?: string | null
          title?: string
          updated_at?: string
          youtube_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restream_lives_bureau_fkey"
            columns: ["bureau"]
            isOneToOne: false
            referencedRelation: "bureaus"
            referencedColumns: ["slug"]
          },
        ]
      }
      restream_oauth_states: {
        Row: {
          bureau: string
          created_at: string
          redirect_uri: string
          slot: number
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bureau: string
          created_at?: string
          redirect_uri: string
          slot?: number
          state: string
          user_id: string
        }
        Update: {
          bureau?: string
          created_at?: string
          redirect_uri?: string
          slot?: number
          state?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "restream_oauth_states_bureau_fkey"
            columns: ["bureau"]
            isOneToOne: false
            referencedRelation: "bureaus"
            referencedColumns: ["slug"]
          },
        ]
      }
      rss_editorial_slots: {
        Row: {
          claimed_at: string
          slot_at: string
        }
        ComputedFields: never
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
      social_account_snapshots: {
        Row: {
          at: string
          extra: NonNullable<Json>
          followers: number | null
          following: number | null
          likes_total: number | null
          media_count: number | null
          platform: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          extra?: NonNullable<Json>
          followers?: number | null
          following?: number | null
          likes_total?: number | null
          media_count?: number | null
          platform: string
        }
        Update: {
          at?: string
          extra?: NonNullable<Json>
          followers?: number | null
          following?: number | null
          likes_total?: number | null
          media_count?: number | null
          platform?: string
        }
        Relationships: []
      }
      social_accounts: {
        Row: {
          access_token: string
          account_id: string
          avatar_url: string | null
          connected_at: string
          connected_by: string | null
          display_name: string | null
          expires_at: string | null
          platform: string
          refresh_expires_at: string | null
          refresh_token: string | null
          scopes: string[]
          updated_at: string
          username: string | null
        }
        ComputedFields: never
        Insert: {
          access_token: string
          account_id: string
          avatar_url?: string | null
          connected_at?: string
          connected_by?: string | null
          display_name?: string | null
          expires_at?: string | null
          platform: string
          refresh_expires_at?: string | null
          refresh_token?: string | null
          scopes?: string[]
          updated_at?: string
          username?: string | null
        }
        Update: {
          access_token?: string
          account_id?: string
          avatar_url?: string | null
          connected_at?: string
          connected_by?: string | null
          display_name?: string | null
          expires_at?: string | null
          platform?: string
          refresh_expires_at?: string | null
          refresh_token?: string | null
          scopes?: string[]
          updated_at?: string
          username?: string | null
        }
        Relationships: []
      }
      social_baselines: {
        Row: {
          bureau: string
          followers: NonNullable<Json>
          note: string | null
          starts_on: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          bureau: string
          followers?: NonNullable<Json>
          note?: string | null
          starts_on: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          bureau?: string
          followers?: NonNullable<Json>
          note?: string | null
          starts_on?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "social_baselines_bureau_fkey"
            columns: ["bureau"]
            isOneToOne: true
            referencedRelation: "bureaus"
            referencedColumns: ["slug"]
          },
        ]
      }
      social_batches: {
        Row: {
          bureau: string | null
          created_at: string
          created_by: string | null
          id: string
          name: string
          paused: boolean
          per_day: number
          start_date: string
          targets: NonNullable<Json>
          time_zone: string
          times: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bureau?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          paused?: boolean
          per_day?: number
          start_date: string
          targets?: NonNullable<Json>
          time_zone?: string
          times?: string[]
          updated_at?: string
        }
        Update: {
          bureau?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          paused?: boolean
          per_day?: number
          start_date?: string
          targets?: NonNullable<Json>
          time_zone?: string
          times?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_batches_bureau_fkey"
            columns: ["bureau"]
            isOneToOne: false
            referencedRelation: "bureaus"
            referencedColumns: ["slug"]
          },
        ]
      }
      social_media_stats: {
        Row: {
          fetched_at: string
          media_id: string
          metrics: NonNullable<Json>
          platform: string
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          media_id: string
          metrics?: NonNullable<Json>
          platform: string
        }
        Update: {
          fetched_at?: string
          media_id?: string
          metrics?: NonNullable<Json>
          platform?: string
        }
        Relationships: []
      }
      social_metric_snapshots: {
        Row: {
          at: string
          avg_watch_ms: number | null
          comments: number | null
          interactions: number | null
          likes: number | null
          media_id: string
          platform: string
          reach: number | null
          saves: number | null
          shares: number | null
          total_watch_ms: number | null
          views: number | null
        }
        ComputedFields: never
        Insert: {
          at?: string
          avg_watch_ms?: number | null
          comments?: number | null
          interactions?: number | null
          likes?: number | null
          media_id: string
          platform: string
          reach?: number | null
          saves?: number | null
          shares?: number | null
          total_watch_ms?: number | null
          views?: number | null
        }
        Update: {
          at?: string
          avg_watch_ms?: number | null
          comments?: number | null
          interactions?: number | null
          likes?: number | null
          media_id?: string
          platform?: string
          reach?: number | null
          saves?: number | null
          shares?: number | null
          total_watch_ms?: number | null
          views?: number | null
        }
        Relationships: []
      }
      social_oauth_states: {
        Row: {
          created_at: string
          platform: string
          redirect_uri: string
          state: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          platform: string
          redirect_uri: string
          state: string
          user_id: string
        }
        Update: {
          created_at?: string
          platform?: string
          redirect_uri?: string
          state?: string
          user_id?: string
        }
        Relationships: []
      }
      social_posts: {
        Row: {
          article_id: string | null
          attempts: number
          batch_id: string | null
          bureau: string | null
          caption: string
          created_at: string
          created_by: string | null
          duration_s: number | null
          error: string | null
          external_id: string | null
          file_hash: string | null
          group_id: string | null
          id: string
          kind: string
          locked_until: string | null
          media: NonNullable<Json>
          media_id: string | null
          options: NonNullable<Json>
          origin: string
          permalink: string | null
          platform: string
          priority: boolean
          progress: NonNullable<Json>
          published_at: string | null
          scheduled_at: string
          status: string
          thumb: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          attempts?: number
          batch_id?: string | null
          bureau?: string | null
          caption?: string
          created_at?: string
          created_by?: string | null
          duration_s?: number | null
          error?: string | null
          external_id?: string | null
          file_hash?: string | null
          group_id?: string | null
          id?: string
          kind: string
          locked_until?: string | null
          media?: NonNullable<Json>
          media_id?: string | null
          options?: NonNullable<Json>
          origin?: string
          permalink?: string | null
          platform: string
          priority?: boolean
          progress?: NonNullable<Json>
          published_at?: string | null
          scheduled_at?: string
          status?: string
          thumb?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          article_id?: string | null
          attempts?: number
          batch_id?: string | null
          bureau?: string | null
          caption?: string
          created_at?: string
          created_by?: string | null
          duration_s?: number | null
          error?: string | null
          external_id?: string | null
          file_hash?: string | null
          group_id?: string | null
          id?: string
          kind?: string
          locked_until?: string | null
          media?: NonNullable<Json>
          media_id?: string | null
          options?: NonNullable<Json>
          origin?: string
          permalink?: string | null
          platform?: string
          priority?: boolean
          progress?: NonNullable<Json>
          published_at?: string | null
          scheduled_at?: string
          status?: string
          thumb?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_posts_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "social_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "social_posts_bureau_fkey"
            columns: ["bureau"]
            isOneToOne: false
            referencedRelation: "bureaus"
            referencedColumns: ["slug"]
          },
        ]
      }
      social_stats: {
        Row: {
          article: string
          comments: number | null
          error: string | null
          fetched_at: string
          likes: number | null
          media_id: string
          permalink: string | null
          platform: string
          reach: number | null
          saved: number | null
          shares: number | null
          views: number | null
        }
        ComputedFields: never
        Insert: {
          article: string
          comments?: number | null
          error?: string | null
          fetched_at?: string
          likes?: number | null
          media_id: string
          permalink?: string | null
          platform: string
          reach?: number | null
          saved?: number | null
          shares?: number | null
          views?: number | null
        }
        Update: {
          article?: string
          comments?: number | null
          error?: string | null
          fetched_at?: string
          likes?: number | null
          media_id?: string
          permalink?: string | null
          platform?: string
          reach?: number | null
          saved?: number | null
          shares?: number | null
          views?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "social_stats_article_fkey"
            columns: ["article"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      talent_applications: {
        Row: {
          academic: string
          area: string
          availability: string
          career: string
          city: string
          consent: boolean
          country: string
          created_at: string
          email: string
          id: string
          modality: string
          motivation: string
          name: string
          notes: string
          origin: string
          phone: string
          portfolio: string
          sports: string
          status: string
          university: string
        }
        ComputedFields: never
        Insert: {
          academic: string
          area: string
          availability: string
          career: string
          city: string
          consent: boolean
          country: string
          created_at?: string
          email: string
          id?: string
          modality: string
          motivation: string
          name: string
          notes?: string
          origin: string
          phone: string
          portfolio: string
          sports: string
          status?: string
          university: string
        }
        Update: {
          academic?: string
          area?: string
          availability?: string
          career?: string
          city?: string
          consent?: boolean
          country?: string
          created_at?: string
          email?: string
          id?: string
          modality?: string
          motivation?: string
          name?: string
          notes?: string
          origin?: string
          phone?: string
          portfolio?: string
          sports?: string
          status?: string
          university?: string
        }
        Relationships: []
      }
      talent_attempts: {
        Row: {
          attempted_at: string
          client_hash: string
          proof: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          client_hash: string
          proof: string
        }
        Update: {
          attempted_at?: string
          client_hash?: string
          proof?: string
        }
        Relationships: []
      }
      talent_settings: {
        Row: {
          closes_on: string | null
          enabled: boolean
          headline: string
          id: number
          placements: string[]
        }
        ComputedFields: never
        Insert: {
          closes_on?: string | null
          enabled?: boolean
          headline?: string
          id: number
          placements?: string[]
        }
        Update: {
          closes_on?: string | null
          enabled?: boolean
          headline?: string
          id?: number
          placements?: string[]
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
    }
    Views: {
      live_log: {
        Row: {
          action: string | null
          actor: string | null
          at_time: string | null
          bureau: string | null
          item: string | null
        }
        ComputedFields: never
        Relationships: []
      }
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
        ComputedFields: never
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
      acquire_rss_cycle: { Args: Record<PropertyKey, never>; Returns: boolean }
      attach_correspondent_thumbnail: {
        Args: {
          p_article: string
          p_file: string
          p_owner: string
          p_source: string
          p_video: string
        }
        Returns: boolean
      }
      bureau_membership: {
        Args: { enabled: boolean; handle: string }
        Returns: undefined
      }
      change_editorial_photo: {
        Args: { p_article: string; p_photo: string; p_remove: boolean }
        Returns: undefined
      }
      chat_leaderboard: {
        Args: { _days?: number; _limit?: number }
        Returns: {
          author_color: string
          author_name: string
          messages: number
          user_id: string
        }[]
      }
      claim_rss_editorial_slot: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      configure_live: {
        Args: { handle: string; permission: Json }
        Returns: undefined
      }
      count_story_view: { Args: { item: string }; Returns: undefined }
      decode_html_entities: { Args: { txt: string }; Returns: string }
      join_bureau: { Args: { ticket: string }; Returns: undefined }
      my_submissions: {
        Args: Record<PropertyKey, never>
        Returns: {
          category: Database["public"]["Enums"]["article_category"]
          content: string
          excerpt: string
          id: string
          slug: string
          status: Database["public"]["Enums"]["article_status"]
          title: string
        }[]
      }
      note_live_failure: {
        Args: { operation: string; reason: string; who: string }
        Returns: undefined
      }
      publish_scheduled_articles: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      quick_dispatch: { Args: { payload: Json }; Returns: string }
      radar_count: {
        Args: {
          _country: string
          _device: string
          _events: Json
          _surface: string
        }
        Returns: undefined
      }
      radar_lease: { Args: { _force?: boolean }; Returns: boolean }
      radar_purge: { Args: Record<PropertyKey, never>; Returns: number }
      radar_reserve: { Args: { _units: number }; Returns: boolean }
      reassign_article: {
        Args: { p_author: string; p_id: string; p_reason: string }
        Returns: undefined
      }
      release_owned_rss_cycle: { Args: { p_owner: string }; Returns: boolean }
      renew_owned_rss_cycle: { Args: { p_owner: string }; Returns: boolean }
      reserve_news_ai_call: {
        Args: { p_limit: number; p_log_id: string }
        Returns: boolean
      }
      review_dispatch: {
        Args: {
          decision: string
          item: string
          note: string
          photo: string
          version_at: string
        }
        Returns: undefined
      }
      save_submission: {
        Args: {
          p_category: Database["public"]["Enums"]["article_category"]
          p_content: string
          p_excerpt: string
          p_id: string
          p_submit: boolean
          p_title: string
        }
        Returns: string
      }
      set_article_author: {
        Args: { p_author: string; p_id: string }
        Returns: string
      }
      set_dispatch_stream: {
        Args: { item: string; state: string; verified: boolean }
        Returns: undefined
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
      submit_talent_application: { Args: { payload: Json }; Returns: boolean }
      withdraw_dispatch: { Args: { item: string }; Returns: undefined }
      write_dispatch: {
        Args: {
          body: string
          format_name: string
          headline: string
          item: string
          project: string
          section: Database["public"]["Enums"]["article_category"]
          send: boolean
          summary: string
          video: string
        }
        Returns: string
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
