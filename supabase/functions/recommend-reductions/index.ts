// supabase/functions/recommend-reductions/index.ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { z } from "https://esm.sh/zod@3.24.2";
import { generateResponse, GatewayError } from "npm:@lovable.dev/ai-gateway@^0.1.16";
import { adviceJsonSchema, adviceSchema, annualScenarios, inventoryBaseline, scenarioBaseline } from "./contracts.ts";
import { buildBoundedPromptJson, PromptPayloadTooLargeError, type EmissionSourceRow } from "./compactPayload.ts";
import { extractTokenUsage, finalizeAiUsage, reserveAiUsage, type TokenUsage } from "./usageGuard.ts";

const MODEL_ID = "openai/gpt-6.1-sol";
const MAX_SOURCES_FETCH = 500;
const MAX_PROMPT_CHARS = 45_000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const requestSchema = z.object({
  organizationId: z.string().uuid("Identificador de organização inválido."),
  goal: z
    .string()
    .trim()
    .min(10, "Descreva a meta ou desafio com pelo menos 10 caracteres.")
    .max(3000, "A descrição da meta deve ter no máximo 3.000 caracteres."),
});

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      ...extraHeaders,
    },
  });
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Método não permitido.", code: "METHOD_NOT_ALLOWED" }, 405);
  }

  // 1. Autenticação obrigatória via Bearer JWT (sem service_role)
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return jsonResponse({ error: "Autenticação obrigatória.", code: "AI_AUTH_REQUIRED" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !supabaseAnonKey) {
    console.error("[recommend-reductions] Missing SUPABASE_URL or SUPABASE_ANON_KEY");
    return jsonResponse({ error: "Serviço temporariamente indisponível.", code: "SERVER_MISCONFIGURED" }, 500);
  }

  const db = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const {
    data: { user },
    error: authError,
  } = await db.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: "Sessão inválida ou expirada. Faça login novamente.", code: "AI_AUTH_REQUIRED" }, 401);
  }

  // 2. Validação do corpo da requisição (antes de consumir cota)
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return jsonResponse({ error: "Corpo JSON inválido.", code: "INVALID_JSON" }, 400);
  }

  const parsedReq = requestSchema.safeParse(rawBody);
  if (!parsedReq.success) {
    return jsonResponse(
      {
        error: parsedReq.error.issues[0]?.message ?? "Parâmetros inválidos.",
        code: "VALIDATION_ERROR",
      },
      400,
    );
  }

  const { organizationId, goal } = parsedReq.data;

  // 3. Carrega dados ativos sob RLS do chamador
  const [orgRes, sourcesRes, targetsRes, actionsRes, prodRes] = await Promise.all([
    db
      .from("organizations")
      .select("id, name, sector, base_year, inventory_years, consolidation_approach")
      .eq("id", organizationId)
      .is("deleted_at", null)
      .maybeSingle(),
    db
      .from("emission_sources")
      .select("id, scope, category_id, source, gas, input_unit, is_biomass, years")
      .eq("organization_id", organizationId)
      .is("deleted_at", null)
      .limit(MAX_SOURCES_FETCH),
    db
      .from("reduction_targets")
      .select("scope, base_year, target_year, reduction_percent, type, intensity_metric")
      .eq("organization_id", organizationId)
      .is("deleted_at", null),
    db
      .from("reduction_actions")
      .select("title, scope, category_id, estimated_reduction, status, deadline, investment_brl")
      .eq("organization_id", organizationId)
      .is("deleted_at", null),
    db
      .from("production_data")
      .select("year, volume, unit")
      .eq("organization_id", organizationId)
      .is("deleted_at", null),
  ]);

  if (orgRes.error || !orgRes.data) {
    return jsonResponse(
      {
        error: "Organização não encontrada ou sem permissão de acesso.",
        code: "ORG_NOT_FOUND",
      },
      404,
    );
  }

  if (sourcesRes.error || targetsRes.error || actionsRes.error || prodRes.error) {
    console.error("[recommend-reductions] Error loading inventory data:", {
      sources: sourcesRes.error?.code,
      targets: targetsRes.error?.code,
      actions: actionsRes.error?.code,
      prod: prodRes.error?.code,
    });
    return jsonResponse(
      { error: "Não foi possível carregar os dados do inventário.", code: "INVENTORY_LOAD_ERROR" },
      500,
    );
  }

  const sources = (sourcesRes.data ?? []) as EmissionSourceRow[];
  if (sources.length === 0) {
    return jsonResponse(
      {
        error: "Cadastre ao menos uma fonte de emissão ativa antes de solicitar recomendações de redução por IA.",
        code: "EMPTY_INVENTORY",
      },
      422,
    );
  }

  // 4. Calcula baselines locais e compacta o payload ANTES de reservar cota de IA
  //    (ajuste os argumentos de inventoryBaseline / scenarioBaseline / annualScenarios
  //     se a assinatura no seu contracts.ts diferir)
  const baseline = inventoryBaseline(sources);
  const annualTotals = annualScenarios(sources, prodRes.data ?? []);
  const scenBaseline = scenarioBaseline(sources, actionsRes.data ?? []);

  let serializedPrompt: string;
  let validScopeCategories: Array<{ scope: number; categoryId: string }>;

  try {
    const compacted = buildBoundedPromptJson({
      goal,
      organization: {
        name: orgRes.data.name,
        sector: orgRes.data.sector,
        baseYear: orgRes.data.base_year,
        inventoryYears: orgRes.data.inventory_years,
        consolidationApproach: orgRes.data.consolidation_approach,
      },
      baseline,
      annualTotals,
      scenarioBaseline: scenBaseline,
      sources,
      targets: targetsRes.data ?? [],
      actions: actionsRes.data ?? [],
      productionData: prodRes.data ?? [],
      maxChars: MAX_PROMPT_CHARS,
    });

    serializedPrompt = compacted.serialized;
    validScopeCategories = compacted.validScopeCategories;
  } catch (err) {
    if (err instanceof PromptPayloadTooLargeError) {
      return jsonResponse(
        {
          error: "O volume de dados do inventário excedeu o limite suportado para análise automática.",
          code: "PAYLOAD_TOO_LARGE",
        },
        413,
      );
    }
    throw err;
  }

  // 5. Reserva atômica na tabela ai_usage_logs (valida permissão can_write_org, org ativa e rate limits)
  const reservation = await reserveAiUsage(db, {
    organizationId,
    model: MODEL_ID,
    inputChars: serializedPrompt.length,
  });

  if (reservation.error || !reservation.logId) {
    const headers: Record<string, string> = {};
    if (reservation.error?.retryAfterSeconds) {
      headers["Retry-After"] = String(reservation.error.retryAfterSeconds);
    }
    return jsonResponse(
      {
        error: reservation.error.message,
        code: reservation.error.code,
      },
      reservation.error.status,
      headers,
    );
  }

  const logId = reservation.logId;
  let finalStatus: "succeeded" | "failed" = "failed";
  let usage: TokenUsage | undefined;
  let errorCode: string | null = null;

  // 6. Chamada ao gateway de IA com finalização garantida no finally
  try {
    const systemPrompt = [
      "Você é um consultor especialista em inventários de GEE (PBGHGP / GHG Protocol) e descarbonização corporativa.",
      "Analise exclusivamente os dados reais fornecidos no JSON do inventário da empresa e o desafio do gestor.",
      "Sugira entre 3 e 6 ações de redução priorizadas, realistas e aderentes ao setor da organização.",
      "REGRAS OBRIGATÓRIAS:",
      "- Use SOMENTE pares (scope, categoryId) presentes em inventorySummary.validScopeCategories.",
      "- Nunca some CO₂ biogênico aos totais de emissões fósseis dos Escopos 1, 2 ou 3.",
      "- Não invente dados de atividade ou fatores que não estejam no payload.",
      "- Responda estritamente no JSON Schema solicitado, em português do Brasil.",
    ].join("\n");

    const gatewayResponse = await generateResponse({
      model: MODEL_ID,
      instructions: systemPrompt,
      input: serializedPrompt,
      text: {
        format: {
          type: "json_schema",
          name: "reduction_advice",
          strict: true,
          schema: adviceJsonSchema,
        },
      },
    });

    usage = extractTokenUsage(gatewayResponse);

    // Recusa explícita do modelo
    if ((gatewayResponse as { refusal?: string }).refusal) {
      errorCode = "MODEL_REFUSAL";
      return jsonResponse(
        {
          error:
            "O modelo recusou gerar recomendações para o texto informado. Reformule o objetivo com foco em redução de emissões.",
          code: errorCode,
        },
        422,
      );
    }

    const rawText = (gatewayResponse as { output_text?: string }).output_text;
    if (!rawText) {
      errorCode = "INCOMPLETE_MODEL_RESPONSE";
      return jsonResponse(
        {
          error: "A IA retornou uma resposta incompleta. Tente novamente em instantes.",
          code: errorCode,
        },
        502,
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      errorCode = "INVALID_MODEL_JSON";
      return jsonResponse(
        {
          error: "A resposta da IA veio em formato inválido. Tente novamente.",
          code: errorCode,
        },
        502,
      );
    }

    const advice = adviceSchema.parse(parsedJson);

    // Validação pós-resposta: todas as ações devem referenciar scope + categoryId reais do inventário
    const validSet = new Set(validScopeCategories.map((p) => `${p.scope}::${p.categoryId}`));
    const invalidAction = advice.actions?.find(
      (action: { scope: number; categoryId: string }) => !validSet.has(`${action.scope}::${action.categoryId}`),
    );

    if (invalidAction) {
      errorCode = "INVALID_SCOPE_CATEGORY_REF";
      console.error("[recommend-reductions] Model returned nonexistent scope/category:", {
        scope: invalidAction.scope,
        categoryId: invalidAction.categoryId,
      });
      return jsonResponse(
        {
          error:
            "A IA sugeriu uma categoria inexistente no seu inventário. Tente novamente para gerar uma análise válida.",
          code: errorCode,
        },
        502,
      );
    }

    finalStatus = "succeeded";
    return jsonResponse(
      {
        advice,
        meta: {
          inputChars: serializedPrompt.length,
          tokensIn: usage.tokensIn,
          tokensOut: usage.tokensOut,
        },
      },
      200,
    );
  } catch (err) {
    if (err instanceof GatewayError) {
      const gwCode = (err as { code?: string; status?: number }).code ?? "";
      const gwStatus = (err as { status?: number }).status;

      if (gwCode === "rate_limited" || gwStatus === 429) {
        errorCode = "GATEWAY_RATE_LIMITED";
        return jsonResponse(
          {
            error: "O serviço de IA está temporariamente sobrecarregado. Tente novamente em 1 minuto.",
            code: errorCode,
          },
          429,
        );
      }

      if (gwCode === "payment_required" || gwStatus === 402) {
        errorCode = "GATEWAY_PAYMENT_REQUIRED";
        return jsonResponse(
          {
            error: "O serviço de recomendações por IA está temporariamente indisponível.",
            code: errorCode,
          },
          503,
        );
      }

      errorCode = `GATEWAY_${gwCode || gwStatus || "ERROR"}`.slice(0, 80);
      console.error("[recommend-reductions] GatewayError:", { code: errorCode });
      return jsonResponse(
        {
          error: "Falha ao consultar o provedor de IA. Tente novamente em instantes.",
          code: "AI_GATEWAY_ERROR",
        },
        502,
      );
    }

    if (err instanceof z.ZodError) {
      errorCode = "SCHEMA_MISMATCH";
      console.error("[recommend-reductions] Zod validation failed on model output:", {
        issues: err.issues.length,
      });
      return jsonResponse(
        {
          error: "A resposta da IA não atendeu ao formato esperado. Tente novamente.",
          code: errorCode,
        },
        502,
      );
    }

    errorCode = "UNEXPECTED_ERROR";
    console.error("[recommend-reductions] Unexpected error:", {
      name: err instanceof Error ? err.name : "unknown",
    });
    return jsonResponse(
      {
        error: "Ocorreu um erro interno ao gerar as recomendações.",
        code: errorCode,
      },
      500,
    );
  } finally {
    await finalizeAiUsage(db, {
      logId,
      status: finalStatus,
      usage,
      errorCode,
    });
  }
});
