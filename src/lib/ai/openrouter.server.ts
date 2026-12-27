import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { APICallError } from "ai";

const BASE_URL = "https://openrouter.ai/api/v1";
const TIMEOUT_MS = 60_000;

/** The only place that knows which AI provider and model are in use. */
export function getAiConfig() {
  const apiKey = process.env["OPENROUTER_API_KEY"]?.trim();
  const model = process.env["OPENROUTER_MODEL"]?.trim();
  if (!apiKey || !model) return null;
  return { apiKey, model };
}

const TIMEOUT_MESSAGE = "The AI model took too long to answer. Please try again.";

/** Applies one deadline to the whole response, including a stream that stalls. */
const fetchWithDeadline = (async (input, init) => {
  const deadline = AbortSignal.timeout(TIMEOUT_MS);
  const signal = init?.signal ? AbortSignal.any([init.signal, deadline]) : deadline;
  try {
    return await fetch(input, { ...init, signal });
  } catch (error) {
    if (deadline.aborted) throw new Error(TIMEOUT_MESSAGE);
    throw error;
  }
}) as typeof fetch;

export function createAiModel(config: NonNullable<ReturnType<typeof getAiConfig>>) {
  return createOpenAICompatible({
    name: "openrouter",
    baseURL: BASE_URL,
    apiKey: config.apiKey,
    headers: { "X-Title": "AI Sports Hub" },
    fetch: fetchWithDeadline,
  })(config.model);
}

function statusOf(error: unknown): number | undefined {
  if (APICallError.isInstance(error)) return error.statusCode;
  const inner = (error as { lastError?: unknown } | null)?.lastError;
  return inner ? statusOf(inner) : undefined;
}

/** Turns provider failures into messages a visitor can act on, without leaking details. */
export function describeAiError(error: unknown): string {
  const status = statusOf(error);
  console.error("[ai]", status ?? "", error instanceof Error ? error.message : error);
  if (
    error instanceof Error &&
    (error.message === TIMEOUT_MESSAGE || error.name === "TimeoutError")
  )
    return TIMEOUT_MESSAGE;
  if (status === 401 || status === 403)
    return "The AI provider rejected this server's API key. The site owner needs to check it.";
  if (status === 402) return "The AI provider account is out of credit.";
  if (status === 404 || status === 400)
    return "The configured AI model is unavailable. The site owner needs to check OPENROUTER_MODEL.";
  if (status === 429) return "The AI provider is busy. Please wait a moment and try again.";
  return "The AI provider could not answer. Please try again.";
}
