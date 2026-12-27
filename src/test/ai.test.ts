import { describe, expect, test } from "bun:test";
import { chooseTopics, describeHub } from "../lib/ai/context.server";
import { parseChatRequest } from "../lib/ai/chat-request";
import { buildSystemPrompt } from "../lib/ai/prompt";
import { createRateLimiter } from "../lib/ai/rate-limit.server";
import { readAiStream } from "../lib/ai/stream";
import { demoHub } from "../lib/sports/demo";

const user = (text: string) => ({ role: "user", parts: [{ type: "text", text }] });
const parse = (value: unknown) => parseChatRequest(JSON.stringify(value));

describe("chat request validation", () => {
  test("accepts a question", () => {
    expect(parse({ messages: [user("Who leads?")] })).toEqual({
      ok: true,
      data: { messages: [{ role: "user", content: "Who leads?" }], favorites: [] },
    });
  });

  test.each([
    ["bad JSON", "{"],
    ["no messages", JSON.stringify({ messages: [] })],
    ["blank question", JSON.stringify({ messages: [user("  ")] })],
    ["too long", JSON.stringify({ messages: [user("x".repeat(2001))] })],
    ["system role", JSON.stringify({ messages: [{ role: "system", parts: [] }] })],
    ["bad subject", JSON.stringify({ messages: [user("x")], subject: { type: "x", id: "1" } })],
  ])("rejects %s", (_name, body) => {
    expect(parseChatRequest(body).ok).toBe(false);
  });

  test("keeps only recent history", () => {
    const parsed = parse({ messages: Array.from({ length: 60 }, (_, i) => user(`q${i}`)) });
    expect(parsed.ok && parsed.data.messages.length).toBe(20);
  });
});

describe("rate limit", () => {
  test("limits each caller and recovers after the window", () => {
    const check = createRateLimiter(() => 100);
    expect(check("a", 2, 0).ok).toBe(true);
    expect(check("a", 2, 1).ok).toBe(true);
    expect(check("a", 2, 2).ok).toBe(false);
    expect(check("b", 2, 2).ok).toBe(true);
    expect(check("a", 2, 11 * 60_000).ok).toBe(true);
  });
  test("caps everyone together per day", () => {
    const check = createRateLimiter(() => 1);
    const start = Date.now();
    expect(check("a", 5, start).ok).toBe(true);
    expect(check("b", 5, start).ok).toBe(false);
  });
});

describe("stream reader", () => {
  const body = (...chunks: string[]) =>
    new Response(chunks.join("")).body as ReadableStream<Uint8Array<ArrayBuffer>>;

  test("collects text and metadata", async () => {
    let text = "";
    let model: string | undefined;
    await readAiStream(
      body(
        'data: {"type":"start","messageMetadata":{"model":"m"}}\n\n',
        'data: {"type":"text-delta","delta":"Hé"}\n\ndata: {"type":"text-delta","delta":"llo"}\n\n',
        "data: [DONE]\n\n",
      ),
      { onText: (d) => (text += d), onMetadata: (m) => (model = m.model) },
    );
    expect([text, model]).toEqual(["Héllo", "m"]);
  });

  test("reports provider errors and empty answers", async () => {
    const ignore = { onText: () => undefined };
    await expect(
      readAiStream(body('data: {"type":"error","errorText":"busy"}\n\n'), ignore),
    ).rejects.toThrow("busy");
    await expect(readAiStream(body("data: [DONE]\n\n"), ignore)).rejects.toThrow("empty");
  });
});

describe("grounding", () => {
  test("picks topics from the question, then favorites", () => {
    expect(chooseTopics("Who won the last Grand Prix?", [])).toEqual(["f1"]);
    expect(chooseTopics("How are they doing?", [{ sport: "nba", name: "Lakers" }])).toEqual([
      "nba",
    ]);
  });
  test("sample data is never passed to the model as fact", () => {
    expect(describeHub(demoHub("nba"))).toEqual({ text: "", sources: [] });
  });
  test("the prompt says so when nothing was found", () => {
    expect(buildSystemPrompt([], "")).toContain("Do not state any current figures");
  });
});
