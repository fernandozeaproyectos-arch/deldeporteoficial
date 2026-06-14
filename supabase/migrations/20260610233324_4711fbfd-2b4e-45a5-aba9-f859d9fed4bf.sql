ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS media jsonb;

ALTER TABLE public.chat_messages
  DROP CONSTRAINT IF EXISTS chat_messages_content_check;

ALTER TABLE public.chat_messages
  DROP CONSTRAINT IF EXISTS chat_messages_content_or_media_chk;

ALTER TABLE public.chat_messages
  ADD CONSTRAINT chat_messages_content_or_media_chk
  CHECK (
    char_length(content) <= 500
    AND (char_length(content) > 0 OR media IS NOT NULL)
  );

ALTER TABLE public.chat_messages
  ALTER COLUMN content SET DEFAULT '';