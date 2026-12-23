-- Membership checked once per query (hashed sub-select) instead of one SECURITY DEFINER call chain per row.
-- Same access as is_org_member(): super admins, or members of the row's organization.
ALTER POLICY "Members can view their organizations" ON public.organizations
  USING ((select public.is_super_admin((select auth.uid()))) OR id IN (select m.organization_id from public.organization_members m where m.user_id = (select auth.uid())));

ALTER POLICY "Members can read emission_sources" ON public.emission_sources
  USING ((select public.is_super_admin((select auth.uid()))) OR organization_id IN (select m.organization_id from public.organization_members m where m.user_id = (select auth.uid())));

ALTER POLICY "Members can read reduction_actions" ON public.reduction_actions
  USING ((select public.is_super_admin((select auth.uid()))) OR organization_id IN (select m.organization_id from public.organization_members m where m.user_id = (select auth.uid())));

ALTER POLICY "Members can read reduction_targets" ON public.reduction_targets
  USING ((select public.is_super_admin((select auth.uid()))) OR organization_id IN (select m.organization_id from public.organization_members m where m.user_id = (select auth.uid())));

ALTER POLICY "Members can read production_data" ON public.production_data
  USING ((select public.is_super_admin((select auth.uid()))) OR organization_id IN (select m.organization_id from public.organization_members m where m.user_id = (select auth.uid())));

ALTER POLICY "Members can read period_entries" ON public.period_entries
  USING ((select public.is_super_admin((select auth.uid()))) OR organization_id IN (select m.organization_id from public.organization_members m where m.user_id = (select auth.uid())));

ALTER POLICY "Members can read monthly_targets" ON public.monthly_targets
  USING ((select public.is_super_admin((select auth.uid()))) OR organization_id IN (select m.organization_id from public.organization_members m where m.user_id = (select auth.uid())));

ALTER POLICY "Members can read verification_certificates" ON public.verification_certificates
  USING ((select public.is_super_admin((select auth.uid()))) OR organization_id IN (select m.organization_id from public.organization_members m where m.user_id = (select auth.uid())));

-- Missing foreign-key index used by the invitations list and its access rule.
CREATE INDEX IF NOT EXISTS idx_invitations_org ON public.organization_invitations (organization_id);

-- Duplicates of an existing unique index (same leading columns); they only add write cost.
DROP INDEX IF EXISTS public.idx_invitations_token;
DROP INDEX IF EXISTS public.idx_org_members_org;
DROP INDEX IF EXISTS public.idx_production_data_org;
DROP INDEX IF EXISTS public.idx_period_entries_source;