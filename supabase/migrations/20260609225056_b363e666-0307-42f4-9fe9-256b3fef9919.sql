
-- 1) Reinstall pg_net in a dedicated schema
CREATE SCHEMA IF NOT EXISTS extensions;
GRANT USAGE ON SCHEMA extensions TO postgres, anon, authenticated, service_role;
DROP EXTENSION IF EXISTS pg_net;
CREATE EXTENSION pg_net WITH SCHEMA extensions;

-- 2) Explicit deny for anon INSERT on chat_messages
REVOKE INSERT ON public.chat_messages FROM anon;
DROP POLICY IF EXISTS "Deny anon inserts on chat messages" ON public.chat_messages;
CREATE POLICY "Deny anon inserts on chat messages"
  ON public.chat_messages
  AS RESTRICTIVE
  FOR INSERT
  TO anon
  WITH CHECK (false);

-- 3) RLS on realtime.messages
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated can read chat_messages topic" ON realtime.messages;
CREATE POLICY "Authenticated can read chat_messages topic"
  ON realtime.messages
  FOR SELECT
  TO authenticated
  USING (
    (realtime.topic() = 'chat_messages')
    AND (extension = ANY (ARRAY['postgres_changes', 'broadcast', 'presence']))
  );
