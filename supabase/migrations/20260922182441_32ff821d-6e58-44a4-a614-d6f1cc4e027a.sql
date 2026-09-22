DROP FUNCTION IF EXISTS public.news_ai_calls_today();
REVOKE ALL ON FUNCTION public.reserve_news_ai_call(uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reserve_news_ai_call(uuid, integer) FROM anon;
REVOKE ALL ON FUNCTION public.reserve_news_ai_call(uuid, integer) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_news_ai_call(uuid, integer) TO service_role;