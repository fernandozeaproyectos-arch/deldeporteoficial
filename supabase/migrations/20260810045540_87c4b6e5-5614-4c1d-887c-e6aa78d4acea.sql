ALTER TABLE public.chat_messages
  ADD COLUMN IF NOT EXISTS is_staff boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pinned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS deleted_by uuid;

ALTER TABLE public.chat_messages REPLICA IDENTITY FULL;

CREATE TABLE IF NOT EXISTS public.chat_bans (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text,
  banned_until timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.chat_bans TO authenticated;
GRANT ALL ON public.chat_bans TO service_role;
ALTER TABLE public.chat_bans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can see own ban" ON public.chat_bans
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Staff manage bans" ON public.chat_bans
  FOR ALL TO authenticated
  USING (app_private.has_role(auth.uid(),'admin') OR app_private.has_role(auth.uid(),'editor'))
  WITH CHECK (app_private.has_role(auth.uid(),'admin') OR app_private.has_role(auth.uid(),'editor'));
CREATE TRIGGER chat_bans_updated_at BEFORE UPDATE ON public.chat_bans
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION app_private.is_chat_banned(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.chat_bans
    WHERE user_id = _user_id AND (banned_until IS NULL OR banned_until > now())
  );
$$;

CREATE TABLE IF NOT EXISTS public.chat_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.chat_messages(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL DEFAULT 'otro',
  status text NOT NULL DEFAULT 'pending',
  resolved_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, reporter_id)
);
CREATE INDEX IF NOT EXISTS chat_reports_message_idx ON public.chat_reports (message_id);
GRANT SELECT, INSERT ON public.chat_reports TO authenticated;
GRANT ALL ON public.chat_reports TO service_role;
ALTER TABLE public.chat_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users create own reports" ON public.chat_reports
  FOR INSERT TO authenticated WITH CHECK (reporter_id = auth.uid());
CREATE POLICY "Users read own reports" ON public.chat_reports
  FOR SELECT TO authenticated USING (reporter_id = auth.uid());
CREATE POLICY "Staff read reports" ON public.chat_reports
  FOR SELECT TO authenticated
  USING (app_private.has_role(auth.uid(),'admin') OR app_private.has_role(auth.uid(),'editor'));
CREATE TRIGGER chat_reports_updated_at BEFORE UPDATE ON public.chat_reports
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP POLICY IF EXISTS "Messages public readable" ON public.chat_messages;
CREATE POLICY "Messages public readable" ON public.chat_messages
  FOR SELECT TO anon, authenticated USING (deleted_at IS NULL);
CREATE POLICY "Staff read all messages" ON public.chat_messages
  FOR SELECT TO authenticated
  USING (app_private.has_role(auth.uid(),'admin') OR app_private.has_role(auth.uid(),'editor'));
CREATE POLICY "Staff moderate messages" ON public.chat_messages
  FOR UPDATE TO authenticated
  USING (app_private.has_role(auth.uid(),'admin') OR app_private.has_role(auth.uid(),'editor'))
  WITH CHECK (app_private.has_role(auth.uid(),'admin') OR app_private.has_role(auth.uid(),'editor'));
CREATE POLICY "Staff delete messages" ON public.chat_messages
  FOR DELETE TO authenticated
  USING (app_private.has_role(auth.uid(),'admin') OR app_private.has_role(auth.uid(),'editor'));

DROP POLICY IF EXISTS "Authenticated insert own messages" ON public.chat_messages;
CREATE POLICY "Authenticated insert own messages" ON public.chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND author_type = 'user'::chat_author_type
    AND persona_id IS NULL
    AND NOT app_private.is_chat_banned(auth.uid())
  );

CREATE OR REPLACE FUNCTION public.chat_leaderboard(_days integer DEFAULT 30, _limit integer DEFAULT 10)
RETURNS TABLE (user_id uuid, author_name text, author_color text, messages bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.user_id,
         (array_agg(m.author_name ORDER BY m.created_at DESC))[1] AS author_name,
         (array_agg(m.author_color ORDER BY m.created_at DESC))[1] AS author_color,
         count(*) AS messages
  FROM public.chat_messages m
  WHERE m.user_id IS NOT NULL
    AND m.deleted_at IS NULL
    AND m.author_type = 'user'
    AND m.created_at >= now() - make_interval(days => greatest(1, least(_days, 365)))
  GROUP BY m.user_id
  ORDER BY count(*) DESC
  LIMIT greatest(1, least(_limit, 50));
$$;
GRANT EXECUTE ON FUNCTION public.chat_leaderboard(integer, integer) TO anon, authenticated, service_role;