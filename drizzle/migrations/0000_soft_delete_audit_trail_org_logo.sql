ALTER TABLE public.emission_sources ADD COLUMN IF NOT EXISTS deleted_at timestamptz, ADD COLUMN IF NOT EXISTS deleted_by uuid;
ALTER TABLE public.reduction_actions ADD COLUMN IF NOT EXISTS deleted_at timestamptz, ADD COLUMN IF NOT EXISTS deleted_by uuid;
ALTER TABLE public.reduction_targets ADD COLUMN IF NOT EXISTS deleted_at timestamptz, ADD COLUMN IF NOT EXISTS deleted_by uuid;
ALTER TABLE public.production_data ADD COLUMN IF NOT EXISTS deleted_at timestamptz, ADD COLUMN IF NOT EXISTS deleted_by uuid;
ALTER TABLE public.period_entries ADD COLUMN IF NOT EXISTS deleted_at timestamptz, ADD COLUMN IF NOT EXISTS deleted_by uuid;
ALTER TABLE public.verification_certificates ADD COLUMN IF NOT EXISTS deleted_at timestamptz, ADD COLUMN IF NOT EXISTS deleted_by uuid;
ALTER TABLE public.organization_invitations ADD COLUMN IF NOT EXISTS revoked_at timestamptz;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS logo_path text;

REVOKE DELETE ON public.emission_sources, public.reduction_actions, public.reduction_targets,
  public.production_data, public.period_entries, public.verification_certificates,
  public.organization_invitations FROM authenticated, anon;

ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS organization_id uuid;
CREATE INDEX IF NOT EXISTS idx_audit_logs_org_created ON public.audit_logs (organization_id, created_at DESC);
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
REVOKE INSERT, UPDATE, DELETE ON public.audit_logs FROM authenticated, anon;
DROP POLICY IF EXISTS "Super admins can read audit logs" ON public.audit_logs;
CREATE POLICY "Super admins and org managers can read audit logs"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (
    (select public.is_super_admin((select auth.uid())))
    OR (organization_id IS NOT NULL AND public.can_manage_org(organization_id, (select auth.uid())))
  );

CREATE OR REPLACE FUNCTION public.prevent_audit_mutation()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Registros de auditoria são imutáveis.';
END;
$$;
DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER trg_audit_logs_immutable BEFORE UPDATE OR DELETE ON public.audit_logs
FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_mutation();

CREATE OR REPLACE FUNCTION public.log_inventory_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_row jsonb; v_old jsonb; v_org uuid; v_action text; v_label text; v_changes jsonb; v_details jsonb;
BEGIN
  IF TG_OP = 'DELETE' THEN v_row := to_jsonb(OLD) - 'token'; ELSE v_row := to_jsonb(NEW) - 'token'; END IF;
  IF TG_OP = 'UPDATE' THEN v_old := to_jsonb(OLD) - 'token'; END IF;

  IF TG_TABLE_NAME = 'organizations' THEN v_org := (v_row->>'id')::uuid;
  ELSE v_org := nullif(v_row->>'organization_id', '')::uuid; END IF;

  IF TG_OP = 'INSERT' THEN v_action := 'create';
  ELSIF TG_OP = 'DELETE' THEN v_action := 'delete';
  ELSIF (v_old->>'deleted_at') IS NULL AND (v_row->>'deleted_at') IS NOT NULL THEN v_action := 'cancel';
  ELSIF (v_old->>'deleted_at') IS NOT NULL AND (v_row->>'deleted_at') IS NULL THEN v_action := 'restore';
  ELSIF (v_old->>'revoked_at') IS NULL AND (v_row->>'revoked_at') IS NOT NULL THEN v_action := 'revoke';
  ELSE v_action := 'update'; END IF;

  IF TG_OP = 'UPDATE' THEN
    SELECT coalesce(jsonb_object_agg(n.key, jsonb_build_object('de', v_old->n.key, 'para', n.value)), '{}'::jsonb)
      INTO v_changes
      FROM jsonb_each(v_row) n
      WHERE n.key <> 'updated_at' AND (v_old->n.key) IS DISTINCT FROM n.value;
    IF v_changes = '{}'::jsonb THEN RETURN NULL; END IF;
    v_details := jsonb_build_object('alteracoes', v_changes);
  ELSIF TG_OP = 'INSERT' THEN
    v_details := jsonb_build_object('novo', v_row);
  ELSE
    v_details := jsonb_build_object('anterior', v_row);
  END IF;

  v_label := coalesce(
    nullif(v_row->>'source', ''), nullif(v_row->>'title', ''), nullif(v_row->>'file_name', ''),
    nullif(v_row->>'email', ''), nullif(v_row->>'name', ''),
    CASE WHEN v_row ? 'year' THEN 'Ano ' || (v_row->>'year') END,
    TG_TABLE_NAME);

  INSERT INTO public.audit_logs (action, target_type, target_id, target_label, actor_id, actor_email, organization_id, details)
  VALUES (v_action, TG_TABLE_NAME, v_row->>'id', v_label, auth.uid(),
          lower(coalesce((auth.jwt() ->> 'email'), '')), v_org, v_details);
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.log_inventory_change() FROM public, anon, authenticated;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['emission_sources','reduction_actions','reduction_targets','production_data',
                           'period_entries','verification_certificates','organization_members','organization_invitations']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_audit ON public.%I', t, t);
    EXECUTE format('CREATE TRIGGER trg_%s_audit AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.log_inventory_change()', t, t);
  END LOOP;
END $$;
DROP TRIGGER IF EXISTS trg_organizations_audit ON public.organizations;
CREATE TRIGGER trg_organizations_audit AFTER UPDATE ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.log_inventory_change();