CREATE TABLE IF NOT EXISTS public.ig_posts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  article_id UUID NOT NULL UNIQUE,
  ig_media_id TEXT,
  posted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
GRANT ALL ON public.ig_posts TO service_role;
ALTER TABLE public.ig_posts ENABLE ROW LEVEL SECURITY;