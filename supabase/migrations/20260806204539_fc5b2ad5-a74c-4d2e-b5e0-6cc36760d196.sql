UPDATE public.articles SET status = 'archived' WHERE category = 'mundial-2026'::public.article_category AND status <> 'archived';
UPDATE public.chat_topics SET is_active = false WHERE category::text = 'mundial-2026';
DO $$ DECLARE jid bigint; BEGIN
  FOR jid IN SELECT jobid FROM cron.job WHERE jobname IN ('mundial-detect-events','mundial-ambient-chat','mundial-generate-news') LOOP
    PERFORM cron.unschedule(jid);
  END LOOP;
END $$;