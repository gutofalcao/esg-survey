// supabase/functions/recommend-reductions/usageGuard.ts
// Structural type shared by the authenticated Deno client and offline test doubles.
interface RpcClient {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<{
    data: unknown;
    error: { message?: string; code?: string } | null;
  }>;
}

// Vitest runs outside Deno; only the server runtime supplies these settings.
const env = (globalThis as typeof globalThis & {
  Deno?: { env: { get(name: string): string | undefined } };
}).Deno?.env;

/** Valor ausente ou inválido volta ao padrão: um limite NaN chegaria nulo ao banco e poderia liberar o uso. */
export function envNumber(value: string | undefined, fallback: number): number {
  const parsed = value?.trim() ? Number(value) : NaN;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export const AI_LIMITS = {
  functionName: "recommend-reductions",
  cooldownSeconds: envNumber(env?.get("AI_RECO_COOLDOWN_SECONDS"), 30),
  hourlyLimit: envNumber(env?.get("AI_RECO_HOURLY_LIMIT"), 5),
  monthlyLimit: envNumber(env?.get("AI_RECO_MONTHLY_LIMIT"), 30),
  inputCostPer1MUsd: envNumber(env?.get("AI_INPUT_COST_PER_1M_USD"), 0),
  outputCostPer1MUsd: envNumber(env?.get("AI_OUTPUT_COST_PER_1M_USD"), 0),
} as const;

export interface ReserveErrorResponse {
  status: number;
  code: string;
  message: string;
  retryAfterSeconds?: number;
}

export interface TokenUsage {
  tokensIn: number | null;
  tokensOut: number | null;
  estimatedCostUsd: number | null;
}

/**
 * Converte as exceções levantadas pela RPC reserve_ai_usage em respostas HTTP
 * amigáveis em PT-BR sem vazar detalhes internos do Postgres.
 */
export function mapReserveRpcError(error: { message?: string; code?: string } | null): ReserveErrorResponse {
  const raw = error?.message ?? "";

  if (raw.includes("AI_RATE_LIMIT:COOLDOWN")) {
    return {
      status: 429,
      code: "AI_RATE_LIMIT_COOLDOWN",
      message: `Aguarde ${AI_LIMITS.cooldownSeconds} segundos antes de solicitar uma nova recomendação de IA.`,
      retryAfterSeconds: AI_LIMITS.cooldownSeconds,
    };
  }

  if (raw.includes("AI_RATE_LIMIT:HOURLY")) {
    return {
      status: 429,
      code: "AI_RATE_LIMIT_HOURLY",
      message: `Esta organização atingiu o limite de ${AI_LIMITS.hourlyLimit} recomendações de IA por hora. Tente novamente em instantes.`,
      retryAfterSeconds: 3600,
    };
  }

  if (raw.includes("AI_RATE_LIMIT:MONTHLY")) {
    return {
      status: 429,
      code: "AI_RATE_LIMIT_MONTHLY",
      message: `A cota mensal de ${AI_LIMITS.monthlyLimit} recomendações de IA desta organização foi atingida. O limite será renovado no início do próximo mês.`,
    };
  }

  if (raw.includes("AI_ORG_INACTIVE")) {
    return {
      status: 403,
      code: "AI_ORG_INACTIVE",
      message: "Esta organização está cancelada ou inativa e não pode gerar recomendações de IA.",
    };
  }

  if (raw.includes("AI_FORBIDDEN")) {
    return {
      status: 403,
      code: "AI_FORBIDDEN",
      message: "Você precisa de permissão de edição nesta organização para gerar recomendações de IA.",
    };
  }

  if (raw.includes("AI_AUTH_REQUIRED")) {
    return {
      status: 401,
      code: "AI_AUTH_REQUIRED",
      message: "Sessão inválida ou expirada. Faça login novamente para continuar.",
    };
  }

  return {
    status: 500,
    code: "AI_USAGE_RESERVE_FAILED",
    message: "Não foi possível validar o limite de uso de IA no momento. Tente novamente.",
  };
}

export async function reserveAiUsage(
  db: RpcClient,
  params: {
    organizationId: string;
    model: string;
    inputChars: number;
  },
): Promise<{ logId: string; error: null } | { logId: null; error: ReserveErrorResponse }> {
  let result: Awaited<ReturnType<RpcClient["rpc"]>>;
  try {
    result = await db.rpc("reserve_ai_usage", {
    _org_id: params.organizationId,
    _function_name: AI_LIMITS.functionName,
    _model: params.model,
    _input_chars: params.inputChars,
    _cooldown_seconds: AI_LIMITS.cooldownSeconds,
    _hourly_limit: AI_LIMITS.hourlyLimit,
    _monthly_limit: AI_LIMITS.monthlyLimit,
    });
  } catch {
    return { logId: null, error: mapReserveRpcError(null) };
  }
  const { data, error } = result;

  if (error || typeof data !== "string") {
    console.error("[recommend-reductions] reserve_ai_usage blocked/failed:", {
      code: error?.code ?? "NO_LOG_ID",
      message: error?.message ?? "Empty log id",
    });
    return { logId: null, error: mapReserveRpcError(error) };
  }

  return { logId: data, error: null };
}

export async function finalizeAiUsage(
  db: RpcClient,
  params: {
    logId: string;
    status: "succeeded" | "failed";
    usage?: TokenUsage;
    errorCode?: string | null;
  },
): Promise<void> {
  try {
    const { error } = await db.rpc("finalize_ai_usage", {
      _log_id: params.logId,
      _status: params.status,
      _tokens_in: params.usage?.tokensIn ?? null,
      _tokens_out: params.usage?.tokensOut ?? null,
      _estimated_cost_usd: params.usage?.estimatedCostUsd ?? null,
      _error_code: params.errorCode ?? null,
    });

    if (error) {
      console.error("[recommend-reductions] finalize_ai_usage error:", {
        code: error.code,
        message: error.message,
      });
    }
  } catch (err) {
    console.error("[recommend-reductions] finalize_ai_usage unexpected failure:", {
      message: err instanceof Error ? err.message : "unknown",
    });
  }
}

/**
 * Extrai contadores de tokens de forma defensiva para diferentes formatos de retorno
 * do @lovable.dev/ai-gateway (OpenAI Responses API ou Chat Completions).
 */
export function extractTokenUsage(gatewayResponse: unknown): TokenUsage {
  const res = gatewayResponse as Record<string, unknown> | null;
  const usageObj = (res?.usage ??
    (res?.meta as Record<string, unknown> | undefined)?.usage ??
    (res?.raw as Record<string, unknown> | undefined)?.usage) as Record<string, unknown> | undefined;

  const rawIn = usageObj?.input_tokens ?? usageObj?.prompt_tokens;
  const rawOut = usageObj?.output_tokens ?? usageObj?.completion_tokens;

  const tokensIn = typeof rawIn === "number" && Number.isFinite(rawIn) ? Math.round(rawIn) : null;
  const tokensOut = typeof rawOut === "number" && Number.isFinite(rawOut) ? Math.round(rawOut) : null;

  let estimatedCostUsd: number | null = null;
  if (
    tokensIn !== null &&
    tokensOut !== null &&
    (AI_LIMITS.inputCostPer1MUsd > 0 || AI_LIMITS.outputCostPer1MUsd > 0)
  ) {
    const cost =
      (tokensIn / 1_000_000) * AI_LIMITS.inputCostPer1MUsd + (tokensOut / 1_000_000) * AI_LIMITS.outputCostPer1MUsd;
    estimatedCostUsd = Number(cost.toFixed(6));
  }

  return { tokensIn, tokensOut, estimatedCostUsd };
}
