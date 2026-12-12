REVOKE ALL ON public.articles FROM PUBLIC, anon, authenticated;
GRANT SELECT (id,slug,title,excerpt,content,category,image_url,author,featured,published_at,updated_at,source,source_url,cover_fit,article_type,gallery_images,video_url,video_provider,podcast_audio_url,podcast_duration,is_live,live_updates,reading_time,is_archive_recovery,archive_event_date,source_published_at,content_modified_at,image_credit,image_caption,seo_title,seo_description,og_image,status,is_original) ON public.articles TO anon,authenticated;
GRANT SELECT (image_status) ON public.articles TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.articles TO authenticated;
NOTIFY pgrst, 'reload schema';