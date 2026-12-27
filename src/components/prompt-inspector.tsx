import { Code2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useFavorites } from "@/hooks/use-favorites";
import { buildSystemPrompt } from "@/lib/ai/prompt";

/** Shows the instructions Sports GPT receives, so its behaviour is not a black box. */
export function PromptInspector() {
  const { list } = useFavorites();
  return (
    <Dialog>
      <DialogTrigger className="inline-flex items-center gap-1.5 rounded-sm border border-border bg-card px-2.5 py-1 text-xs text-accent hover:border-accent">
        <Code2 className="size-3" aria-hidden /> View AI prompt
      </DialogTrigger>
      <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col">
        <DialogTitle>Instructions sent to Sports GPT</DialogTitle>
        <DialogDescription>
          The server adds this to every question. The verified data part is filled in with
          standings, results and fixtures that match what you ask.
        </DialogDescription>
        <pre
          tabIndex={0}
          className="overflow-auto whitespace-pre-wrap rounded-sm border border-border bg-background p-3 font-mono text-xs leading-relaxed"
        >
          {buildSystemPrompt(list.slice(0, 20), "(added by the server for each question)")}
        </pre>
      </DialogContent>
    </Dialog>
  );
}
