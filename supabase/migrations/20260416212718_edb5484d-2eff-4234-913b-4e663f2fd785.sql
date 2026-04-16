-- ============================================================
-- 1. ENUMS
-- ============================================================
CREATE TYPE public.app_role AS ENUM ('super_admin');
CREATE TYPE public.org_role AS ENUM ('owner', 'admin', 'editor', 'viewer');

-- ============================================================
-- 2. NEW TABLES
-- ============================================================

-- Organizations (tenants)
CREATE TABLE public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL DEFAULT '',
  cnpj text NOT NULL DEFAULT '',
  sector text NOT NULL DEFAULT '',
  consolidation_approach text NOT NULL DEFAULT 'controle_operacional',
  base_year integer NOT NULL DEFAULT 2024,
  inventory_years jsonb NOT NULL DEFAULT '[]'::jsonb,
  responsible_person text NOT NULL DEFAULT '',
  responsible_email text NOT NULL DEFAULT '',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Organization members (user ↔ org)
CREATE TABLE public.organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.org_role NOT NULL DEFAULT 'viewer',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

CREATE INDEX idx_org_members_user ON public.organization_members(user_id);
CREATE INDEX idx_org_members_org ON public.organization_members(organization_id);

-- Organization invitations
CREATE TABLE public.organization_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role public.org_role NOT NULL DEFAULT 'editor',
  token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  invited_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_invitations_email ON public.organization_invitations(lower(email));
CREATE INDEX idx_invitations_token ON public.organization_invitations(token);

-- Global app roles (super_admin)
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

-- ============================================================
-- 3. SECURITY DEFINER HELPERS (avoid RLS recursion)
-- ============================================================

CREATE OR REPLACE FUNCTION public.has_app_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.has_app_role(_user_id, 'super_admin'::public.app_role)
$$;

