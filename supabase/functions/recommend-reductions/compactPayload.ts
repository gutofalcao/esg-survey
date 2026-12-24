// supabase/functions/recommend-reductions/compactPayload.ts

export interface YearRecord {
  activity?: number | null;
  emission?: number | null;
  emissionFactor?: number | null;
  marketEmissionFactor?: number | null;
  marketEmission?: number | null;
  marketInstrument?: string | null;
}

export interface EmissionSourceRow {
  id: string;
  scope: number;
  category_id: string;
  source: string;
  gas: string;
  input_unit: string | null;
  is_biomass: boolean | null;
  years: Record<string, YearRecord> | null;
}

export interface CategorySummary {
  scope: number;
  categoryId: string;
  sourceCount: number;
  gases: string[];
  emissionsByYear: Record<string, number>;
  marketEmissionsByYear?: Record<string, number>;
  biogenicByYear?: Record<string, number>;
  totalEmission: number;
  sharePercent: number;
  hasMarketInstruments: boolean;
}

export interface TopSourceSummary {
  scope: number;
  categoryId: string;
  source: string;
  gas: string;
  unit: string | null;
  isBiomass: boolean;
  latestYear: string | null;
  latestEmission: number;
  totalEmission: number;
  hasMarketInstrument: boolean;
}

export interface CompactedInventory {
  meta: {
    totalActiveSources: number;
    categoryCount: number;
    topSourcesIncluded: number;
    yearsCovered: string[];
  };
  /** Lista completa de pares válidos (nunca podada) para guiar e validar a resposta da IA */
  validScopeCategories: Array<{ scope: number; categoryId: string }>;
  categorySummaries: CategorySummary[];
  topSources: TopSourceSummary[];
}

export class PromptPayloadTooLargeError extends Error {
  constructor(
    public readonly charLength: number,
    public readonly maxChars: number,
  ) {
    super(`Payload compactado (${charLength} chars) excede o limite de ${maxChars} chars.`);
    this.name = "PromptPayloadTooLargeError";
  }
}

const DEFAULT_MAX_PROMPT_CHARS = 45_000;

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function safeNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : 0;
}

function truncateText(text: string | null | undefined, maxLen: number): string {
  if (!text) return "";
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= maxLen ? clean : `${clean.slice(0, maxLen - 1)}…`;
}

/**
 * Compacta até 500 linhas de emission_sources em resumos agregados por (scope, category_id)
 * + os maiores emissores individuais, mantendo CO₂ biogênico fora dos totais de escopo.
 */
export function compactEmissionSources(
  sources: EmissionSourceRow[],
  options: { maxTopSources?: number } = {},
): CompactedInventory {
  const maxTopSources = options.maxTopSources ?? 20;

  type Acc = {
    scope: number;
    categoryId: string;
    sourceCount: number;
    gases: Set<string>;
    emissionsByYear: Record<string, number>;
    marketEmissionsByYear: Record<string, number>;
    biogenicByYear: Record<string, number>;
    totalEmission: number;
    hasMarketData: boolean;
    hasBiogenicData: boolean;
    hasMarketInstruments: boolean;
  };

  const categoryMap = new Map<string, Acc>();
  const allYears = new Set<string>();
  const rankedSources: TopSourceSummary[] = [];
  let grandTotalEmission = 0;

  for (const row of sources) {
    const key = `${row.scope}::${row.category_id}`;
    let acc = categoryMap.get(key);
    if (!acc) {
      acc = {
        scope: row.scope,
        categoryId: row.category_id,
        sourceCount: 0,
        gases: new Set<string>(),
        emissionsByYear: {},
        marketEmissionsByYear: {},
        biogenicByYear: {},
        totalEmission: 0,
        hasMarketData: false,
        hasBiogenicData: false,
        hasMarketInstruments: false,
      };
      categoryMap.set(key, acc);
    }

    acc.sourceCount += 1;
    if (row.gas) acc.gases.add(row.gas);

    const isBiogenicCo2 = Boolean(row.is_biomass) && row.gas?.toUpperCase() === "CO2";
    const yearsObj = row.years ?? {};
    let sourceTotal = 0;
    let latestYear: string | null = null;
    let latestEmission = 0;
    let sourceHasInstrument = false;

    for (const [yearKey, entry] of Object.entries(yearsObj)) {
      if (!entry || typeof entry !== "object") continue;
      allYears.add(yearKey);

      const emission = safeNumber(entry.emission);
      const marketEmission = safeNumber(entry.marketEmission);

      if (entry.marketInstrument && entry.marketInstrument.trim().length > 0) {
        sourceHasInstrument = true;
        acc.hasMarketInstruments = true;
      }

      if (isBiogenicCo2) {
        if (emission > 0) {
          acc.biogenicByYear[yearKey] = (acc.biogenicByYear[yearKey] ?? 0) + emission;
          acc.hasBiogenicData = true;
        }
      } else {
        if (emission > 0) {
          acc.emissionsByYear[yearKey] = (acc.emissionsByYear[yearKey] ?? 0) + emission;
          acc.totalEmission += emission;
          grandTotalEmission += emission;
          sourceTotal += emission;
        }
        if (entry.marketEmission !== undefined && entry.marketEmission !== null) {
          acc.marketEmissionsByYear[yearKey] = (acc.marketEmissionsByYear[yearKey] ?? 0) + marketEmission;
          acc.hasMarketData = true;
        }
      }

      if (latestYear === null || yearKey > latestYear) {
        latestYear = yearKey;
        latestEmission = emission;
      }
    }

    if (sourceTotal > 0 || (isBiogenicCo2 && latestEmission > 0)) {
      rankedSources.push({
        scope: row.scope,
        categoryId: row.category_id,
        source: truncateText(row.source, 80),
        gas: row.gas,
        unit: row.input_unit,
        isBiomass: isBiogenicCo2,
        latestYear,
        latestEmission: round3(latestEmission),
        totalEmission: round3(sourceTotal),
        hasMarketInstrument: sourceHasInstrument,
      });
    }
  }

  const roundRecord = (rec: Record<string, number>): Record<string, number> =>
    Object.fromEntries(
      Object.entries(rec)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, round3(v)]),
    );

  const categorySummaries: CategorySummary[] = Array.from(categoryMap.values())
    .map((acc) => {
      const summary: CategorySummary = {
        scope: acc.scope,
        categoryId: acc.categoryId,
        sourceCount: acc.sourceCount,
        gases: Array.from(acc.gases).sort(),
        emissionsByYear: roundRecord(acc.emissionsByYear),
        totalEmission: round3(acc.totalEmission),
        sharePercent: grandTotalEmission > 0 ? round3((acc.totalEmission / grandTotalEmission) * 100) : 0,
        hasMarketInstruments: acc.hasMarketInstruments,
      };
      if (acc.hasMarketData) {
        summary.marketEmissionsByYear = roundRecord(acc.marketEmissionsByYear);
      }
      if (acc.hasBiogenicData) {
        summary.biogenicByYear = roundRecord(acc.biogenicByYear);
      }
      return summary;
    })
    .sort((a, b) => b.totalEmission - a.totalEmission);

  const validScopeCategories = categorySummaries.map(({ scope, categoryId }) => ({
    scope,
    categoryId,
  }));

  const topSources = rankedSources
    .sort((a, b) => b.totalEmission - a.totalEmission || b.latestEmission - a.latestEmission)
    .slice(0, maxTopSources);

  return {
    meta: {
      totalActiveSources: sources.length,
      categoryCount: categorySummaries.length,
      topSourcesIncluded: topSources.length,
      yearsCovered: Array.from(allYears).sort(),
    },
    validScopeCategories,
    categorySummaries,
    topSources,
  };
}

