import type { EmissionSource } from "@/data/ghgData";

/**
 * Verdadeiro quando alguma fonte tem consumo ou emissão no ano. Um ano inteiro zerado não conta: os
 * formulários antigos gravavam zero nos anos em branco, e aceitá-los leria anos vazios como 100% de redução.
 */
export function hasYearData(sources: EmissionSource[], year: number): boolean {
  return sources.some(s => !s.isBiomass && s.years[year] !== undefined && (s.years[year].activityData > 0 || s.years[year].emission > 0));
}

/** Verdadeiro quando o escopo tem algum lançamento no ano, inclusive zero informado. */
export function hasScopeData(sources: EmissionSource[], scope: number, year: number): boolean {
  return sources.some(s => s.scope === scope && !s.isBiomass && s.years[year] !== undefined);
}

/**
 * Último ano com dados. Metas e indicadores usam este ano, e não o calendário: na virada do ano o
 * inventário novo está vazio e seria lido como 100% de redução.
 */
export function latestYearWithData(sources: EmissionSource[], years?: number[]): number | null {
  const candidates = years ?? sources.flatMap(s => Object.keys(s.years).map(Number));
  const filled = [...new Set(candidates)].filter(year => hasYearData(sources, year));
  return filled.length ? Math.max(...filled) : null;
}
