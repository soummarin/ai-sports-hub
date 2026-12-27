import { z } from "zod";

export const MAX_BODY_BYTES = 100_000;
export const MAX_MESSAGE_CHARS = 2_000;
const MAX_HISTORY = 20;

const part = z.object({ type: z.string(), text: z.string().max(20_000).optional() });
const requestSchema = z.object({
  messages: z
    .array(
      z.object({
        id: z.string().max(200).optional(),
        // System messages are refused: only this server writes instructions.
        role: z.enum(["user", "assistant"]),
        parts: z.array(part).max(50),
      }),
    )
    .min(1)
    .max(200),
  favorites: z
    .array(
      z.object({
        sport: z.enum(["football", "f1", "nba", "ufc"]),
        name: z.string().trim().min(1).max(60),
      }),
    )
    .max(200)
    .optional(),
  /** Page the question is about; its facts are looked up on the server. */
  subject: z
    .object({ type: z.enum(["event", "team", "driver"]), id: z.string().min(1).max(160) })
    .optional(),
});
export type ChatRequest = {
  messages: { role: "user" | "assistant"; content: string }[];
  favorites: { sport: "football" | "f1" | "nba" | "ufc"; name: string }[];
  subject?: { type: "event" | "team" | "driver"; id: string };
};

export type ParsedRequest = { ok: true; data: ChatRequest } | { ok: false; error: string };

export function parseChatRequest(body: string): ParsedRequest {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return { ok: false, error: "The request was not valid JSON." };
  }
  const parsed = requestSchema.safeParse(json);
  if (!parsed.success) return { ok: false, error: "The chat request was not in a valid format." };

  const messages = parsed.data.messages
    .map((message) => ({
      role: message.role,
      content: message.parts
        .map((p) => (p.type === "text" ? (p.text ?? "") : ""))
        .join("")
        .trim(),
    }))
    .filter((message) => message.content)
    .slice(-MAX_HISTORY);
  const last = messages.at(-1);
  if (last?.role !== "user") return { ok: false, error: "Please enter a question." };
  if (last.content.length > MAX_MESSAGE_CHARS) {
    return {
      ok: false,
      error: `Please keep your question under ${MAX_MESSAGE_CHARS} characters.`,
    };
  }
  return {
    ok: true,
    data: {
      messages,
      favorites: (parsed.data.favorites ?? []).slice(0, 20),
      ...(parsed.data.subject ? { subject: parsed.data.subject } : {}),
    },
  };
}