-- Returns true if user belongs to org (any role) OR is super admin
CREATE OR REPLACE FUNCTION public.is_org_member(_org_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT
    public.is_super_admin(_user_id)
    OR EXISTS (
      SELECT 1 FROM public.organization_members
      WHERE organization_id = _org_id AND user_id = _user_id
    )
$$;

-- Returns the user's role within an org (or 'owner' if super_admin)
CREATE OR REPLACE FUNCTION public.org_role_of(_org_id uuid, _user_id uuid)
RETURNS public.org_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT CASE
    WHEN public.is_super_admin(_user_id) THEN 'owner'::public.org_role
    ELSE (
      SELECT role FROM public.organization_members
      WHERE organization_id = _org_id AND user_id = _user_id
      LIMIT 1
    )
  END
$$;

-- True if user can WRITE in org (owner/admin/editor or super_admin)
CREATE OR REPLACE FUNCTION public.can_write_org(_org_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.org_role_of(_org_id, _user_id) IN ('owner','admin','editor')
$$;

-- True if user can MANAGE org (owner/admin or super_admin)
CREATE OR REPLACE FUNCTION public.can_manage_org(_org_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.org_role_of(_org_id, _user_id) IN ('owner','admin')
$$;

-- ============================================================
-- 4. UPDATED_AT TRIGGERS
-- ============================================================
CREATE TRIGGER trg_organizations_updated
BEFORE UPDATE ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================
-- 5. ENABLE RLS
-- ============================================================
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 6. RLS POLICIES — organizations
-- ============================================================
CREATE POLICY "Members can view their organizations"
  ON public.organizations FOR SELECT TO authenticated
  USING (public.is_org_member(id, auth.uid()));

CREATE POLICY "Authenticated users can create organizations"
  ON public.organizations FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Admins can update their organizations"
  ON public.organizations FOR UPDATE TO authenticated
  USING (public.can_manage_org(id, auth.uid()))
  WITH CHECK (public.can_manage_org(id, auth.uid()));

CREATE POLICY "Owners and super_admin can delete organizations"
  ON public.organizations FOR DELETE TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.org_role_of(id, auth.uid()) = 'owner'
  );

-- ============================================================
-- 7. RLS POLICIES — organization_members
-- ============================================================
CREATE POLICY "Members can view membership of their orgs"
  ON public.organization_members FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_org_member(organization_id, auth.uid())
  );

CREATE POLICY "Admins can add members"
  ON public.organization_members FOR INSERT TO authenticated
  WITH CHECK (
    public.can_manage_org(organization_id, auth.uid())
    -- Allow self-insert as owner when creating a new org (handled via trigger below)
    OR user_id = auth.uid()
  );

CREATE POLICY "Admins can update member roles"
  ON public.organization_members FOR UPDATE TO authenticated
  USING (public.can_manage_org(organization_id, auth.uid()))
  WITH CHECK (public.can_manage_org(organization_id, auth.uid()));

CREATE POLICY "Admins can remove members or self leave"
  ON public.organization_members FOR DELETE TO authenticated
  USING (
    public.can_manage_org(organization_id, auth.uid())
    OR user_id = auth.uid()
  );

-- ============================================================
-- 8. RLS POLICIES — organization_invitations
-- ============================================================
CREATE POLICY "Admins can view org invitations; invitee can view their own"
  ON public.organization_invitations FOR SELECT TO authenticated
  USING (
    public.can_manage_org(organization_id, auth.uid())
    OR lower(email) = lower(coalesce((auth.jwt() ->> 'email'), ''))
  );

CREATE POLICY "Admins can create invitations"
  ON public.organization_invitations FOR INSERT TO authenticated
  WITH CHECK (public.can_manage_org(organization_id, auth.uid()));

CREATE POLICY "Admins can update invitations; invitee can mark accepted"
  ON public.organization_invitations FOR UPDATE TO authenticated
  USING (
    public.can_manage_org(organization_id, auth.uid())
    OR lower(email) = lower(coalesce((auth.jwt() ->> 'email'), ''))
  )
  WITH CHECK (
    public.can_manage_org(organization_id, auth.uid())
    OR lower(email) = lower(coalesce((auth.jwt() ->> 'email'), ''))
  );

CREATE POLICY "Admins can delete invitations"
  ON public.organization_invitations FOR DELETE TO authenticated
  USING (public.can_manage_org(organization_id, auth.uid()));

-- ============================================================
-- 9. RLS POLICIES — user_roles
-- ============================================================
CREATE POLICY "Users can view own roles"
  ON public.user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_super_admin(auth.uid()));

CREATE POLICY "Only super_admin can manage roles"
  ON public.user_roles FOR ALL TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- ============================================================
