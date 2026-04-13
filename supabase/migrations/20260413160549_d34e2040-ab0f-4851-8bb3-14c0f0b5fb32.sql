
-- Timestamp trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Company Info
CREATE TABLE public.company_info (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  cnpj TEXT NOT NULL DEFAULT '',
  sector TEXT NOT NULL DEFAULT '',
  consolidation_approach TEXT NOT NULL DEFAULT 'controle_operacional',
  base_year INT NOT NULL DEFAULT 2024,
  inventory_years JSONB NOT NULL DEFAULT '[]',
  responsible_person TEXT NOT NULL DEFAULT '',
  responsible_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.company_info ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can manage company_info" ON public.company_info FOR ALL USING (true) WITH CHECK (true);
CREATE TRIGGER update_company_info_updated_at BEFORE UPDATE ON public.company_info FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Emission Sources
CREATE TABLE public.emission_sources (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  scope INT NOT NULL,
  category_id TEXT NOT NULL,
  source TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  gas TEXT NOT NULL DEFAULT 'CO2',
  input_unit TEXT NOT NULL DEFAULT 'tCO2e',
  emission_factor DOUBLE PRECISION NOT NULL DEFAULT 1,
  emission_factor_unit TEXT NOT NULL DEFAULT '',
  gwp DOUBLE PRECISION NOT NULL DEFAULT 1,
  years JSONB NOT NULL DEFAULT '{}',
  is_biomass BOOLEAN NOT NULL DEFAULT false,
  methodology TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.emission_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can manage emission_sources" ON public.emission_sources FOR ALL USING (true) WITH CHECK (true);
CREATE TRIGGER update_emission_sources_updated_at BEFORE UPDATE ON public.emission_sources FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Reduction Targets
CREATE TABLE public.reduction_targets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  scope INT NOT NULL,
  base_year INT NOT NULL,
  target_year INT NOT NULL,
  reduction_percent DOUBLE PRECISION NOT NULL,
  type TEXT NOT NULL DEFAULT 'absoluta',
  intensity_metric TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.reduction_targets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can manage reduction_targets" ON public.reduction_targets FOR ALL USING (true) WITH CHECK (true);
CREATE TRIGGER update_reduction_targets_updated_at BEFORE UPDATE ON public.reduction_targets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Reduction Actions
CREATE TABLE public.reduction_actions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  scope INT NOT NULL,
  category_id TEXT NOT NULL,
  estimated_reduction DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'planejada',
  deadline TEXT NOT NULL DEFAULT '',
  responsible TEXT NOT NULL DEFAULT '',
  investment_brl DOUBLE PRECISION NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.reduction_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can manage reduction_actions" ON public.reduction_actions FOR ALL USING (true) WITH CHECK (true);
CREATE TRIGGER update_reduction_actions_updated_at BEFORE UPDATE ON public.reduction_actions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
