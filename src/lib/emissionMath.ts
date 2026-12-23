import type { EmissionSource, GHGGas } from "@/data/ghgData";
import type { Fuel } from "@/data/fuelDatabase";
import { blendedCo2 } from "@/data/fuelBlends";
import { BIOGENIC_SUFFIX } from "@/lib/biogenicPair";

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

/** Fontes cujo fator muda a cada ano (SIN, misturas obrigatórias) guardam o fator em cada ano. */
export function hasYearFactors(source: EmissionSource): boolean {
  return Object.values(source.years).some(entry => entry.emissionFactor !== undefined);
}

/** Emissão em kgCO₂e de um lançamento periódico (mensal, trimestral ou anual). */
export function periodEmissionKg(source: EmissionSource, year: number, activity: number): number {
  return yearEmission(source, year, activity) * 1000;
}

/** GWP após trocar o gás; fator ou dado já em CO₂e embute o GWP e não muda. */
export function gwpForGas(source: EmissionSource, gas: GHGGas, table: Record<string, number>): number {
  const inCo2e = source.inputUnit === "tCO2e" || /co[2₂]e/i.test(source.emissionFactorUnit);
  return gas === source.gas || inCo2e ? source.gwp : table[gas] ?? source.gwp;
}

/**
 * Recalcula a fonte após a edição na tabela. Só muda o que foi editado: um ano cujo dado de atividade
 * não mudou mantém a emissão registrada, e o fator próprio de cada ano é preservado enquanto o fator
 * da fonte não for alterado. Um ano sem dado de atividade informado deixa de fazer parte do resultado.
 */
export function recalculateYears(
  original: EmissionSource,
  edited: { emissionFactor: number; activity: Record<number, number>; yearFactors?: Record<number, number>; gwp?: number },
): EmissionSource["years"] {
  const spec = { ...original, gwp: edited.gwp ?? original.gwp };
  const gwpChanged = spec.gwp !== original.gwp;
  const factorChanged = edited.emissionFactor !== original.emissionFactor;
  const years: EmissionSource["years"] = {};
  for (const [key, activityData] of Object.entries(edited.activity)) {
    const year = Number(key);
    const previous = original.years[year];
    const ownFactor = edited.yearFactors?.[year];
    const ownFactorChanged = ownFactor !== undefined && ownFactor !== (previous?.emissionFactor ?? original.emissionFactor);
    if (!factorChanged && !gwpChanged && !ownFactorChanged && previous && previous.activityData === activityData) { years[year] = previous; continue; }
    const yearFactor = ownFactor ?? (factorChanged ? undefined : previous?.emissionFactor);
    const emission = emissionTonnes(activityData, { ...spec, emissionFactor: yearFactor ?? edited.emissionFactor });
    const updated: EmissionSource["years"][number] = yearFactor === undefined
      ? { activityData, emission }
      : { activityData, emission, emissionFactor: yearFactor };
    if (previous?.marketEmissionFactor !== undefined) {
      updated.marketEmissionFactor = previous.marketEmissionFactor;
      updated.marketEmission = emissionTonnes(activityData, { ...spec, emissionFactor: previous.marketEmissionFactor });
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

/** Fatores por unidade do combustível no ano; em misturas obrigatórias o CO₂ segue o percentual vigente. */
export function combustionFactors(fuel: Fuel, year: number, gwp: CombustionInput["gwp"], co2Factor?: number) {
  const co2 = fuel.blend ? blendedCo2(fuel.blend, year) : { co2_ef: fuel.co2_ef, co2_biogenic: fuel.co2_biogenic ?? 0 };
  return {
    fossil: (co2Factor ?? co2.co2_ef) + fuel.ch4_ef * gwp.CH4 + fuel.n2o_ef * gwp.N2O,
    biogenic: co2.co2_biogenic,
  };
}

/**
 * Fontes geradas por uma queima de combustível, conforme o GHG Protocol:
 * - CO₂ fóssil + CH₄ + N₂O entram no Escopo 1, em um fator único de kgCO₂e por unidade;
 * - o CO₂ biogênico (biomassa ou a fração renovável de misturas) vira uma fonte à parte, fora dos totais.
 * Em misturas obrigatórias cada ano guarda o próprio fator, porque o percentual renovável muda.
 */
export function combustionSources(fuel: Fuel, input: CombustionInput): EmissionSource[] {
  const newId = input.newId ?? (() => crypto.randomUUID());
  const entries = Object.entries(input.activity).map(([year, activityData]) => ({ year: Number(year), activityData }));
  const referenceYear = entries.length ? Math.max(...entries.map(e => e.year)) : new Date().getFullYear();
  const factors = (year: number) => combustionFactors(fuel, year, input.gwp, input.co2Factor);
  const build = (part: "fossil" | "biogenic", extra: Pick<EmissionSource, "source" | "description" | "emissionFactorUnit" | "isBiomass">): EmissionSource => {
    const spec = { inputUnit: fuel.unit, emissionFactor: factors(referenceYear)[part], emissionFactorUnit: extra.emissionFactorUnit, gwp: 1 };
    return {
      id: newId(), scope: 1, categoryId: input.categoryId, gas: "CO2", methodology: input.methodology, ...spec, ...extra,
      years: Object.fromEntries(entries.map(({ year, activityData }) => {
        const emissionFactor = factors(year)[part];
        const emission = emissionTonnes(activityData, { ...spec, emissionFactor });
        return [year, fuel.blend ? { activityData, emission, emissionFactor } : { activityData, emission }];
      })),
    };
  };
  const detail = input.description ? ` – ${input.description}` : "";
  const reference = factors(referenceYear);
  const sources: EmissionSource[] = [];
  if (reference.fossil > 0) sources.push(build("fossil", {
    source: input.name, description: `${fuel.name} (CO₂, CH₄ e N₂O em CO₂e)${detail}`,
    emissionFactorUnit: `kgCO2e/${fuel.unit}`, isBiomass: false,
  }));
  if (reference.biogenic > 0) sources.push(build("biogenic", {
    source: input.name + BIOGENIC_SUFFIX, description: `${fuel.name} (CO₂ biogênico, fora dos totais)${detail}`,
    emissionFactorUnit: `kgCO2/${fuel.unit}`, isBiomass: true,
  }));
  return sources;
}