/**
 * Monta e serializa o payload final do prompt com poda progressiva para
 * garantir que o JSON fique abaixo do teto definido (padrão: 45.000 chars).
 */
export function buildBoundedPromptJson(params: {
  goal: string;
  organization: Record<string, unknown>;
  baseline: unknown;
  annualTotals: unknown;
  scenarioBaseline: unknown;
  sources: EmissionSourceRow[];
  targets: Array<Record<string, unknown>>;
  actions: Array<Record<string, unknown>>;
  productionData: Array<Record<string, unknown>>;
  maxChars?: number;
}): {
  serialized: string;
  validScopeCategories: Array<{ scope: number; categoryId: string }>;
} {
  const maxChars = params.maxChars ?? DEFAULT_MAX_PROMPT_CHARS;

  const compactActions = (limit: number) =>
    params.actions.slice(0, limit).map((a) => ({
      title: truncateText(String(a.title ?? ""), 100),
      scope: a.scope,
      categoryId: a.category_id,
      estimatedReduction: a.estimated_reduction,
      status: a.status,
      deadline: a.deadline,
      investmentBrl: a.investment_brl,
    }));

  const compactTargets = params.targets.slice(0, 20).map((t) => ({
    scope: t.scope,
    baseYear: t.base_year,
    targetYear: t.target_year,
    reductionPercent: t.reduction_percent,
    type: t.type,
    intensityMetric: t.intensity_metric,
  }));

  const compactProduction = params.productionData.map((p) => ({
    year: p.year,
    volume: p.volume,
    unit: p.unit,
  }));

  // Tentativas progressivas: completa -> 8 top sources -> sem top sources (apenas agregados)
  const tiers = [
    { maxTopSources: 20, maxActions: 40 },
    { maxTopSources: 8, maxActions: 25 },
    { maxTopSources: 0, maxActions: 15 },
  ];

  let lastSerialized = "";
  let validPairs: Array<{ scope: number; categoryId: string }> = [];

  for (const tier of tiers) {
    const compacted = compactEmissionSources(params.sources, {
      maxTopSources: tier.maxTopSources,
    });
    validPairs = compacted.validScopeCategories;

    const payload = {
      managerGoal: params.goal,
      organization: params.organization,
      baseline: params.baseline,
      annualTotals: params.annualTotals,
      scenarioBaseline: params.scenarioBaseline,
      inventorySummary: compacted,
      existingTargets: compactTargets,
      existingActions: compactActions(tier.maxActions),
      productionData: compactProduction,
    };

    lastSerialized = JSON.stringify(payload);
    if (lastSerialized.length <= maxChars) {
      return { serialized: lastSerialized, validScopeCategories: validPairs };
    }
  }

  throw new PromptPayloadTooLargeError(lastSerialized.length, maxChars);
}
