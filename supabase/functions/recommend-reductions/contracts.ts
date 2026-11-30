import { z } from "zod";

export const requestSchema = z.object({
  organizationId: z.string().uuid(),
  year: z.number().int().min(1900).max(9999),
  challenge: z.string().trim().min(10).max(3000),
}).strict();

export const adviceSchema = z.object({
  summary: z.string().min(1),
  assumptions: z.array(z.string()),
  limitations: z.array(z.string()),
  actions: z.array(z.object({
    priority: z.number().int().min(1).max(6),
    title: z.string().min(1),
    scope: z.number().int().min(1).max(3),
    categoryId: z.string(),
    evidence: z.string(),
    justification: z.string(),
    impact: z.string(),
    effort: z.enum(["Baixo", "Médio", "Alto"]),
    timeframe: z.string(),
    steps: z.array(z.string()).min(1).max(5),
  })).min(1).max(6),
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
  return { year, scopeTotals, total: Object.values(scopeTotals).reduce((a, b) => a + b, 0), biogenic, reportedSources, missingSources: sources.length - reportedSources };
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
      type: "array", minItems: 1, maxItems: 6,
      items: {
        type: "object", additionalProperties: false,
        required: ["priority", "title", "scope", "categoryId", "evidence", "justification", "impact", "effort", "timeframe", "steps"],
        properties: {
          priority: { type: "integer", minimum: 1, maximum: 6 },
          title: { type: "string" },
          scope: { type: "integer", minimum: 1, maximum: 3 },
          categoryId: { type: "string" },
          evidence: { type: "string" },
          justification: { type: "string" },
          impact: { type: "string" },
          effort: { type: "string", enum: ["Baixo", "Médio", "Alto"] },
          timeframe: { type: "string" },
          steps: { type: "array", minItems: 1, maxItems: 5, items: { type: "string" } },
        },
      },
    },
  },
};