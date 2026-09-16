-- ============ Bases de referência globais ============

CREATE TABLE public.ref_emission_factors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  name text NOT NULL,
  category text NOT NULL DEFAULT 'fossil_liquid',
  unit text NOT NULL,
  density double precision,
  co2_ef double precision NOT NULL DEFAULT 0,
  ch4_ef double precision NOT NULL DEFAULT 0,
  n2o_ef double precision NOT NULL DEFAULT 0,
  co2_biogenic double precision,
  source text NOT NULL DEFAULT '',
  version text NOT NULL DEFAULT '',
  valid_from date,
  notes text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ref_grid_factors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  year integer NOT NULL UNIQUE,
  factor_tco2_mwh double precision NOT NULL,
  source text NOT NULL DEFAULT 'MCTI',
  notes text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ref_gwp_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gas text NOT NULL,
  gwp double precision NOT NULL,
  reference_set text NOT NULL DEFAULT 'AR5',
  notes text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (gas, reference_set)
);

CREATE TABLE public.ref_methodology_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  publisher text NOT NULL DEFAULT '',
  version text NOT NULL DEFAULT '',
  url text NOT NULL DEFAULT '',
  published_at date,
  notes text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ Grants ============
GRANT SELECT ON public.ref_emission_factors TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.ref_emission_factors TO authenticated;
GRANT ALL ON public.ref_emission_factors TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ref_grid_factors TO authenticated;
GRANT ALL ON public.ref_grid_factors TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ref_gwp_values TO authenticated;
GRANT ALL ON public.ref_gwp_values TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ref_methodology_sources TO authenticated;
GRANT ALL ON public.ref_methodology_sources TO service_role;

-- ============ RLS ============
ALTER TABLE public.ref_emission_factors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ref_grid_factors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ref_gwp_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ref_methodology_sources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ref_ef_read" ON public.ref_emission_factors FOR SELECT TO authenticated USING (true);
CREATE POLICY "ref_ef_insert" ON public.ref_emission_factors FOR INSERT TO authenticated WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "ref_ef_update" ON public.ref_emission_factors FOR UPDATE TO authenticated USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "ref_ef_delete" ON public.ref_emission_factors FOR DELETE TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "ref_grid_read" ON public.ref_grid_factors FOR SELECT TO authenticated USING (true);
CREATE POLICY "ref_grid_insert" ON public.ref_grid_factors FOR INSERT TO authenticated WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "ref_grid_update" ON public.ref_grid_factors FOR UPDATE TO authenticated USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "ref_grid_delete" ON public.ref_grid_factors FOR DELETE TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "ref_gwp_read" ON public.ref_gwp_values FOR SELECT TO authenticated USING (true);
CREATE POLICY "ref_gwp_insert" ON public.ref_gwp_values FOR INSERT TO authenticated WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "ref_gwp_update" ON public.ref_gwp_values FOR UPDATE TO authenticated USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "ref_gwp_delete" ON public.ref_gwp_values FOR DELETE TO authenticated USING (public.is_super_admin(auth.uid()));

CREATE POLICY "ref_src_read" ON public.ref_methodology_sources FOR SELECT TO authenticated USING (true);
CREATE POLICY "ref_src_insert" ON public.ref_methodology_sources FOR INSERT TO authenticated WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "ref_src_update" ON public.ref_methodology_sources FOR UPDATE TO authenticated USING (public.is_super_admin(auth.uid())) WITH CHECK (public.is_super_admin(auth.uid()));
CREATE POLICY "ref_src_delete" ON public.ref_methodology_sources FOR DELETE TO authenticated USING (public.is_super_admin(auth.uid()));

-- ============ updated_at ============
CREATE TRIGGER trg_ref_ef_updated BEFORE UPDATE ON public.ref_emission_factors FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_ref_grid_updated BEFORE UPDATE ON public.ref_grid_factors FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_ref_gwp_updated BEFORE UPDATE ON public.ref_gwp_values FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER trg_ref_src_updated BEFORE UPDATE ON public.ref_methodology_sources FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ Auditoria ============
CREATE OR REPLACE FUNCTION public.log_reference_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_action text;
  v_label text;
  v_id text;
  v_details jsonb;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_action := 'create_reference';
    v_details := jsonb_build_object('new', to_jsonb(NEW));
    v_id := (to_jsonb(NEW) ->> 'id');
  ELSIF TG_OP = 'UPDATE' THEN
    v_action := 'update_reference';
    v_details := jsonb_build_object('old', to_jsonb(OLD), 'new', to_jsonb(NEW));
    v_id := (to_jsonb(NEW) ->> 'id');
  ELSE
    v_action := 'delete_reference';
    v_details := jsonb_build_object('old', to_jsonb(OLD));
    v_id := (to_jsonb(OLD) ->> 'id');
  END IF;

  v_label := coalesce(
    (to_jsonb(coalesce(NEW, OLD)) ->> 'name'),
    (to_jsonb(coalesce(NEW, OLD)) ->> 'gas'),
    (to_jsonb(coalesce(NEW, OLD)) ->> 'year'),
    TG_TABLE_NAME
  );

  INSERT INTO public.audit_logs (action, target_type, target_id, target_label, actor_id, actor_email, details)
  VALUES (v_action, TG_TABLE_NAME, v_id, v_label, auth.uid(), lower(coalesce((auth.jwt() ->> 'email'), '')), v_details);

  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_ref_ef_audit AFTER INSERT OR UPDATE OR DELETE ON public.ref_emission_factors FOR EACH ROW EXECUTE FUNCTION public.log_reference_change();
CREATE TRIGGER trg_ref_grid_audit AFTER INSERT OR UPDATE OR DELETE ON public.ref_grid_factors FOR EACH ROW EXECUTE FUNCTION public.log_reference_change();
CREATE TRIGGER trg_ref_gwp_audit AFTER INSERT OR UPDATE OR DELETE ON public.ref_gwp_values FOR EACH ROW EXECUTE FUNCTION public.log_reference_change();
CREATE TRIGGER trg_ref_src_audit AFTER INSERT OR UPDATE OR DELETE ON public.ref_methodology_sources FOR EACH ROW EXECUTE FUNCTION public.log_reference_change();