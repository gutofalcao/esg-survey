import { z } from "zod";

export const requestSchema = z
  .object({
    organizationId: z.string().uuid(),
    year: z.number().int().min(1900).max(9999),
    challenge: z.string().trim().min(10).max(3000),
  })
  .strict();

export const adviceSchema = z.object({
  summary: z.string().min(1),
  assumptions: z.array(z.string()),
  limitations: z.array(z.string()),
  actions: z
    .array(
      z.object({
        priority: z.number().int().min(1).max(6),
        title: z.string().min(1),
        scope: z.number().int().min(1).max(3),
        categoryId: z.string(),
        evidence: z.string(),
        justification: z.string(),
        impact: z.string(),
        reductionPercent: z.number().min(0).max(100).nullable(),
        estimateAssumption: z.string().min(1),
        effort: z.enum(["Baixo", "Médio", "Alto"]),
        timeframe: z.string(),
        steps: z.array(z.string()).min(1).max(5),
      }),
    )
    .min(1)
    .max(6),
});

export type ReductionAdvice = z.infer<typeof adviceSchema>;

export function prioritizeAdvice(advice: ReductionAdvice): ReductionAdvice {
  return { ...advice, actions: [...advice.actions].sort((a, b) => a.priority - b.priority) };
}

export interface InventorySource {
  scope: number;
  source: string;
  category_id: string;
  gas: string;
  is_biomass: boolean;
  years: unknown;
}

export function inventoryBaseline(sources: InventorySource[], year: number) {
  const scopeTotals: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
  let biogenic = 0;
  let reportedSources = 0;
  for (const source of sources) {
    if (!source.years || typeof source.years !== "object") continue;
    const value: unknown = Reflect.get(source.years, String(year));
    if (!value || typeof value !== "object") continue;
    const emission: unknown = Reflect.get(value, "emission");
    if (typeof emission !== "number" || !Number.isFinite(emission)) continue;
    reportedSources++;
    if (source.is_biomass) biogenic += emission;
    else if (source.scope in scopeTotals) scopeTotals[source.scope] += emission;
  }
  return {
    year,
    scopeTotals,
    total: Object.values(scopeTotals).reduce((a, b) => a + b, 0),
    biogenic,
    reportedSources,
    missingSources: sources.length - reportedSources,
  };
}

export const adviceJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "assumptions", "limitations", "actions"],
  properties: {
    summary: { type: "string" },
    assumptions: { type: "array", items: { type: "string" } },
    limitations: { type: "array", items: { type: "string" } },
    actions: {
      type: "array",
      minItems: 1,
      maxItems: 6,
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "priority",
          "title",
          "scope",
          "categoryId",
          "evidence",
          "justification",
          "impact",
          "reductionPercent",
          "estimateAssumption",
          "effort",
          "timeframe",
          "steps",
        ],
        properties: {
          priority: { type: "integer", minimum: 1, maximum: 6 },
          title: { type: "string" },
          scope: { type: "integer", minimum: 1, maximum: 3 },
          categoryId: { type: "string" },
          evidence: { type: "string" },
          justification: { type: "string" },
          impact: { type: "string" },
          reductionPercent: { type: ["number", "null"], minimum: 0, maximum: 100 },
          estimateAssumption: { type: "string" },
          effort: { type: "string", enum: ["Baixo", "Médio", "Alto"] },
          timeframe: { type: "string" },
          steps: { type: "array", minItems: 1, maxItems: 5, items: { type: "string" } },
        },
      },
    },
  },
};

export const scenarioBaselineSchema = z.object({
  categories: z.array(z.object({ scope: z.number(), categoryId: z.string(), emission: z.number().nonnegative() })),
  production: z.number().positive().nullable(),
});
export type ScenarioBaseline = z.infer<typeof scenarioBaselineSchema>;

export function scenarioBaseline(
  sources: InventorySource[],
  year: number,
  production: { year: number; volume: number; unit: string }[],
): ScenarioBaseline {
  const categories = new Map<string, { scope: number; categoryId: string; emission: number }>();
  for (const source of sources) {
    if (source.is_biomass || ![1, 2, 3].includes(source.scope)) continue;
    const emission = inventoryBaseline([source], year).total;
    if (emission <= 0) continue;
    const key = `${source.scope}:${source.category_id}`;
    const category = categories.get(key) ?? { scope: source.scope, categoryId: source.category_id, emission: 0 };
    category.emission += emission;
    categories.set(key, category);
  }
  const record = production.find(
    (p) => p.year === year && ["t", "toneladas"].includes(p.unit) && Number.isFinite(p.volume) && p.volume > 0,
  );
  return { categories: [...categories.values()], production: record?.volume ?? null };
}

export interface ScenarioAction {
  scope: number;
  categoryId: string;
  selected: boolean;
  reductionPercent: number | null;
  fullYear: number;
}

// Linear implementation; overlapping actions use the largest category rate, never a sum.
export function annualScenarios(
  baseYear: number,
  horizon: number,
  total: number,
  baseline: ScenarioBaseline,
  actions: ScenarioAction[],
  productionByYear: Record<number, number | null>,
) {
  const baseProduction = baseline.production;
  const baseIntensity = baseProduction ? total / baseProduction : null;
  return Array.from({ length: horizon }, (_, i) => {
    const year = baseYear + i + 1;
    const production = productionByYear[year];
    const validProduction =
      typeof production === "number" && Number.isFinite(production) && production > 0 ? production : null;
    const scale = baseProduction && validProduction ? validProduction / baseProduction : 1;
    const withoutActions = total * scale;
    const reductions = new Map<string, number>();
    for (const action of actions) {
      if (
        !action.selected ||
        action.reductionPercent === null ||
        !Number.isFinite(action.reductionPercent) ||
        action.fullYear <= baseYear
      )
        continue;
      const progress = Math.min(1, (year - baseYear) / (action.fullYear - baseYear));
      const rate = (Math.max(0, Math.min(100, action.reductionPercent)) / 100) * progress;
      const key = `${action.scope}:${action.categoryId}`;
      reductions.set(key, Math.max(reductions.get(key) ?? 0, rate));
    }
    const avoided = Math.min(
      withoutActions,
      baseline.categories.reduce(
        (sum, category) =>
          sum + category.emission * scale * (reductions.get(`${category.scope}:${category.categoryId}`) ?? 0),
        0,
      ),
    );
    const withActions = Math.max(0, withoutActions - avoided);
    // Without the baseline denominator, changing demand cannot be modeled reliably.
    const intensity = baseIntensity !== null && validProduction ? withActions / validProduction : null;
    return {
      year,
      production: validProduction,
      withoutActions,
      withActions,
      avoided,
      reductionPercent: withoutActions > 0 ? (avoided / withoutActions) * 100 : 0,
      intensity,
      baseIntensity,
      intensityReductionPercent: baseIntensity && intensity !== null ? (1 - intensity / baseIntensity) * 100 : null,
    };
  });
}
