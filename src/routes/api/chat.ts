import { createFileRoute } from "@tanstack/react-router";
import { getRequestIP } from "@tanstack/react-start/server";
import { streamText } from "ai";
import { getRequestUser } from "@/integrations/supabase/auth-middleware";
import { MAX_BODY_BYTES, parseChatRequest } from "@/lib/ai/chat-request";
import { buildAiContext } from "@/lib/ai/context.server";
import { createAiModel, describeAiError, getAiConfig } from "@/lib/ai/openrouter.server";
import { buildSystemPrompt } from "@/lib/ai/prompt";
import { GUEST_LIMIT, MEMBER_LIMIT, checkAiLimit } from "@/lib/ai/rate-limit.server";

const refuse = (status: number, message: string, headers: HeadersInit = {}) =>
  new Response(message, {
    status,
    headers: { "content-type": "text/plain; charset=utf-8", ...headers },
  });

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Browsers send this header; it stops other sites spending the allowance.
        if (request.headers.get("sec-fetch-site") === "cross-site") {
          return refuse(403, "Requests from other sites are not allowed.");
        }
        const config = getAiConfig();
        if (!config) return refuse(503, "AI is not configured on this server.");

        if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
          return refuse(413, "This conversation is too long. Please start a new one.");
        }
        const body = await request.text();
        if (body.length > MAX_BODY_BYTES) {
          return refuse(413, "This conversation is too long. Please start a new one.");
        }
        const parsed = parseChatRequest(body);
        if (!parsed.ok) return refuse(400, parsed.error);

        const user = await getRequestUser(request).catch(() => null);
        const ip = getRequestIP({ xForwardedFor: process.env["TRUST_PROXY"] === "true" });
        const limit = user
          ? checkAiLimit(`user:${user.userId}`, MEMBER_LIMIT)
          : checkAiLimit(`ip:${ip ?? "unknown"}`, GUEST_LIMIT);
        if (!limit.ok) {
          return refuse(429, limit.message, { "retry-after": String(limit.retryAfter) });
        }

        const context = await buildAiContext(parsed.data);
        const result = streamText({
          model: createAiModel(config),
          system: buildSystemPrompt(parsed.data.favorites, context.text),
          messages: parsed.data.messages,
          maxOutputTokens: 1_500,
          maxRetries: 1,
          abortSignal: request.signal,
          onError: () => {
            // Logged once by describeAiError below.
          },
        });
        return result.toUIMessageStreamResponse({
          sendReasoning: false,
          messageMetadata: ({ part }) =>
            part.type === "start" ? { model: config.model, sources: context.sources } : undefined,
          onError: describeAiError,
        });
      },
    },
  },
});
