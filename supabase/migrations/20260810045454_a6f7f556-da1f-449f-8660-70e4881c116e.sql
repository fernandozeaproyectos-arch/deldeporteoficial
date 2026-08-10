CREATE INDEX IF NOT EXISTS chat_messages_reply_to_idx ON public.chat_messages (reply_to);
CREATE INDEX IF NOT EXISTS chat_messages_author_type_idx ON public.chat_messages (author_type);
UPDATE public.chat_messages SET reply_to = NULL WHERE reply_to IS NOT NULL;
DELETE FROM public.chat_messages WHERE author_type IN ('ai','bot');
DELETE FROM public.chat_personas;
UPDATE public.chat_topics SET is_active = false WHERE is_active;