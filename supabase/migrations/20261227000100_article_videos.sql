-- Vídeos dentro del cuerpo de las noticias (editor del panel).
-- Bucket público de solo lectura: se sube con una firma que emite el servidor
-- (solo administración, edición y redacción) y nadie puede escribir directamente.
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('article-videos', 'article-videos', true, 1073741824,
        array['video/mp4', 'video/quicktime', 'video/webm'])
on conflict (id) do nothing;

do $$ begin
  create policy article_videos_no_direct_write on storage.objects as restrictive
    for insert to anon, authenticated with check (bucket_id <> 'article-videos');
exception when duplicate_object then null;
end $$;

-- Reversión:
-- drop policy if exists article_videos_no_direct_write on storage.objects;
-- delete from storage.objects where bucket_id = 'article-videos';
-- delete from storage.buckets where id = 'article-videos';
