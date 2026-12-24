import { describe, expect, it, vi } from "vitest";
import { buildBoundedPromptJson, PromptPayloadTooLargeError } from "../../supabase/functions/recommend-reductions/compactPayload";
import { extractTokenUsage, finalizeAiUsage, reserveAiUsage } from "../../supabase/functions/recommend-reductions/usageGuard";

const input = () => ({
  goal: "Reduzir emissões sem inventar dados",
  organization: { name: "Teste", sector: "Indústria", baseYear: 2025, inventoryYears: [2025, 2026], consolidationApproach: "operacional" },
  baseline: { total: 10, biogenic: 3 }, annualTotals: [], scenarioBaseline: {},
  sources: [
    { scope: 1, category_id: "combustao", source: "Fonte", gas: "CO2", is_biomass: false, years: { 2025: { emission: 10 } } },
    { scope: 1, category_id: "biogenico", source: "Biomassa", gas: "CO2", is_biomass: true, years: { 2025: { emission: 3 } } },
  ], targets: [], actions: [], productionData: [], maxChars: 45000,
});

describe("compactador puro", () => {
  it("preserva totais, separa biogênico e não transforma ano vazio em emissão reportada", () => {
    const original = input();
    const snapshot = JSON.stringify(original);
    const result = buildBoundedPromptJson(original);
    const parsed = JSON.parse(result.serialized);
    expect(parsed.baseline).toEqual({ total: 10, biogenic: 3 });
    expect(result.validScopeCategories).toEqual([{ scope: 1, categoryId: "combustao" }]);
    expect(parsed.inventorySummary.groups.find((g: { biogenic: boolean }) => !g.biogenic).years[2026])
      .toEqual({ emission: 0, reportedSources: 0, missingSources: 1 });
    expect(JSON.stringify(original)).toBe(snapshot);
  });
  it("remove detalhes completos mantendo JSON válido e agregados", () => {
    const full = buildBoundedPromptJson(input());
    const limited = buildBoundedPromptJson({ ...input(), maxChars: full.serialized.length - 100 });
    const parsed = JSON.parse(limited.serialized);
    expect(limited.serialized.length).toBeLessThanOrEqual(full.serialized.length - 100);
    expect(parsed.compaction.omittedSourceDetails).toBeGreaterThan(0);
    expect(parsed.inventorySummary.groups).toEqual(JSON.parse(full.serialized).inventorySummary.groups);
    expect(parsed.baseline.total).toBe(10);
  });
  it("rejeita se o resumo obrigatório não cabe", () => {
    expect(() => buildBoundedPromptJson({ ...input(), maxChars: 10 })).toThrow(PromptPayloadTooLargeError);
  });
  it("preserva zero de mercado e instrumento sem misturar com localização", () => {
    const data = input();
    Object.assign(data.sources[0], { scope: 2, years: { 2025: { emission: 10, marketEmission: 0, marketEmissionFactor: 0, marketInstrument: "Certificado" } } });
    const parsed = JSON.parse(buildBoundedPromptJson(data).serialized);
    expect(parsed.sourceDetails[0].years[2025].marketEmission).toBe(0);
    expect(parsed.inventorySummary.groups[0].years[2025].emission).toBeDefined();
    expect(parsed.sourceDetails[0].years[2025].emission).toBe(10);
  });
});

describe("cota e auditoria por RPC autenticada", () => {
  it("extrai tokens reais, preserva zero e deixa valores ausentes desconhecidos", () => {
    expect(extractTokenUsage({ usage: { input_tokens: 100, output_tokens: 0 } })).toEqual({ tokensIn: 100, tokensOut: 0 });
    expect(extractTokenUsage({ usage: { input_tokens: -1, output_tokens: Infinity } })).toEqual({ tokensIn: undefined, tokensOut: undefined });
    expect(extractTokenUsage(null).tokensIn).toBeUndefined();
  });
  it("reserva usando os limites do banco, sem parâmetros de cota do cliente", async () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const db = { rpc: vi.fn().mockResolvedValue({ data: id, error: null }) };
    expect(await reserveAiUsage(db, { organizationId: id, model: "modelo", inputChars: 100 })).toEqual({ logId: id, error: null });
    expect(db.rpc).toHaveBeenCalledWith("reserve_ai_usage", { _org_id: id, _function_name: "recommend-reductions", _model: "modelo", _input_chars: 100 });
  });
  it.each([
    ["AI_AUTH_REQUIRED", 401], ["AI_FORBIDDEN", 403], ["AI_ORG_INACTIVE", 404],
    ["AI_RATE_LIMIT:COOLDOWN", 429], ["AI_RATE_LIMIT:HOURLY", 429], ["AI_RATE_LIMIT:MONTHLY", 429],
    ["detalhe privado do banco", 503],
  ])("bloqueia a chamada quando o banco retorna %s", async (message, status) => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: null, error: { message } }) };
    const result = await reserveAiUsage(db, { organizationId: "org", model: "modelo", inputChars: 100 });
    expect(result.logId).toBeNull();
    expect(result.error?.status).toBe(status);
    expect(result.error?.message).not.toContain("detalhe privado");
  });
  it("falha fechada em desconexão ou reserva sem id", async () => {
    for (const rpc of [vi.fn().mockRejectedValue(new Error("rede")), vi.fn().mockResolvedValue({ data: null, error: null })]) {
      expect((await reserveAiUsage({ rpc }, { organizationId: "org", model: "modelo", inputChars: 10 })).error?.status).toBe(503);
    }
  });
  it("finaliza sem inventar custo ou tokens ausentes", async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: null, error: null }) };
    expect(await finalizeAiUsage(db, { logId: "id", status: "failed", errorCode: "X".repeat(90) })).toBe(true);
    expect(db.rpc).toHaveBeenCalledWith("finalize_ai_usage", {
      _log_id: "id", _status: "failed", _tokens_in: null, _tokens_out: null,
      _estimated_cost_usd: null, _error_code: "X".repeat(80),
    });
  });
  it("não lança erro de finalização sobre a resposta original", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      expect(await finalizeAiUsage({ rpc: vi.fn().mockRejectedValue(new Error("rede")) }, { logId: "id", status: "failed" })).toBe(false);
    } finally { log.mockRestore(); }
  });
});