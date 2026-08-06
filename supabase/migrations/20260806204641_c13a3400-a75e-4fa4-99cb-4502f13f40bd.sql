UPDATE public.articles SET status = 'archived'
WHERE status <> 'archived'
  AND (title ~* '(mundial\s*20(26|30)|copa del mundo|world cup)'
       OR COALESCE(excerpt,'') ~* '(mundial\s*20(26|30)|copa del mundo)');