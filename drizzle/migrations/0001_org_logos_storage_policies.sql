CREATE POLICY "Org members can read org logos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'org-logos' AND public.is_org_member(((storage.foldername(name))[1])::uuid, (select auth.uid())));
CREATE POLICY "Org managers can upload org logos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'org-logos' AND public.can_manage_org(((storage.foldername(name))[1])::uuid, (select auth.uid())));
CREATE POLICY "Org managers can update org logos" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'org-logos' AND public.can_manage_org(((storage.foldername(name))[1])::uuid, (select auth.uid())))
  WITH CHECK (bucket_id = 'org-logos' AND public.can_manage_org(((storage.foldername(name))[1])::uuid, (select auth.uid())));