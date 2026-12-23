import { getScopeTotal, getTotalEmissions, type EmissionSource } from "@/data/ghgData";
import { emissionTonnes } from "@/lib/emissionMath";

export type Scope2Method = "location" | "market";
export type Scope2YearEntry = EmissionSource["years"][number];

const electricitySpec = { inputUnit: "MWh", emissionFactorUnit: "tCO2/MWh", gwp: 1 };
const validFactor = (value: number | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/** Cria o lançamento anual com os dois métodos sobre o mesmo consumo, sem somar os resultados. */
export function scope2YearEntry(
  activityData: number,
  locationEmissionFactor: number,
  marketEmissionFactor?: number | null,
  marketInstrument?: string,
): Scope2YearEntry {
  const entry: Scope2YearEntry = {
    activityData,
    emission: emissionTonnes(activityData, { ...electricitySpec, emissionFactor: locationEmissionFactor }),
    emissionFactor: locationEmissionFactor,
  };
  if (validFactor(marketEmissionFactor ?? undefined)) {
    entry.marketEmissionFactor = marketEmissionFactor;
    entry.marketEmission = emissionTonnes(activityData, { ...electricitySpec, emissionFactor: marketEmissionFactor });
    const instrument = marketInstrument?.trim();
    if (instrument) entry.marketInstrument = instrument;
  }
  return entry;
}

export interface Scope2SourceYear {
  activityData: number;
  locationEmissionFactor: number;
  locationEmission: number;
  marketEmissionFactor: number | null;
  marketEmission: number | null;
  marketInstrument: string | null;
}

export function scope2SourceYear(source: EmissionSource, year: number): Scope2SourceYear {
  const entry = source.years[year];
  const activityData = entry?.activityData ?? 0;
  // Vapor, calor e resfriamento já usam o fator do fornecedor: sem fator próprio de mercado, vale o mesmo resultado nos dois métodos.
  if (entry && source.categoryId === "energia_termica" && !validFactor(entry.marketEmissionFactor)) {
    const factor = entry.emissionFactor ?? source.emissionFactor;
    return {
      activityData, locationEmissionFactor: factor, locationEmission: entry.emission,
      marketEmissionFactor: factor, marketEmission: entry.emission, marketInstrument: "Fator do fornecedor de energia térmica",
    };
  }
  const marketFactor = validFactor(entry?.marketEmissionFactor) ? entry.marketEmissionFactor : null;
  const storedMarket = entry?.marketEmission;
  return {
    activityData,
    locationEmissionFactor: entry?.emissionFactor ?? source.emissionFactor,
    locationEmission: entry?.emission ?? 0,
    marketEmissionFactor: marketFactor,
    marketEmission: marketFactor === null ? null : Number.isFinite(storedMarket)
      ? storedMarket!
      : emissionTonnes(activityData, { ...source, emissionFactor: marketFactor }),
    marketInstrument: entry?.marketInstrument?.trim() || null,
  };
}

export interface Scope2YearTotals {
  locationBased: number;
  /** Nulo enquanto qualquer fonte com consumo não tiver fator de mercado; nunca usa localização como substituto. */
  marketBased: number | null;
  sourcesWithActivity: number;
  missingMarketSources: number;
  missingMarketEvidence: number;
}

export function scope2YearTotals(sources: EmissionSource[], year: number): Scope2YearTotals {
  const rows = sources
    .filter(source => source.scope === 2 && !source.isBiomass)
    .map(source => ({ source, result: scope2SourceYear(source, year) }))
    .filter(row => row.result.activityData > 0);
  const missingMarketSources = rows.filter(row => row.result.marketEmission === null).length;
  const missingMarketEvidence = rows.filter(row => row.result.marketEmission !== null && !row.result.marketInstrument).length;
  return {
    locationBased: getScopeTotal(sources, 2, year),
    marketBased: rows.length > 0 && missingMarketSources === 0
      ? rows.reduce((sum, row) => sum + row.result.marketEmission!, 0)
      : null,
    sourcesWithActivity: rows.length,
    missingMarketSources,
    missingMarketEvidence,
  };
}

/** Total do inventário usando somente um dos métodos de Escopo 2 por vez. */
export function inventoryTotalByScope2Method(
  sources: EmissionSource[],
  year: number,
  method: Scope2Method,
): number | null {
  if (method === "location") return getTotalEmissions(sources, year);
  const scope2 = scope2YearTotals(sources, year).marketBased;
  return scope2 === null ? null : getScopeTotal(sources, 1, year) + scope2 + getScopeTotal(sources, 3, year);
}

export function inventoryIntensityByScope2Method(sources: EmissionSource[], year: number, production: number) {
  if (!Number.isFinite(production) || production <= 0) return { locationBased: null, marketBased: null };
  const location = inventoryTotalByScope2Method(sources, year, "location");
  const market = inventoryTotalByScope2Method(sources, year, "market");
  return {
    locationBased: location === null ? null : location / production,
    marketBased: market === null ? null : market / production,
  };
}

/** Fonte antiga que guardava só o método de mercado: o fator e a emissão gravados não são de localização. */
function isLegacyMarketOnly(source: EmissionSource): boolean {
  const entries = Object.values(source.years);
  return source.scope === 2 && source.categoryId === "eletricidade_mercado_livre" && source.inputUnit === "MWh"
    && entries.length > 0 && entries.every(entry => entry.marketEmissionFactor === undefined);
}

/**
 * Prepara para edição uma fonte antiga que a leitura não pôde converter por falta de fator da rede.
 * O valor gravado passa a mercado e a localização fica pendente (NaN) até alguém informar o fator.
 */
export function editableScope2Source(source: EmissionSource): EmissionSource {
  if (!isLegacyMarketOnly(source)) return source;
  return {
    ...source,
    years: Object.fromEntries(Object.entries(source.years).map(([year, entry]) => [year, {
      activityData: entry.activityData, emission: NaN, emissionFactor: NaN,
      marketEmissionFactor: entry.emissionFactor ?? source.emissionFactor, marketEmission: entry.emission,
    }])),
  };
}

/** Ano ainda sem localização; gravar assim perderia o valor. */
export function pendingLocationYear(years: EmissionSource["years"]): string | undefined {
  return Object.keys(years).find(year => Number.isNaN(years[Number(year)].emission));
}

/**
 * Compatibilidade de leitura para fontes antigas cadastradas somente como market-based.
 * O fator antigo vira mercado; localização usa o SIN do ano. Se faltar fator da rede,
 * a fonte permanece intacta em vez de inventar uma emissão de localização.
 */
export function normalizeLegacyScope2Sources(sources: EmissionSource[], gridFactors: Record<number, number>): EmissionSource[] {
  return sources.map(source => {
    if (!isLegacyMarketOnly(source)) return source;
    const entries = Object.entries(source.years);
    if (entries.some(([year]) => !validFactor(gridFactors[Number(year)]))) return source;
    const years = Object.fromEntries(entries.map(([year, entry]) => {
      const locationFactor = gridFactors[Number(year)];
      return [year, {
        activityData: entry.activityData,
        emission: emissionTonnes(entry.activityData, { ...electricitySpec, emissionFactor: locationFactor }),
        emissionFactor: locationFactor,
        marketEmissionFactor: entry.emissionFactor ?? source.emissionFactor,
        marketEmission: entry.emission,
      }];
    }));
    const latestYear = Math.max(...entries.map(([year]) => Number(year)));
    return {
      ...source,
      emissionFactor: gridFactors[latestYear],
      years,
      methodology: `${source.methodology} | Localização calculada com o fator anual do SIN na leitura deste registro market-based anterior.`,
    };
  });
}
