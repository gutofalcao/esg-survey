import type { Fuel } from "@/data/fuelDatabase";
import type { EmissionSource } from "@/data/ghgData";
import { combustionFactors, hasYearFactors } from "@/lib/emissionMath";

/** Fontes cujo fator precisa ser informado por ano: eletricidade da rede e misturas obrigatórias. */
export function usesYearFactors(source: EmissionSource): boolean {
  return hasYearFactors(source) || (source.scope === 2 && source.categoryId !== "energia_termica" && source.inputUnit === "MWh");
}

/** Combustível de mistura que gerou a fonte, reconhecido pela descrição gravada no lançamento. */
function blendOf(source: EmissionSource, fuels: Fuel[]): Fuel | undefined {
  return fuels.find(fuel => fuel.blend && fuel.unit === source.inputUnit && source.description.startsWith(`${fuel.name} (`));
}

/**
 * Fator a propor para um ano: o já registrado, o do SIN (Escopo 2) ou o da mistura vigente.
 * Sem referência devolve null, e a pessoa precisa informar: repetir o fator de outro ano seria silencioso.
 */
export function suggestedYearFactor(source: EmissionSource, year: number, refs: { sinFactors: Record<number, number>; fuels: Fuel[]; gwp: Record<string, number> }): number | null {
  const entry = source.years[year];
  // NaN: fonte antiga só de mercado, cujo fator de localização ainda não foi informado.
  if (entry && !Number.isNaN(entry.emissionFactor)) return entry.emissionFactor ?? source.emissionFactor;
  if (source.scope === 2) return refs.sinFactors[year] ?? null;
  const fuel = blendOf(source, refs.fuels);
  if (!fuel) return null;
  const factors = combustionFactors(fuel, year, { CH4: refs.gwp.CH4, N2O: refs.gwp.N2O });
  // Sem o ruído de ponto flutuante no campo de edição.
  return Number((source.isBiomass ? factors.biogenic : factors.fossil).toFixed(8));
}
