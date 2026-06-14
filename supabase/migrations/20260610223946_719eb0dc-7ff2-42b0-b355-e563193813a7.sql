UPDATE public.chat_topics SET is_active = false WHERE is_active = true;
INSERT INTO public.chat_topics (title, category, article_slug, is_active)
VALUES ('Mundial 2026', 'mundial-2026', NULL, true);