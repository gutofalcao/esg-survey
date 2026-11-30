import { describe, expect, it } from "vitest";
import { inventoryBaseline, prioritizeAdvice, requestSchema, type ReductionAdvice } from "../../supabase/functions/recommend-reductions/contracts";

describe("Análise de redução do inventário", () => {
  const sources = [
    { scope: 1, source: "Forno", category_id: "combustao_estacionaria", gas: "CO2", is_biomass: false, years: { 2022: { emission: 100 }, 2023: { emission: 200 } } },
    { scope: 2, source: "SIN", category_id: "eletricidade_grid", gas: "CO2", is_biomass: false, years: { 2022: { emission: 30 } } },
    { scope: 1, source: "Etanol", category_id: "combustao_movel", gas: "CO2", is_biomass: true, years: { 2022: { emission: 50 } } },
  ];
  it("separa CO₂ biogênico do total usado nas recomendações", () => {
    const baseline = inventoryBaseline(sources, 2022);
    expect(baseline.total).toBe(130);
    expect(baseline.biogenic).toBe(50);
    expect(baseline.scopeTotals).toEqual({ 1: 100, 2: 30, 3: 0 });
  });
  it("usa o ano selecionado e identifica dados ausentes", () => {
    const baseline = inventoryBaseline(sources, 2023);
    expect(baseline.total).toBe(200);
    expect(baseline.missingSources).toBe(2);
    expect(inventoryBaseline(sources, 2030).reportedSources).toBe(0);
  });
  it("ordena ações pela prioridade sem modificar a análise original", () => {
    const action = { title: "Eficiência", scope: 1, categoryId: "combustao_estacionaria", evidence: "100 tCO₂e", justification: "Maior fonte", impact: "A validar", effort: "Baixo" as const, timeframe: "3 meses", steps: ["Medir consumo"] };
    const advice: ReductionAdvice = { summary: "Análise", assumptions: [], limitations: [], actions: [{ ...action, priority: 3 }, { ...action, priority: 1 }, { ...action, priority: 2 }] };
    expect(prioritizeAdvice(advice).actions.map(a => a.priority)).toEqual([1, 2, 3]);
    expect(advice.actions.map(a => a.priority)).toEqual([3, 1, 2]);
  });
  it("não aceita dados de inventário enviados pelo cliente na solicitação", () => {
    const request = { organizationId: "40a1b015-981f-48d9-b963-7492d77e02e5", year: 2022, challenge: "Reduzir emissões dos fornos em 20%." };
    expect(requestSchema.safeParse(request).success).toBe(true);
    expect(requestSchema.safeParse({ ...request, sources: sources }).success).toBe(false);
  });
});