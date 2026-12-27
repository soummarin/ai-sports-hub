import type { AiSource } from "./context.server";

export type AiMetadata = { model?: string; sources?: AiSource[] };
type Handlers = { onText: (delta: string) => void; onMetadata?: (metadata: AiMetadata) => void };

/** Reads the chat endpoint's event stream. Throws on provider errors and empty answers. */
export async function readAiStream(
  body: ReadableStream<Uint8Array<ArrayBuffer>>,
  handlers: Handlers,
) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let received = false;

  const handleLine = (line: string) => {
    if (!line.startsWith("data: ")) return;
    const payload = line.slice(6).trim();
    if (!payload || payload === "[DONE]") return;
    const event = JSON.parse(payload) as {
      type: string;
      delta?: string;
      errorText?: string;
      messageMetadata?: AiMetadata;
    };
    if (event.type === "error") throw new Error(event.errorText || "The AI could not answer.");
    if (event.messageMetadata) handlers.onMetadata?.(event.messageMetadata);
    if (event.type === "text-delta" && event.delta) {
      received = true;
      handlers.onText(event.delta);
    }
  };

  for (;;) {
    const { done, value } = await reader.read();
    buffer += value ?? "";
    const lines = buffer.split("\n");
    buffer = done ? "" : (lines.pop() ?? "");
    lines.forEach(handleLine);
    if (done) break;
  }
  if (!received) throw new Error("The AI returned an empty answer. Please try again.");
}

/** Browsers report a dropped connection as "network error" or "Failed to fetch". */
export function describeStreamError(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/network error|failed to fetch|load failed|networkerror|terminated/i.test(message))
    return "The connection was lost before the answer finished. Please try again.";
  return message || "The AI could not answer. Please try again.";
}
