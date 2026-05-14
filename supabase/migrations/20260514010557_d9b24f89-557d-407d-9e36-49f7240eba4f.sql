
-- Remove overly permissive storage SELECT policy on certificates bucket
DROP POLICY IF EXISTS "Authenticated users can view certificates" ON storage.objects;

-- Tighten organization_members INSERT: remove self-join escalation.
-- Owner creation is handled by SECURITY DEFINER trigger handle_new_organization,
-- and invitation acceptance is handled by SECURITY DEFINER function accept_invitation,
-- so self-insertion via RLS is not needed.
DROP POLICY IF EXISTS "Admins can add members" ON public.organization_members;
CREATE POLICY "Admins can add members"
ON public.organization_members
FOR INSERT
TO authenticated
WITH CHECK (public.can_manage_org(organization_id, auth.uid()));
