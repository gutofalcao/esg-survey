/** Uses the caller's authenticated client; quota and ownership are enforced by SQL RPCs. */
interface RpcClient {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<{
    data: unknown;
    error: { message?: string; code?: string } | null;
  }>;
}

export interface TokenUsage {
  tokensIn?: number;
  tokensOut?: number;
}

export interface UsageError {
  message: string;
  code: string;
  status: number;
  retryAfterSeconds?: number;
}

export type UsageReservation =
  | { logId: string; error: null }
  | { logId: null; error: UsageError };

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? value as Record<string, unknown> : {};
}

function tokenCount(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 2_147_483_647
    ? value : undefined;
}

/** Missing usage is unknown, not zero. No pricing or cost is inferred from token counts. */
export function extractTokenUsage(response: unknown): TokenUsage {
  const usage = record(record(response).usage);
  return { tokensIn: tokenCount(usage.input_tokens), tokensOut: tokenCount(usage.output_tokens) };
}

function reservationError(message: string): UsageError {
  if (message.includes("AI_AUTH_REQUIRED"))
    return { code: "AI_AUTH_REQUIRED", status: 401, message: "Faça login novamente para solicitar a análise." };
  if (message.includes("AI_ORG_INACTIVE"))
    return { code: "AI_ORG_INACTIVE", status: 404, message: "A organização não está disponível para análise." };
  if (message.includes("AI_FORBIDDEN"))
    return { code: "AI_FORBIDDEN", status: 403, message: "Você não tem permissão para solicitar análises nesta organização." };
  if (message.includes("AI_RATE_LIMIT:COOLDOWN"))
    return { code: "AI_RATE_LIMIT:COOLDOWN", status: 429, retryAfterSeconds: 30, message: "Aguarde 30 segundos antes de solicitar outra análise." };
  if (message.includes("AI_RATE_LIMIT:HOURLY"))
    return { code: "AI_RATE_LIMIT:HOURLY", status: 429, retryAfterSeconds: 3600, message: "O limite de análises por hora foi atingido. Tente novamente em uma hora." };
  if (message.includes("AI_RATE_LIMIT:MONTHLY"))
    return { code: "AI_RATE_LIMIT:MONTHLY", status: 429, message: "O limite mensal de análises foi atingido. Aguarde o próximo mês." };
  return { code: "AI_USAGE_UNAVAILABLE", status: 503, message: "Não foi possível reservar a análise. Tente novamente mais tarde." };
}

export async function reserveAiUsage(
  db: RpcClient,
  input: { organizationId: string; model: string; inputChars: number },
): Promise<UsageReservation> {
  if (!Number.isSafeInteger(input.inputChars) || input.inputChars < 0 || input.inputChars > 2_147_483_647)
    return { logId: null, error: { code: "INVALID_INPUT_SIZE", status: 400, message: "Tamanho da análise inválido." } };
  try {
    // Do not supply client-controlled limits: SQL's existing defaults remain authoritative.
    const { data, error } = await db.rpc("reserve_ai_usage", {
      _org_id: input.organizationId,
      _function_name: "recommend-reductions",
      _model: input.model,
      _input_chars: input.inputChars,
    });
    if (error) return { logId: null, error: reservationError(error.message ?? "") };
    if (typeof data !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data))
      return { logId: null, error: reservationError("") };
    return { logId: data, error: null };
  } catch {
    return { logId: null, error: reservationError("") };
  }
}

/** Best-effort finalization never masks the response in the handler's finally block. */
export async function finalizeAiUsage(
  db: RpcClient,
  input: { logId: string; status: "succeeded" | "failed"; usage?: TokenUsage; errorCode?: string | null },
): Promise<boolean> {
  try {
    const { error } = await db.rpc("finalize_ai_usage", {
      _log_id: input.logId,
      _status: input.status,
      _tokens_in: tokenCount(input.usage?.tokensIn) ?? null,
      _tokens_out: tokenCount(input.usage?.tokensOut) ?? null,
      _estimated_cost_usd: null,
      _error_code: input.errorCode?.slice(0, 80) ?? null,
    });
    if (!error) return true;
  } catch {
    // No retry here: a disconnected client must not obscure the original inference result.
  }
  console.error("[recommend-reductions] AI_USAGE_FINALIZATION_FAILED");
  return false;
}