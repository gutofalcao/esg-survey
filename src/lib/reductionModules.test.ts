import { describe, expect, it, vi } from "vitest";
import { buildBoundedPromptJson, PromptPayloadTooLargeError } from "../../supabase/functions/recommend-reductions/compactPayload";
import { AI_LIMITS, envNumber, extractTokenUsage, finalizeAiUsage, reserveAiUsage } from "../../supabase/functions/recommend-reductions/usageGuard";

const input = () => ({
  goal: "Reduzir emissões sem inventar dados",
  organization: { name: "Teste", sector: "Indústria", baseYear: 2025, inventoryYears: [2025, 2026], consolidationApproach: "operacional" },
  baseline: { total: 10, biogenic: 3 }, annualTotals: [], scenarioBaseline: {},
  sources: [
    { id: "fonte-1", input_unit: "L", scope: 1, category_id: "combustao", source: "Fonte", gas: "CO2", is_biomass: false, years: { 2025: { emission: 10 } } },
    { id: "fonte-2", input_unit: "L", scope: 1, category_id: "biogenico", source: "Biomassa", gas: "CO2", is_biomass: true, years: { 2025: { emission: 3 } } },
  ], targets: [], actions: [], productionData: [], maxChars: 45000,
});

describe("compactador puro", () => {
  it("preserva totais, separa biogênico e não transforma ano vazio em emissão reportada", () => {
    const original = input();
    const snapshot = JSON.stringify(original);
    const result = buildBoundedPromptJson(original);
    const parsed = JSON.parse(result.serialized);
    expect(parsed.baseline).toEqual({ total: 10, biogenic: 3 });
    expect(result.validScopeCategories).toEqual([{ scope: 1, categoryId: "combustao" }, { scope: 1, categoryId: "biogenico" }]);
    const categories = parsed.inventorySummary.categorySummaries;
    expect(categories.find((g: { categoryId: string }) => g.categoryId === "combustao").emissionsByYear)
      .toEqual({ 2025: 10 });
    expect(categories.find((g: { categoryId: string }) => g.categoryId === "biogenico").biogenicByYear)
      .toEqual({ 2025: 3 });
    expect(categories.reduce((sum: number, g: { totalEmission: number }) => sum + g.totalEmission, 0)).toBe(10);
    expect(JSON.stringify(original)).toBe(snapshot);
  });
  it("remove detalhes completos mantendo JSON válido e agregados", () => {
    const full = buildBoundedPromptJson(input());
    const limited = buildBoundedPromptJson({ ...input(), maxChars: full.serialized.length - 100 });
    const parsed = JSON.parse(limited.serialized);
    expect(limited.serialized.length).toBeLessThanOrEqual(full.serialized.length - 100);
    expect(parsed.inventorySummary.topSources.length).toBeLessThan(JSON.parse(full.serialized).inventorySummary.topSources.length);
    expect(parsed.inventorySummary.categorySummaries).toEqual(JSON.parse(full.serialized).inventorySummary.categorySummaries);
    expect(parsed.baseline.total).toBe(10);
  });
  it("rejeita se o resumo obrigatório não cabe", () => {
    expect(() => buildBoundedPromptJson({ ...input(), maxChars: 10 })).toThrow(PromptPayloadTooLargeError);
  });
  it("preserva zero de mercado e instrumento sem misturar com localização", () => {
    const data = input();
    Object.assign(data.sources[0], { scope: 2, years: { 2025: { emission: 10, marketEmission: 0, marketEmissionFactor: 0, marketInstrument: "Certificado" } } });
    const parsed = JSON.parse(buildBoundedPromptJson(data).serialized);
    const electricity = parsed.inventorySummary.categorySummaries.find((g: { scope: number }) => g.scope === 2);
    expect(electricity.marketEmissionsByYear[2025]).toBe(0);
    expect(electricity.emissionsByYear[2025]).toBe(10);
    expect(electricity.hasMarketInstruments).toBe(true);
  });
});

