REVOKE EXECUTE ON FUNCTION public.chat_leaderboard(integer, integer) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.chat_leaderboard(integer, integer) TO service_role;