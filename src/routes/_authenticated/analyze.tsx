import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Clock, Copy, Eraser, History, Info, Loader2, RotateCcw, ScanSearch, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ErrorBlock, LabelBadge, PageHeader, Panel, PanelTitle } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EXAMPLE_GENUINE, EXAMPLE_SPAM } from "@/lib/ml/dataset";
import { MODEL_KEYS, MODEL_META, type ModelKey } from "@/lib/ml/models-meta";
import { MAX_REVIEW_LENGTH, validateReview } from "@/lib/ml/preprocess";
import { dateTime, modelShort, pct } from "@/lib/format";
import { useActiveModel } from "@/lib/preferences";
import { analyzeReview } from "@/lib/spamguard.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/analyze")({
  head: () => ({
    meta: [
      { title: "Review Analysis — SpamGuard AI" },
      { name: "description", content: "Paste a product review and classify it as spam or genuine with SpamGuard AI's server-side models." },
      { property: "og:title", content: "Review Analysis — SpamGuard AI" },
      { property: "og:description", content: "Check whether a review looks like spam or a genuine customer experience." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalyzePage,
});

type Result = Awaited<ReturnType<typeof analyzeReview>>;

function AnalyzePage() {
  const [text, setText] = useState("");
  const [activeModel] = useActiveModel();
  const [model, setModel] = useState<ModelKey>(activeModel);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [copied, setCopied] = useState(false);
  const qc = useQueryClient();
  const analyze = useServerFn(analyzeReview);

  useEffect(() => setModel(activeModel), [activeModel]);

  const mutation = useMutation({
    mutationFn: (vars: { text: string; model: ModelKey }) => analyze({ data: vars }),
    onSuccess: (r) => {
      setResult(r);
      qc.invalidateQueries({ queryKey: ["reviews"] });
      toast.success(`Saved as review #${r.id}`, { description: `Classified as ${r.label} by ${r.modelName}.` });
    },
    onError: (e) => {
      setError(e instanceof Error ? e.message : "Prediction failed.");
      toast.error("Analysis failed", { description: e instanceof Error ? e.message : undefined });
    },
  });

  const submit = () => {
    setError(null);
    const v = validateReview(text);
    if (!v.ok) {
      setError(v.error);
      return;
    }
    mutation.mutate({ text: v.text, model });
  };

  const reset = () => {
    setText("");
    setResult(null);
    setError(null);
  };

  const copy = async () => {
    if (!result) return;
    const out = [
      `SpamGuard AI result — Review #${result.id}`,
      `Classification: ${result.label.toUpperCase()}`,
      `Model: ${result.modelName}`,
      `Score (${result.scoreKind}): ${pct(result.confidence)}`,
      `Analysed: ${dateTime(result.createdAt)}`,
      `Review: "${result.text}"`,
      `Explanation: ${result.explanation}`,
      "Note: automated prediction, not a guaranteed verdict.",
    ].join("\n");
    await navigator.clipboard.writeText(out);
    setCopied(true);
    toast.success("Result copied to clipboard");
    setTimeout(() => setCopied(false), 1500);
  };

  const over = text.length > MAX_REVIEW_LENGTH;

  return (
    <>
      <PageHeader title="Review Analysis" description="Paste a review. It is cleaned, converted to TF-IDF features and classified on the server, then saved to your history." />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3">
          <PanelTitle
            title="Review text"
            right={
              <div className="flex gap-2">
                <Button size="sm" variant="soft" onClick={() => { setText(EXAMPLE_GENUINE); setError(null); }}>
                  <ShieldCheck className="text-genuine" /> Genuine example
                </Button>
                <Button size="sm" variant="soft" onClick={() => { setText(EXAMPLE_SPAM); setError(null); }}>
                  <ShieldAlert className="text-spam" /> Spam example
                </Button>
              </div>
            }
          />
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === "Enter") submit();
            }}
            placeholder="e.g. The headphones sound great but the left ear cushion started peeling after a month…"
            className="min-h-56 resize-y rounded-xl bg-surface p-4 text-[15px] leading-relaxed"
            aria-label="Review text"
          />
          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>Minimum 10 characters · Ctrl/⌘ + Enter to analyse</span>
            <span className={cn("tabular-nums", over && "font-semibold text-destructive")}>
              {text.length.toLocaleString()} / {MAX_REVIEW_LENGTH.toLocaleString()}
            </span>
          </div>

          {error && <div className="mt-4"><ErrorBlock message={error} /></div>}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Select value={model} onValueChange={(v) => setModel(v as ModelKey)}>
              <SelectTrigger className="sm:w-64" aria-label="Model">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODEL_KEYS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {MODEL_META[k].name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex gap-2 sm:ml-auto">
              <Button variant="outline" onClick={reset} disabled={mutation.isPending || (!text && !result)}>
                <Eraser /> Clear
              </Button>
              <Button variant="brand" onClick={submit} disabled={mutation.isPending || !text.trim()}>
                {mutation.isPending ? <Loader2 className="animate-spin" /> : <ScanSearch />}
                {mutation.isPending ? "Analysing…" : "Analyse Review"}
              </Button>
            </div>
          </div>
        </Panel>

        <Panel className="lg:col-span-2">
          {!result ? (
            <div className="flex h-full flex-col justify-center gap-4 py-6">
              <span className="grid size-12 place-items-center rounded-xl bg-brand shadow-brand">
                <Sparkles className="size-5 text-primary-foreground" />
              </span>
              <h2 className="font-display text-lg font-semibold">How it works</h2>
              <ol className="space-y-2 text-sm text-muted-foreground">
                <li>1. Your text is validated and normalised (lowercase, URLs, HTML, numbers).</li>
                <li>2. Words and word pairs become TF-IDF features plus style signals.</li>
                <li>3. The selected model scores it on the server.</li>
                <li>4. The prediction is stored and shown here with an explanation.</li>
              </ol>
              <p className="flex gap-2 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                <Info className="mt-0.5 size-3.5 shrink-0" /> Predictions are statistical estimates from a small demo dataset, not guaranteed truth.
              </p>
            </div>
          ) : (
            <ResultView result={result} onCopy={copy} copied={copied} onAgain={reset} />
          )}
        </Panel>
      </div>
    </>
  );
}

function ResultView({ result, onCopy, copied, onAgain }: { result: Result; onCopy: () => void; copied: boolean; onAgain: () => void }) {
  const spam = result.label === "spam";
  return (
    <div className="animate-rise">
      <div className={cn("rounded-xl border p-5", spam ? "border-spam/40 bg-spam/10" : "border-genuine/40 bg-genuine/10")}>
        <div className="flex items-center gap-3">
          {spam ? <ShieldAlert className="size-8 text-spam" /> : <ShieldCheck className="size-8 text-genuine" />}
          <div>
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Prediction</p>
            <p className={cn("font-display text-2xl font-bold", spam ? "text-spam" : "text-genuine")}>{spam ? "Likely Spam" : "Likely Genuine"}</p>
          </div>
          <span className="ml-auto text-right">
            <span className="block font-display text-2xl font-bold tabular-nums">{pct(result.confidence)}</span>
            <span className="block text-[11px] text-muted-foreground">{result.scoreKind}</span>
          </span>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-lg bg-muted p-3">
          <dt className="text-[11px] text-muted-foreground">Model</dt>
          <dd className="font-medium">{result.modelName}</dd>
        </div>
        <div className="rounded-lg bg-muted p-3">
          <dt className="text-[11px] text-muted-foreground">Review ID</dt>
          <dd className="font-mono font-medium">#{result.id}</dd>
        </div>
        <div className="rounded-lg bg-muted p-3">
          <dt className="text-[11px] text-muted-foreground">Timestamp</dt>
          <dd className="font-medium">{dateTime(result.createdAt)}</dd>
        </div>
        <div className="rounded-lg bg-muted p-3">
          <dt className="flex items-center gap-1 text-[11px] text-muted-foreground"><Clock className="size-3" /> Processing</dt>
          <dd className="font-medium tabular-nums">{result.inferenceMs.toFixed(1)} ms model · {result.totalMs.toFixed(0)} ms total</dd>
        </div>
      </dl>

      <div className="mt-4">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Explanation</p>
        <p className="mt-1 text-sm leading-relaxed">{result.explanation}</p>
      </div>

      <div className="mt-4">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">Submitted review</p>
        <blockquote className="mt-1 max-h-28 overflow-auto rounded-lg border-l-2 border-primary bg-surface p-3 text-sm italic text-muted-foreground">
          “{result.text}”
        </blockquote>
      </div>

      <div className="mt-4">
        <p className="text-[11px] uppercase tracking-wider text-muted-foreground">All four models</p>
        <ul className="mt-2 grid grid-cols-2 gap-2">
          {result.consensus.map((c) => (
            <li key={c.model} className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-xs">
              <span>{modelShort(c.model)}</span>
              <LabelBadge label={c.label} />
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-4 text-[11px] text-muted-foreground">
        Automated estimate trained on {result.trainingSamples} labelled samples — not a guaranteed verdict.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={onCopy}>
          {copied ? <Check /> : <Copy />} Copy Result
        </Button>
        <Button size="sm" variant="outline" onClick={onAgain}>
          <RotateCcw /> Analyse Another
        </Button>
        <Button size="sm" variant="soft" asChild>
          <Link to="/history">
            <History /> View History
          </Link>
        </Button>
      </div>
    </div>
  );
}
