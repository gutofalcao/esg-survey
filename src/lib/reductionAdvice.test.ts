import { describe, expect, it } from "vitest";
import { annualScenarios, scenarioBaseline, inventoryBaseline, prioritizeAdvice, requestSchema, adviceSchema, type ReductionAdvice } from "../../supabase/functions/recommend-reductions/contracts";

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
    const action = { title: "Eficiência", scope: 1, categoryId: "combustao_estacionaria", evidence: "100 tCO₂e", justification: "Maior fonte", impact: "A validar", reductionPercent: null, estimateAssumption: "Medir consumo antes de estimar", effort: "Baixo" as const, timeframe: "3 meses", steps: ["Medir consumo"] };
    const advice: ReductionAdvice = { summary: "Análise", assumptions: [], limitations: [], actions: [{ ...action, priority: 3 }, { ...action, priority: 1 }, { ...action, priority: 2 }] };
    expect(prioritizeAdvice(advice).actions.map(a => a.priority)).toEqual([1, 2, 3]);
    expect(advice.actions.map(a => a.priority)).toEqual([3, 1, 2]);
  });
  it("não aceita dados de inventário enviados pelo cliente na solicitação", () => {
    const request = { organizationId: "40a1b015-981f-48d9-b963-7492d77e02e5", year: 2022, challenge: "Reduzir emissões dos fornos em 20%." };
    expect(requestSchema.safeParse(request).success).toBe(true);
    expect(requestSchema.safeParse({ ...request, sources: sources }).success).toBe(false);
  });

  const action = { scope: 1, categoryId: "combustao_estacionaria", selected: true, reductionPercent: 30, fullYear: 2025 };
  const baseline = scenarioBaseline(sources, 2022, [{ year: 2022, volume: 10, unit: "toneladas" }]);
  it("usa categorias reais e produção do mesmo ano, excluindo biomassa", () => {
    expect(baseline.categories).toEqual([{ scope: 1, categoryId: "combustao_estacionaria", emission: 100 }, { scope: 2, categoryId: "eletricidade_grid", emission: 30 }]);
    expect(baseline.production).toBe(10);
    expect(scenarioBaseline(sources, 2023, [{ year: 2022, volume: 10, unit: "toneladas" }]).production).toBeNull();
    expect(scenarioBaseline(sources, 2022, [{ year: 2022, volume: 10, unit: "unidades" }]).production).toBeNull();
  });
  it("projeta redução linear por ano e impacto na intensidade", () => {
    const rows = annualScenarios(2022, 3, 130, baseline, [action], { 2023: 10, 2024: 10, 2025: 10 });
    expect(rows.map(r => r.year)).toEqual([2023, 2024, 2025]);
    expect(rows.map(r => r.avoided)).toEqual([10, 20, 30]);
    expect(rows.map(r => r.withActions)).toEqual([120, 110, 100]);
    expect(rows.map(r => r.intensity)).toEqual([12, 11, 10]);
    expect(rows[2].intensityReductionPercent).toBeCloseTo(100 * 3 / 13);
  });
  it("separa crescimento de produção da eficiência das ações", () => {
    const row = annualScenarios(2022, 1, 130, baseline, [{ ...action, fullYear: 2023 }], { 2023: 20 })[0];
    expect(row.withoutActions).toBe(260);
    expect(row.withActions).toBe(200);
    expect(row.intensity).toBe(10);
    expect(row.baseIntensity).toBe(13);
  });
  it("não soma reduções de ações sobrepostas na mesma categoria", () => {
    const row = annualScenarios(2022, 1, 130, baseline, [{ ...action, fullYear: 2023 }, { ...action, fullYear: 2023, reductionPercent: 50 }], { 2023: 10 })[0];
    expect(row.avoided).toBe(50);
    expect(row.withActions).toBe(80);
  });
  it("exclui ações não selecionadas ou sem estimativa em vez de inventar reduções", () => {
    const row = annualScenarios(2022, 1, 130, baseline, [{ ...action, selected: false }, { ...action, reductionPercent: null }], { 2023: 10 })[0];
    expect(row.avoided).toBe(0);
    expect(row.withActions).toBe(130);
  });
  it("não mostra intensidade zero quando produção está ausente", () => {
    expect(annualScenarios(2022, 1, 130, baseline, [action], { 2023: null })[0].intensity).toBeNull();
    expect(annualScenarios(2022, 1, 130, { ...baseline, production: null }, [action], { 2023: 10 })[0].intensity).toBeNull();
    expect(annualScenarios(2022, 1, 130, baseline, [action], { 2023: 0 })[0].intensity).toBeNull();
  });
  it("limita redução à categoria elegível e mantém anos futuros dinâmicos", () => {
    const row = annualScenarios(2030, 1, 130, baseline, [{ ...action, fullYear: 2031, reductionPercent: 100 }], { 2031: 10 })[0];
    expect(row.year).toBe(2031);
    expect(row.withActions).toBe(30);
  });
  it("rejeita percentuais de IA fora de 0 a 100", () => {
    const a = { priority: 1, title: "Eficiência", scope: 1, categoryId: "combustao_estacionaria", evidence: "100", justification: "Materialidade", impact: "A validar", effort: "Baixo", timeframe: "1 ano", steps: ["Medir"], estimateAssumption: "Hipótese", reductionPercent: 101 };
    expect(adviceSchema.safeParse({ summary: "Análise", assumptions: [], limitations: [], actions: [a] }).success).toBe(false);
  });
});