-- Periodicidade configurável por fonte de emissão
ALTER TABLE public.emission_sources
  ADD COLUMN IF NOT EXISTS monitoring_frequency text NOT NULL DEFAULT 'anual';

-- Lançamentos periódicos (mensais/trimestrais/anuais) por fonte
CREATE TABLE IF NOT EXISTS public.period_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  source_id uuid NOT NULL REFERENCES public.emission_sources(id) ON DELETE CASCADE,
  year int NOT NULL,
  period_type text NOT NULL DEFAULT 'monthly', -- monthly | quarterly | annual
  period_index int NOT NULL,                   -- 1..12 mensal | 1..4 trimestral | 1 anual
  activity_value double precision NOT NULL DEFAULT 0,
  emission_kgco2e double precision NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft',        -- draft | review | closed
  notes text NOT NULL DEFAULT '',
  submitted_by uuid,
  submitted_at timestamptz,
  reviewed_by uuid,
  reviewed_at timestamptz,
  closed_by uuid,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_id, year, period_type, period_index)
);

CREATE INDEX IF NOT EXISTS idx_period_entries_org_year ON public.period_entries(organization_id, year);
CREATE INDEX IF NOT EXISTS idx_period_entries_source ON public.period_entries(source_id);

ALTER TABLE public.period_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can read period_entries"
  ON public.period_entries FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id, auth.uid()));

CREATE POLICY "Editors can insert period_entries"
  ON public.period_entries FOR INSERT TO authenticated
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));

CREATE POLICY "Editors can update period_entries"
  ON public.period_entries FOR UPDATE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()))
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));

CREATE POLICY "Editors can delete period_entries"
  ON public.period_entries FOR DELETE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()));

CREATE TRIGGER trg_period_entries_updated_at
  BEFORE UPDATE ON public.period_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Metas mensais por escopo (orçamento de carbono)
CREATE TABLE IF NOT EXISTS public.monthly_targets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL,
  year int NOT NULL,
  month int NOT NULL CHECK (month BETWEEN 1 AND 12),
  scope int,                                   -- NULL = total
  target_tco2e double precision NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, year, month, scope)
);

ALTER TABLE public.monthly_targets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members can read monthly_targets"
  ON public.monthly_targets FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id, auth.uid()));

CREATE POLICY "Editors can write monthly_targets"
  ON public.monthly_targets FOR INSERT TO authenticated
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));

CREATE POLICY "Editors can update monthly_targets"
  ON public.monthly_targets FOR UPDATE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()))
  WITH CHECK (public.can_write_org(organization_id, auth.uid()));

CREATE POLICY "Editors can delete monthly_targets"
  ON public.monthly_targets FOR DELETE TO authenticated
  USING (public.can_write_org(organization_id, auth.uid()));

CREATE TRIGGER trg_monthly_targets_updated_at
  BEFORE UPDATE ON public.monthly_targets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();