-- 10. AUTO-MEMBERSHIP ON ORG CREATION
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_organization()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.created_by IS NOT NULL THEN
    INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (NEW.id, NEW.created_by, 'owner')
    ON CONFLICT (organization_id, user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_new_organization
AFTER INSERT ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.handle_new_organization();

-- ============================================================
-- 11. ACCEPT INVITATION RPC
-- ============================================================
CREATE OR REPLACE FUNCTION public.accept_invitation(_token text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  inv public.organization_invitations%ROWTYPE;
  user_email text;
BEGIN
  SELECT * INTO inv FROM public.organization_invitations
  WHERE token = _token LIMIT 1;

  IF NOT FOUND THEN RAISE EXCEPTION 'Convite invalido'; END IF;
  IF inv.accepted_at IS NOT NULL THEN RAISE EXCEPTION 'Convite ja utilizado'; END IF;
  IF inv.expires_at < now() THEN RAISE EXCEPTION 'Convite expirado'; END IF;

  user_email := lower(coalesce((auth.jwt() ->> 'email'), ''));
  IF user_email = '' OR user_email <> lower(inv.email) THEN
    RAISE EXCEPTION 'O e-mail logado nao corresponde ao convite';
  END IF;

  INSERT INTO public.organization_members (organization_id, user_id, role)
  VALUES (inv.organization_id, auth.uid(), inv.role)
  ON CONFLICT (organization_id, user_id) DO UPDATE SET role = EXCLUDED.role;

  UPDATE public.organization_invitations
  SET accepted_at = now()
  WHERE id = inv.id;

  RETURN inv.organization_id;
END;
$$;

-- ============================================================
-- 12. ADD organization_id TO EXISTING DATA TABLES
-- ============================================================
ALTER TABLE public.emission_sources           ADD COLUMN organization_id uuid;
ALTER TABLE public.reduction_actions          ADD COLUMN organization_id uuid;
ALTER TABLE public.reduction_targets          ADD COLUMN organization_id uuid;
ALTER TABLE public.production_data            ADD COLUMN organization_id uuid;
ALTER TABLE public.verification_certificates  ADD COLUMN organization_id uuid;

-- ============================================================
-- 13. MIGRATE EXISTING DATA TO A DEMO ORG
-- ============================================================
DO $$
DECLARE
  demo_org_id uuid;
  existing_company RECORD;
BEGIN
  -- Pull existing company_info if present
  SELECT * INTO existing_company FROM public.company_info LIMIT 1;

  INSERT INTO public.organizations
    (name, cnpj, sector, consolidation_approach, base_year, inventory_years, responsible_person, responsible_email)
  VALUES (
    COALESCE(NULLIF(existing_company.name, ''), 'EcoIndustria Demo'),
    COALESCE(existing_company.cnpj, ''),
    COALESCE(existing_company.sector, ''),
    COALESCE(existing_company.consolidation_approach, 'controle_operacional'),
    COALESCE(existing_company.base_year, 2024),
    COALESCE(existing_company.inventory_years, '[2024,2025,2026]'::jsonb),
    COALESCE(existing_company.responsible_person, ''),
    COALESCE(existing_company.responsible_email, '')
  )
  RETURNING id INTO demo_org_id;

  UPDATE public.emission_sources          SET organization_id = demo_org_id WHERE organization_id IS NULL;
  UPDATE public.reduction_actions         SET organization_id = demo_org_id WHERE organization_id IS NULL;
  UPDATE public.reduction_targets         SET organization_id = demo_org_id WHERE organization_id IS NULL;
  UPDATE public.production_data           SET organization_id = demo_org_id WHERE organization_id IS NULL;
  UPDATE public.verification_certificates SET organization_id = demo_org_id WHERE organization_id IS NULL;
END $$;

-- Now make organization_id required and FK-bound
ALTER TABLE public.emission_sources
  ALTER COLUMN organization_id SET NOT NULL,
  ADD CONSTRAINT fk_emission_sources_org FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.reduction_actions
  ALTER COLUMN organization_id SET NOT NULL,
  ADD CONSTRAINT fk_reduction_actions_org FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.reduction_targets
  ALTER COLUMN organization_id SET NOT NULL,
  ADD CONSTRAINT fk_reduction_targets_org FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.production_data
  ALTER COLUMN organization_id SET NOT NULL,
  ADD CONSTRAINT fk_production_data_org FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;
ALTER TABLE public.verification_certificates
  ALTER COLUMN organization_id SET NOT NULL,
  ADD CONSTRAINT fk_verification_certs_org FOREIGN KEY (organization_id) REFERENCES public.organizations(id) ON DELETE CASCADE;

-- production_data uniqueness must be per-org now
ALTER TABLE public.production_data DROP CONSTRAINT IF EXISTS production_data_year_key;
ALTER TABLE public.production_data ADD CONSTRAINT production_data_org_year_unique UNIQUE (organization_id, year);

CREATE INDEX IF NOT EXISTS idx_emission_sources_org   ON public.emission_sources(organization_id);
CREATE INDEX IF NOT EXISTS idx_reduction_actions_org  ON public.reduction_actions(organization_id);
CREATE INDEX IF NOT EXISTS idx_reduction_targets_org  ON public.reduction_targets(organization_id);
CREATE INDEX IF NOT EXISTS idx_production_data_org    ON public.production_data(organization_id);
CREATE INDEX IF NOT EXISTS idx_verif_certs_org        ON public.verification_certificates(organization_id);

-- ============================================================
-- 14. REPLACE OLD RLS POLICIES ON DATA TABLES (org-scoped)
-- ============================================================
-- emission_sources
DROP POLICY IF EXISTS "Authenticated users can manage emission_sources" ON public.emission_sources;
CREATE POLICY "Members can read emission_sources"
  ON public.emission_sources FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id, auth.uid()));
