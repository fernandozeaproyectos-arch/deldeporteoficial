
CREATE POLICY "Public read article images" ON storage.objects FOR SELECT USING (bucket_id = 'article-images');
CREATE POLICY "Editorial staff upload article images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (
  bucket_id = 'article-images' AND (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor') OR public.has_role(auth.uid(),'redactor') OR public.has_role(auth.uid(),'fotografo')
  )
);
CREATE POLICY "Editorial staff update article images" ON storage.objects FOR UPDATE TO authenticated USING (
  bucket_id = 'article-images' AND (
    public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor') OR public.has_role(auth.uid(),'redactor') OR public.has_role(auth.uid(),'fotografo')
  )
);
CREATE POLICY "Admins editors delete article images" ON storage.objects FOR DELETE TO authenticated USING (
  bucket_id = 'article-images' AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'editor'))
);
