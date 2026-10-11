DROP POLICY IF EXISTS "Admins read personas" ON public.chat_personas;
DROP POLICY IF EXISTS "Admins read topics" ON public.chat_topics;

GRANT SELECT ON public.chat_personas TO anon;
GRANT SELECT ON public.chat_topics TO anon;

CREATE POLICY "Public read personas" ON public.chat_personas FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read topics" ON public.chat_topics FOR SELECT TO anon, authenticated USING (true);