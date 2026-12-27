import { useCallback, useEffect, useRef, useState } from "react";
import { useFavorites } from "@/hooks/use-favorites";
import { getAuthHeaders } from "@/integrations/supabase/auth-attacher";
import type { ChatRequest } from "@/lib/ai/chat-request";
import { describeStreamError, readAiStream, type AiMetadata } from "@/lib/ai/stream";

/** One-off AI text (match breakdowns, debate cases, profile previews). */
export function useAiText() {
  const { list: favorites } = useFavorites();
  const [text, setText] = useState("");
  const [metadata, setMetadata] = useState<AiMetadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => () => controller.current?.abort(), []);

  const generate = useCallback(
    async (prompt: string, subject?: ChatRequest["subject"]) => {
      controller.current?.abort();
      const current = new AbortController();
      controller.current = current;
      setText("");
      setError(null);
      setMetadata(null);
      setStreaming(true);
      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(await getAuthHeaders()) },
          body: JSON.stringify({
            favorites: favorites.slice(0, 20),
            messages: [{ role: "user", parts: [{ type: "text", text: prompt }] }],
            ...(subject ? { subject } : {}),
          }),
          signal: current.signal,
        });
        if (!response.ok) throw new Error(await response.text());
        if (!response.body) throw new Error("The AI returned an empty answer.");
        await readAiStream(response.body, {
          onText: (delta) => setText((previous) => previous + delta),
          onMetadata: setMetadata,
        });
      } catch (caught) {
        if (current.signal.aborted) return;
        setError(describeStreamError(caught));
      } finally {
        if (controller.current === current) setStreaming(false);
      }
    },
    [favorites],
  );

  return { text, metadata, error, streaming, generate };
}
