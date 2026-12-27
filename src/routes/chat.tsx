import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Check, Copy, RotateCcw, Send, Square } from "lucide-react";
import { AiSources, AiUnavailableNotice, useAiAvailable } from "@/components/ai-output";
import { PromptInspector } from "@/components/prompt-inspector";
import { useFavorites } from "@/hooks/use-favorites";
import { getAuthHeaders } from "@/integrations/supabase/auth-attacher";
import { bumpActivity } from "@/lib/activity";
import { MAX_MESSAGE_CHARS } from "@/lib/ai/chat-request";
import { describeStreamError, type AiMetadata } from "@/lib/ai/stream";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "Sports GPT — Ultimate Fan AI" },
      {
        name: "description",
        content: "An AI sports assistant that answers from current Formula 1 and football data.",
      },
    ],
  }),
  component: ChatPage,
});

type ChatMessage = UIMessage<AiMetadata>;

const SUGGESTIONS = [
  "Who won the F1 drivers' championship, and by how much?",
  "Who is leading the Bundesliga right now?",
  "How reliable is the F1 podium model?",
  "Explain how an undercut works in Formula 1.",
];

const textOf = (message: ChatMessage) =>
  message.parts.map((part) => (part.type === "text" ? part.text : "")).join("");

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(text).then(
          () => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          },
          () => undefined,
        )
      }
      className="p-1 text-muted-foreground hover:text-accent"
      aria-label={copied ? "Copied" : "Copy answer"}
    >
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </button>
  );
}

function ChatPage() {
  const { list: favorites } = useFavorites();
  const available = useAiAvailable();
  const latestFavorites = useRef(favorites);
  latestFavorites.current = favorites;
  const transport = useMemo(
    () =>
      new DefaultChatTransport<ChatMessage>({
        api: "/api/chat",
        headers: getAuthHeaders,
        body: () => ({ favorites: latestFavorites.current.slice(0, 20) }),
      }),
    [],
  );
  const { messages, sendMessage, regenerate, stop, status, error, clearError } =
    useChat<ChatMessage>({ transport });
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const busy = status === "submitted" || status === "streaming";
  const last = messages.at(-1);
  // A model can finish without writing anything; that must not look like success.
  const emptyAnswer = status === "ready" && last?.role === "assistant" && !textOf(last).trim();

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, status, error]);

  const ask = (text: string) => {
    const question = text.trim();
    if (!question || busy || !available) return;
    clearError();
    setInput("");
    bumpActivity("chats");
    void sendMessage({ text: question });
  };

  return (
    <main className="mx-auto flex h-[calc(100dvh-3.5rem)] max-w-4xl flex-col px-4 sm:px-6">
      <header className="space-y-3 border-b border-border py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight">Sports GPT</h1>
          <PromptInspector />
        </div>
        <p className="text-xs text-muted-foreground">
          Answers use current Formula 1 and football data from this app.{" "}
          {favorites.length > 0 ? (
            `Your ${favorites.length} favorites are included as context.`
          ) : (
            <Link to="/onboarding" className="text-accent underline underline-offset-2">
              Add favorites for more relevant answers.
            </Link>
          )}
        </p>
        <AiUnavailableNotice />
      </header>

      <div ref={scrollRef} className="flex-1 space-y-6 overflow-y-auto py-6">
        {messages.length === 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {SUGGESTIONS.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={!available}
                onClick={() => ask(suggestion)}
                className="rounded-sm border border-border bg-card p-3 text-left text-sm transition-colors hover:border-accent/40 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}

        <div role="log" aria-label="Conversation" className="space-y-6">
          {messages.map((message) => {
            const text = textOf(message);
            if (message.role === "user") {
              return (
                <p
                  key={message.id}
                  className="ml-auto w-fit max-w-[80%] whitespace-pre-wrap rounded-sm bg-accent px-4 py-2 text-sm font-medium text-accent-foreground"
                >
                  {text}
                </p>
              );
            }
            if (!text) return null;
            return (
              <div key={message.id} className="max-w-[85%] space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-accent">
                  Sports GPT <CopyButton text={text} />
                </div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">{text}</p>
                <AiSources metadata={message.metadata} />
              </div>
            );
          })}
        </div>

        {busy && !(last?.role === "assistant" && textOf(last)) && (
          <p role="status" className="animate-pulse text-sm text-muted-foreground">
            Checking the data and writing an answer…
          </p>
        )}

        {(error || emptyAnswer) && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-3 rounded-sm border border-destructive/40 bg-destructive/10 p-4 text-sm"
          >
            <p className="flex-1">
              {emptyAnswer ? "The AI returned an empty answer." : describeStreamError(error)}
            </p>
            <button
              type="button"
              onClick={() => {
                clearError();
                void regenerate();
              }}
              className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-card px-3 py-1.5 text-xs font-semibold hover:border-accent"
            >
              <RotateCcw className="size-3" aria-hidden /> Try again
            </button>
          </div>
        )}
      </div>

      <form
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          ask(input);
        }}
        className="mb-6 flex items-end gap-2 rounded-sm border border-border bg-elev-1 p-2 focus-within:border-accent"
      >
        <label htmlFor="question" className="sr-only">
          Your question
        </label>
        <textarea
          id="question"
          value={input}
          maxLength={MAX_MESSAGE_CHARS}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              ask(input);
            }
          }}
          placeholder="Ask about standings, results or fixtures…"
          rows={1}
          className="max-h-32 flex-1 resize-none bg-transparent px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none"
        />
        {busy ? (
          <button
            type="button"
            onClick={() => void stop()}
            className="grid size-9 place-items-center rounded-sm border border-border"
            aria-label="Stop"
          >
            <Square className="size-3.5" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim() || !available}
            className="grid size-9 place-items-center rounded-sm bg-accent text-accent-foreground disabled:opacity-40"
            aria-label="Send"
          >
            <Send className="size-4" />
          </button>
        )}
      </form>
    </main>
  );
}
