ALTER TABLE public.news_run_log ADD COLUMN IF NOT EXISTS drafts jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS image_original_url text;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS image_status text;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS image_rejection_reason text;
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS image_checked_at timestamptz;