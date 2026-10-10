DROP POLICY "Personas are public readable" ON public.chat_personas;
DROP POLICY "Topics are public readable" ON public.chat_topics;
REVOKE SELECT ON public.chat_personas, public.chat_topics FROM anon;
CREATE POLICY "Admins read personas" ON public.chat_personas FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin'));
CREATE POLICY "Admins read topics" ON public.chat_topics FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = auth.uid() AND r.role = 'admin'));