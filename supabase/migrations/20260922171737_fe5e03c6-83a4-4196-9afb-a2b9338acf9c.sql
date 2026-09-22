ALTER TABLE public.news_run_log
  ADD COLUMN IF NOT EXISTS priority_candidates integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ai_calls integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS top_priority text,
  ADD COLUMN IF NOT EXISTS failure_kind text;