CREATE POLICY "Editors can write emission_sources"
  ON public.emission_sources FOR INSERT TO authenticated
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));
CREATE POLICY "Editors can update emission_sources"
  ON public.emission_sources FOR UPDATE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()))
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));
CREATE POLICY "Editors can delete emission_sources"
  ON public.emission_sources FOR DELETE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()));

-- reduction_actions
DROP POLICY IF EXISTS "Authenticated users can manage reduction_actions" ON public.reduction_actions;
CREATE POLICY "Members can read reduction_actions"
  ON public.reduction_actions FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id, auth.uid()));
CREATE POLICY "Editors can write reduction_actions"
  ON public.reduction_actions FOR INSERT TO authenticated
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));
CREATE POLICY "Editors can update reduction_actions"
  ON public.reduction_actions FOR UPDATE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()))
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));
CREATE POLICY "Editors can delete reduction_actions"
  ON public.reduction_actions FOR DELETE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()));

-- reduction_targets
DROP POLICY IF EXISTS "Authenticated users can manage reduction_targets" ON public.reduction_targets;
CREATE POLICY "Members can read reduction_targets"
  ON public.reduction_targets FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id, auth.uid()));
CREATE POLICY "Editors can write reduction_targets"
  ON public.reduction_targets FOR INSERT TO authenticated
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));
CREATE POLICY "Editors can update reduction_targets"
  ON public.reduction_targets FOR UPDATE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()))
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));
CREATE POLICY "Editors can delete reduction_targets"
  ON public.reduction_targets FOR DELETE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()));

-- production_data
DROP POLICY IF EXISTS "Authenticated users can manage production_data" ON public.production_data;
CREATE POLICY "Members can read production_data"
  ON public.production_data FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id, auth.uid()));
CREATE POLICY "Editors can write production_data"
  ON public.production_data FOR INSERT TO authenticated
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));
CREATE POLICY "Editors can update production_data"
  ON public.production_data FOR UPDATE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()))
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));
CREATE POLICY "Editors can delete production_data"
  ON public.production_data FOR DELETE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()));

-- verification_certificates
DROP POLICY IF EXISTS "Authenticated users can manage verification_certificates" ON public.verification_certificates;
CREATE POLICY "Members can read verification_certificates"
  ON public.verification_certificates FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id, auth.uid()));
CREATE POLICY "Editors can write verification_certificates"
  ON public.verification_certificates FOR INSERT TO authenticated
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));
CREATE POLICY "Editors can update verification_certificates"
  ON public.verification_certificates FOR UPDATE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()))
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));
CREATE POLICY "Editors can delete verification_certificates"
  ON public.verification_certificates FOR DELETE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()));

-- ============================================================
-- 15. STORAGE POLICIES — certificates bucket per-org folder
-- ============================================================
-- Convention: file path = "<organization_id>/<filename>"
DROP POLICY IF EXISTS "Authenticated users can read certificates" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload certificates" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can delete certificates" ON storage.objects;

CREATE POLICY "Members can read certificate files"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'certificates'
    AND public.is_org_member(((storage.foldername(name))[1])::uuid, auth.uid())
  );

CREATE POLICY "Editors can upload certificate files"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'certificates'
    AND public.can_write_org(((storage.foldername(name))[1])::uuid, auth.uid())
  );

CREATE POLICY "Editors can update certificate files"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'certificates'
    AND public.can_write_org(((storage.foldername(name))[1])::uuid, auth.uid())
  );

CREATE POLICY "Editors can delete certificate files"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'certificates'
    AND public.can_write_org(((storage.foldername(name))[1])::uuid, auth.uid())
  );

-- ============================================================
-- 16. DROP OLD company_info TABLE
-- ============================================================
DROP TABLE IF EXISTS public.company_info;