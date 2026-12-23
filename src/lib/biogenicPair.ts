import type { EmissionSource } from "@/data/ghgData";

export const BIOGENIC_SUFFIX = " — CO₂ biogênico";

/**
 * CO₂ biogênico gerado junto com uma fonte de combustão. As duas fontes descrevem o mesmo consumo, então
 * editar ou cancelar a parte fóssil precisa alcançar a biogênica. Só há par quando a correspondência é única.
 */
export function biogenicPair(sources: EmissionSource[], source: EmissionSource): EmissionSource | null {
  if (source.isBiomass) return null;
  const sameGroup = (s: EmissionSource) => s.scope === source.scope && s.categoryId === source.categoryId && s.inputUnit === source.inputUnit;
  const pairs = sources.filter(s => s.isBiomass && sameGroup(s) && s.source === source.source + BIOGENIC_SUFFIX);
  const owners = sources.filter(s => !s.isBiomass && sameGroup(s) && s.source === source.source);
  return pairs.length === 1 && owners.length === 1 ? pairs[0] : null;
}
