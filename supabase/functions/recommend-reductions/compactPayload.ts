/** Pure inventory compaction: no network, persistence, emission recalculation or AI calls. */
export interface EmissionSourceRow {
  id?: string;
  scope: number;
  category_id: string;
  source: string;
  gas: string;
  input_unit?: string;
  is_biomass: boolean;
  years: unknown;
}

interface CompactInput {
  goal: string;
  organization: {
    name: string;
    sector: string;
    baseYear: number;
    inventoryYears: number[];
    consolidationApproach: string;
  };
  baseline: unknown;
  annualTotals: unknown;
  scenarioBaseline: unknown;
  sources: EmissionSourceRow[];
  targets: unknown[];
  actions: unknown[];
  productionData: unknown[];
  maxChars: number;
}

export class PromptPayloadTooLargeError extends Error {
  constructor() {
    super("O resumo obrigatório do inventário excede o limite do payload.");
    this.name = "PromptPayloadTooLargeError";
  }
}

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
}

function finite(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function text(value: unknown, length = 240): string | undefined {
  return typeof value === "string" ? value.slice(0, length) : undefined;
}

/** Return valid JSON under the cap, or reject; never truncate serialized JSON. */
export function buildBoundedPromptJson(input: CompactInput) {
  if (!Number.isSafeInteger(input.maxChars) || input.maxChars <= 0) throw new PromptPayloadTooLargeError();
  const validPairs = new Map<string, { scope: number; categoryId: string }>();
  const groups = new Map<string, {
    scope: number; categoryId: string; gas: string; biogenic: boolean;
    sourceCount: number; years: Record<string, { emission: number; reportedSources: number; missingSources: number }>;
  }>();
  const selectedYears = [...new Set(input.organization.inventoryYears)].sort((a, b) => a - b);
  for (const source of input.sources) {
    if (!source.is_biomass && [1, 2, 3].includes(source.scope))
      validPairs.set(`${source.scope}:${source.category_id}`, { scope: source.scope, categoryId: source.category_id });
    const key = JSON.stringify([source.scope, source.category_id, source.gas, source.is_biomass]);
    const group = groups.get(key) ?? {
      scope: source.scope, categoryId: source.category_id, gas: source.gas, biogenic: source.is_biomass,
      sourceCount: 0, years: {},
    };
    group.sourceCount++;
    for (const year of selectedYears) {
      const totals = group.years[year] ?? { emission: 0, reportedSources: 0, missingSources: 0 };
      const emission = finite(record(record(source.years)[year]).emission);
      if (emission === undefined) totals.missingSources++;
      else { totals.emission += emission; totals.reportedSources++; }
      group.years[year] = totals;
    }
    groups.set(key, group);
  }
  const validScopeCategories = [...validPairs.values()].sort((a, b) => a.scope - b.scope || a.categoryId.localeCompare(b.categoryId));
  const sourceDetails = input.sources.map(source => ({
    scope: source.scope, categoryId: source.category_id, name: text(source.source),
    gas: source.gas, unit: text(source.input_unit, 60), biogenic: source.is_biomass,
    years: Object.fromEntries(selectedYears.map(year => {
      const entry = record(record(source.years)[year]);
      return [year, {
        activityData: finite(entry.activityData), emission: finite(entry.emission),
        emissionFactor: finite(entry.emissionFactor), marketEmission: finite(entry.marketEmission),
        marketEmissionFactor: finite(entry.marketEmissionFactor), marketInstrument: text(entry.marketInstrument),
      }];
    })),
  }));
  const pick = (value: unknown, keys: string[]) => {
    const item = record(value);
    return Object.fromEntries(keys.map(key => [key, typeof item[key] === "string" ? text(item[key]) : finite(item[key])]));
  };
  const payload = {
    goal: input.goal,
    organization: input.organization,
    baseline: input.baseline,
    annualTotals: input.annualTotals,
    scenarioBaseline: input.scenarioBaseline,
    inventorySummary: {
      unit: "tCO2e", scope2Method: "location-based",
      biogenicSeparated: true, validScopeCategories,
      sourceCount: input.sources.length,
      groups: [...groups.values()].sort((a, b) => JSON.stringify([a.scope, a.categoryId, a.gas, a.biogenic]).localeCompare(JSON.stringify([b.scope, b.categoryId, b.gas, b.biogenic]))),
      coverageNote: "Resumo limitado às fontes recebidas pelo chamador; não confirma completude da consulta. Anos sem emissão informada são ausentes, não zero. Mercado é apresentado apenas nos detalhes, sem substituir localização.",
    },
    sourceDetails,
    targets: input.targets.map(item => pick(item, ["scope", "base_year", "target_year", "reduction_percent", "type", "intensity_metric"])),
    actions: input.actions.map(item => pick(item, ["title", "scope", "category_id", "estimated_reduction", "status", "deadline", "investment_brl"])),
    productionData: input.productionData.map(item => pick(item, ["year", "volume", "unit"])),
    compaction: { omittedSourceDetails: 0, omittedTargets: 0, omittedActions: 0, omittedProduction: 0 },
  };
  let serialized = JSON.stringify(payload);
  // Optional detail is removed whole; baseline, aggregates, goal and category references never disappear.
  while (serialized.length > input.maxChars) {
    if (payload.sourceDetails.length) { payload.sourceDetails.pop(); payload.compaction.omittedSourceDetails++; }
    else if (payload.actions.length) { payload.actions.pop(); payload.compaction.omittedActions++; }
    else if (payload.targets.length) { payload.targets.pop(); payload.compaction.omittedTargets++; }
    else if (payload.productionData.length) { payload.productionData.pop(); payload.compaction.omittedProduction++; }
    else throw new PromptPayloadTooLargeError();
    serialized = JSON.stringify(payload);
  }
  return { serialized, validScopeCategories };
}