describe("resumo do ano de referência", () => {
  const row = (id: string, over: object) => ({ id, input_unit: "MWh", scope: 2, category_id: "eletricidade_grid", source: id, gas: "CO2", is_biomass: false, years: {}, ...over });
  const summary = (sources: ReturnType<typeof row>[]) =>
    JSON.parse(buildBoundedPromptJson({ ...input(), referenceYear: 2026, sources }).serialized).inventorySummary;
  it("ordena pelas emissões do ano escolhido, e não pela soma dos anos", () => {
    const result = summary([
      row("desativada", { years: { 2025: { emission: 1000 }, 2026: { emission: 1 } } }),
      row("atual", { emission_factor: 0.05, years: { 2026: { emission: 9, activityData: 180 } } }),
    ]);
    expect(result.topSources[0]).toMatchObject({ source: "atual", totalEmission: 9, activity: 180, emissionFactor: 0.05 });
    expect(result.categorySummaries[0].totalEmission).toBe(10);
  });
  it("não informa total de mercado quando a cobertura está incompleta", () => {
    const [category] = summary([
      row("a", { years: { 2026: { emission: 5, activityData: 100, marketEmission: 1 } } }),
      row("b", { years: { 2026: { emission: 5, activityData: 100 } } }),
    ]).categorySummaries;
    expect(category.marketEmissionsByYear).toEqual({});
    expect(category.incompleteMarketYears).toEqual(["2026"]);
  });
  it("limite mal configurado volta ao padrão em vez de liberar o uso", () => {
    expect([envNumber("abc", 5), envNumber("", 5), envNumber("-1", 5), envNumber(undefined, 5), envNumber("0", 5), envNumber("8", 5)]).toEqual([5, 5, 5, 5, 0, 8]);
  });
});

describe("cota e auditoria por RPC autenticada", () => {
  it("extrai tokens reais, preserva zero e deixa valores ausentes desconhecidos", () => {
    expect(extractTokenUsage({ usage: { input_tokens: 100, output_tokens: 0 } })).toEqual({ tokensIn: 100, tokensOut: 0, estimatedCostUsd: null });
    expect(extractTokenUsage({ usage: { input_tokens: NaN, output_tokens: Infinity } })).toEqual({ tokensIn: null, tokensOut: null, estimatedCostUsd: null });
    expect(extractTokenUsage(null).tokensIn).toBeNull();
  });
  it("reserva usando os limites configurados no servidor", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const db = { rpc: vi.fn().mockResolvedValue({ data: id, error: null }) };
    expect(await reserveAiUsage(db, { organizationId: id, model: "modelo", inputChars: 100 })).toEqual({ logId: id, error: null });
    expect(db.rpc).toHaveBeenCalledWith("reserve_ai_usage", { _org_id: id, _function_name: "recommend-reductions", _model: "modelo", _input_chars: 100,
      _cooldown_seconds: AI_LIMITS.cooldownSeconds, _hourly_limit: AI_LIMITS.hourlyLimit, _monthly_limit: AI_LIMITS.monthlyLimit });
  });
  it.each([
    ["AI_AUTH_REQUIRED", 401], ["AI_FORBIDDEN", 403], ["AI_ORG_INACTIVE", 403],
    ["AI_RATE_LIMIT:COOLDOWN", 429], ["AI_RATE_LIMIT:HOURLY", 429], ["AI_RATE_LIMIT:MONTHLY", 429],
    ["detalhe privado do banco", 500],
  ])("bloqueia a chamada quando o banco retorna %s", async (message, status) => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: null, error: { message } }) };
    const result = await reserveAiUsage(db, { organizationId: "org", model: "modelo", inputChars: 100 });
    expect(result.logId).toBeNull();
    expect(result.error?.status).toBe(status);
    expect(result.error?.message).not.toContain("detalhe privado");
  });
  it("falha fechada em desconexão ou reserva sem id", async () => {
    for (const rpc of [vi.fn().mockRejectedValue(new Error("rede")), vi.fn().mockResolvedValue({ data: null, error: null })]) {
      expect((await reserveAiUsage({ rpc }, { organizationId: "org", model: "modelo", inputChars: 10 })).error?.status).toBe(500);
    }
  });
  it("finaliza sem inventar custo ou tokens ausentes", async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: null, error: null }) };
    await expect(finalizeAiUsage(db, { logId: "id", status: "failed", errorCode: "FALHA" })).resolves.toBeUndefined();
    expect(db.rpc).toHaveBeenCalledWith("finalize_ai_usage", {
      _log_id: "id", _status: "failed", _tokens_in: null, _tokens_out: null,
      _estimated_cost_usd: null, _error_code: "FALHA",
    });
  });
  it("não lança erro de finalização sobre a resposta original", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await expect(finalizeAiUsage({ rpc: vi.fn().mockRejectedValue(new Error("rede")) }, { logId: "id", status: "failed" })).resolves.toBeUndefined();
    } finally { log.mockRestore(); }
  });
});