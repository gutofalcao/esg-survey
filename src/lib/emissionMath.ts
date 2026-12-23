import type { EmissionSource, GHGGas } from "@/data/ghgData";
import type { Fuel } from "@/data/fuelDatabase";

// Único lugar onde a emissão de uma fonte é calculada. Resultado sempre em tCO₂e.

export type FactorMass = "kg" | "t";
export type YearEntry = EmissionSource["years"][number];
type FactorSpec = Pick<EmissionSource, "inputUnit" | "emissionFactor" | "emissionFactorUnit" | "gwp">;

/** Massa em que o fator está expresso: unidade iniciada por "t" (tCO2/MWh, tCO2e/t) é tonelada; as demais, quilograma. */
export function factorMass(unit: string | null | undefined): FactorMass {
  return (unit ?? "").trim().toLowerCase().startsWith("t") ? "t" : "kg";
}

/** Emissão em tCO₂e: dado já em tCO₂e é repetido; fator em t não é dividido; fator em kg é dividido por 1000. */
export function emissionTonnes(activity: number, spec: FactorSpec): number {
  if (!Number.isFinite(activity)) return 0;
  if (spec.inputUnit === "tCO2e") return activity;
  const raw = activity * spec.emissionFactor * spec.gwp;
  return factorMass(spec.emissionFactorUnit) === "t" ? raw : raw / 1000;
}

/** Emissão de um ano, respeitando o fator próprio do ano quando ele existe (ex.: fator do SIN). */
export function yearEmission(source: EmissionSource, year: number, activity: number): number {
  const emissionFactor = source.years[year]?.emissionFactor ?? source.emissionFactor;
  return emissionTonnes(activity, { ...source, emissionFactor });
}

/** Emissão em kgCO₂e de um lançamento periódico (mensal, trimestral ou anual). */
export function periodEmissionKg(source: EmissionSource, year: number, activity: number): number {
  return yearEmission(source, year, activity) * 1000;
}

/**
 * Recalcula a fonte após a edição na tabela. Só muda o que foi editado: um ano cujo dado de atividade
 * não mudou mantém a emissão registrada, e o fator próprio de cada ano é preservado enquanto o fator
 * da fonte não for alterado.
 */
export function recalculateYears(
  original: EmissionSource,
  edited: { emissionFactor: number; activity: Record<number, number> },
): EmissionSource["years"] {
  const factorChanged = edited.emissionFactor !== original.emissionFactor;
  const years: EmissionSource["years"] = {};
  for (const [key, activityData] of Object.entries(edited.activity)) {
    const year = Number(key);
    const previous = original.years[year];
    if (!factorChanged && previous && previous.activityData === activityData) { years[year] = previous; continue; }
    const yearFactor = factorChanged ? undefined : previous?.emissionFactor;
    const emission = emissionTonnes(activityData, { ...original, emissionFactor: yearFactor ?? edited.emissionFactor });
    const updated: EmissionSource["years"][number] = yearFactor === undefined
      ? { activityData, emission }
      : { activityData, emission, emissionFactor: yearFactor };
    if (previous?.marketEmissionFactor !== undefined) {
      updated.marketEmissionFactor = previous.marketEmissionFactor;
      updated.marketEmission = emissionTonnes(activityData, { ...original, emissionFactor: previous.marketEmissionFactor });
      if (previous.marketInstrument) updated.marketInstrument = previous.marketInstrument;
    }
    years[year] = updated;
  }
  return years;
}

/** Gás do inventário correspondente ao refrigerante escolhido. */
export function refrigerantGas(name: string): GHGGas {
  const n = name.toUpperCase().replace(/[₂]/g, "2").replace(/[₆]/g, "6").replace(/[₃]/g, "3");
  if (n.includes("SF6")) return "SF6";
  if (n.includes("NF3")) return "NF3";
  if (n.includes("PFC")) return "PFCs";
  if (n.startsWith("CO2")) return "CO2";
  return "HFCs";
}

export interface CombustionInput {
  categoryId: "combustao_estacionaria" | "combustao_movel";
  name: string;
  description: string;
  methodology: string;
  /** Consumo por ano, na unidade do combustível. */
  activity: Record<number, number>;
  /** Fator de CO₂ fóssil informado pelo usuário (kg por unidade); sem ele vale o fator do combustível. */
  co2Factor?: number;
  gwp: { CH4: number; N2O: number };
  newId?: () => string;
}

/**
 * Fontes geradas por uma queima de combustível, conforme o GHG Protocol:
 * - CO₂ fóssil + CH₄ + N₂O entram no Escopo 1, em um fator único de kgCO₂e por unidade;
 * - o CO₂ biogênico (biomassa ou a fração renovável de misturas) vira uma fonte à parte, fora dos totais.
 */
export function combustionSources(fuel: Fuel, input: CombustionInput): EmissionSource[] {
  const newId = input.newId ?? (() => crypto.randomUUID());
  const build = (factor: number, extra: Pick<EmissionSource, "source" | "description" | "emissionFactorUnit" | "isBiomass">): EmissionSource => {
    const spec = { inputUnit: fuel.unit, emissionFactor: factor, emissionFactorUnit: extra.emissionFactorUnit, gwp: 1 };
    return {
      id: newId(), scope: 1, categoryId: input.categoryId, gas: "CO2", methodology: input.methodology, ...spec, ...extra,
      years: Object.fromEntries(Object.entries(input.activity).map(([year, activityData]) => [year, { activityData, emission: emissionTonnes(activityData, spec) }])),
    };
  };
  const detail = input.description ? ` – ${input.description}` : "";
  const fossil = (input.co2Factor ?? fuel.co2_ef) + fuel.ch4_ef * input.gwp.CH4 + fuel.n2o_ef * input.gwp.N2O;
  const sources: EmissionSource[] = [];
  if (fossil > 0) sources.push(build(fossil, {
    source: input.name, description: `${fuel.name} (CO₂, CH₄ e N₂O em CO₂e)${detail}`,
    emissionFactorUnit: `kgCO2e/${fuel.unit}`, isBiomass: false,
  }));
  if (fuel.co2_biogenic && fuel.co2_biogenic > 0) sources.push(build(fuel.co2_biogenic, {
    source: `${input.name} — CO₂ biogênico`, description: `${fuel.name} (CO₂ biogênico, fora dos totais)${detail}`,
    emissionFactorUnit: `kgCO2/${fuel.unit}`, isBiomass: true,
  }));
  return sources;
}
