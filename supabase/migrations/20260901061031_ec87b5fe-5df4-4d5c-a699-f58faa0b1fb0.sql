-- 1) Backfill missing profiles for existing accounts
INSERT INTO public.profiles (id, display_name, email, avatar_url)
SELECT u.id,
       COALESCE(u.raw_user_meta_data->>'name', u.raw_user_meta_data->>'full_name', split_part(u.email,'@',1)),
       u.email,
       u.raw_user_meta_data->>'avatar_url'
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL;

-- 2) Storage policies for the private article-images bucket
CREATE POLICY "article images read for authenticated"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'article-images');

CREATE POLICY "article images insert for authenticated"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'article-images');

CREATE POLICY "article images update for authenticated"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'article-images')
WITH CHECK (bucket_id = 'article-images');

CREATE POLICY "article images delete for authenticated"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'article-images');