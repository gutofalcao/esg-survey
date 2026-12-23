import type { Organization } from "@/contexts/OrganizationContext";
import type { Tables } from "@/integrations/supabase/types";
import type { CompanyInfo, EmissionSource, ReductionAction, ReductionTarget } from "@/data/ghgData";
import { inventoryTotalByScope2Method, normalizeLegacyScope2Sources, type Scope2Method } from "@/lib/scope2";

export function clientReportIntensity(sources: EmissionSource[], production: { year: number; volume: number; unit: string }[], year: number, method: Scope2Method = "location") {
  const row = production.find(item => item.year === year && ["t", "toneladas"].includes(item.unit) && item.volume > 0);
  const total = inventoryTotalByScope2Method(sources, year, method);
  return row && total !== null ? total / row.volume : null;
}

export interface ClientReportRows {
  sources: Tables<"emission_sources">[];
  actions: Tables<"reduction_actions">[];
  targets: Tables<"reduction_targets">[];
  production: Tables<"production_data">[];
  certificates: Tables<"verification_certificates">[];
}

export function buildClientReport(org: Organization, rows: ClientReportRows, selectedYears: number[], gridFactors: Record<number, number> = {}) {
  const years = [...new Set(selectedYears)].filter(year => org.inventory_years.includes(year)).sort((a, b) => a - b);
  if (!years.length) throw new Error("Selecione ao menos um ano do inventário.");
  const active = <T extends { organization_id: string; deleted_at: string | null }>(items: T[]) =>
    items.filter(row => row.organization_id === org.id && row.deleted_at === null);
  const rawSources: EmissionSource[] = active(rows.sources).map(row => ({
    id: row.id, scope: row.scope as EmissionSource["scope"], categoryId: row.category_id,
    source: row.source, description: row.description, gas: row.gas as EmissionSource["gas"],
    inputUnit: row.input_unit, emissionFactor: row.emission_factor,
    emissionFactorUnit: row.emission_factor_unit, gwp: row.gwp, isBiomass: row.is_biomass,
    methodology: row.methodology,
    years: Object.fromEntries(Object.entries(row.years ?? {}).filter(([year]) => years.includes(Number(year)))) as EmissionSource["years"],
  })).filter(source => Object.keys(source.years).length > 0);
  const sources = normalizeLegacyScope2Sources(rawSources, gridFactors);
  const actions: ReductionAction[] = active(rows.actions).map(row => ({
    id: row.id, title: row.title, description: row.description, scope: row.scope as ReductionAction["scope"],
    categoryId: row.category_id, estimatedReduction: row.estimated_reduction,
    status: row.status as ReductionAction["status"], deadline: row.deadline,
    responsible: row.responsible, investmentBRL: row.investment_brl,
  }));
  const targets: ReductionTarget[] = active(rows.targets).map(row => ({
    id: row.id, scope: row.scope as ReductionTarget["scope"], baseYear: row.base_year,
    targetYear: row.target_year, reductionPercent: row.reduction_percent,
    type: row.type as ReductionTarget["type"], intensityMetric: row.intensity_metric ?? undefined,
  }));
  const companyInfo: CompanyInfo = {
    name: org.name, cnpj: org.cnpj, sector: org.sector,
    consolidationApproach: org.consolidation_approach as CompanyInfo["consolidationApproach"],
    baseYear: org.base_year, inventoryYears: years,
    responsiblePerson: org.responsible_person, responsibleEmail: org.responsible_email,
    logoPath: org.logo_path ?? null,
  };
  return { companyInfo, sources, actions, targets,
    production: active(rows.production).filter(row => years.includes(row.year)),
    certificates: active(rows.certificates),
  };
}