-- Defense in depth: audience metrics are read through admin-authorized server functions only.
-- Keep service-side counters, cache refresh and scheduled snapshots running.
do $$
declare
  relation text;
begin
  foreach relation in array array['article_views','social_stats','social_media_stats','social_metric_snapshots']
  loop
    if to_regclass(format('public.%I',relation)) is not null then
      execute format('alter table public.%I enable row level security',relation);
      execute format('revoke all on table public.%I from public, anon, authenticated',relation);
      execute format('grant select, insert, update, delete on table public.%I to service_role',relation);
    end if;
  end loop;
end $$;
