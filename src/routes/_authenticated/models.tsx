import { at } from "@/lib/ml/array-access";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Database, Download, FlaskConical, Info, Loader2, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ModelComparisonChart } from "@/components/app/charts";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Panel, PanelTitle } from "@/components/app/ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DEMO_DATASET } from "@/lib/ml/dataset";
import { MODEL_KEYS, MODEL_META, type ModelKey } from "@/lib/ml/models-meta";
import { dateTime, downloadFile, parseCsv, pct, toCsv } from "@/lib/format";
import { useActiveModel } from "@/lib/preferences";
import { modelsQuery, uploadedSamplesQuery } from "@/lib/queries";
import { clearTrainingSamples, trainAndCompare, uploadTrainingSamples } from "@/lib/spamguard.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/models")({
  head: () => ({
    meta: [
      { title: "Model Performance — SpamGuard AI" },
      { name: "description", content: "Compare Naive Bayes, Logistic Regression, Linear SVM and Random Forest on accuracy, precision, recall and F1." },
      { property: "og:title", content: "Model Performance — SpamGuard AI" },
      { property: "og:description", content: "Train and compare four spam review classifiers on a labelled dataset." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ModelsPage,
});

type TrainResult = Awaited<ReturnType<typeof trainAndCompare>>;
const demoSpam = DEMO_DATASET.filter((d) => d.label === "spam").length;
const demoGenuine = DEMO_DATASET.length - demoSpam;

function ModelsPage() {
  const qc = useQueryClient();
  const models = useQuery(modelsQuery);
  const uploaded = useQuery(uploadedSamplesQuery);
  const [active, setActive] = useActiveModel();
  const [lastRun, setLastRun] = useState<TrainResult | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const train = useServerFn(trainAndCompare);
  const upload = useServerFn(uploadTrainingSamples);
  const clear = useServerFn(clearTrainingSamples);

  const trainMut = useMutation({
    mutationFn: () => train(),
    onSuccess: (r) => {
      setLastRun(r);
      qc.invalidateQueries({ queryKey: ["models"] });
      toast.success("Training complete", { description: `Evaluated on ${r.testSize} held-out reviews in ${(r.durationMs / 1000).toFixed(1)} s.` });
    },
    onError: (e) => toast.error("Training failed", { description: e instanceof Error ? e.message : undefined }),
  });

  const uploadMut = useMutation({
    mutationFn: (rows: { review_text: string; label: "spam" | "genuine" }[]) => upload({ data: { rows } }),
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: ["training-samples"] });
      toast.success(`${r.inserted} samples uploaded`, { description: "Run Train & Compare to re-evaluate the models." });
    },
    onError: (e) => toast.error("Upload failed", { description: e instanceof Error ? e.message : undefined }),
  });

  const clearMut = useMutation({
    mutationFn: () => clear(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["training-samples"] });
      toast.success("Uploaded samples removed");
    },
    onError: (e) => toast.error("Could not clear samples", { description: e instanceof Error ? e.message : undefined }),
  });

  const onFile = async (file: File): Promise<void> => {
    const rows = parseCsv(await file.text());
    if (rows.length < 2) return void toast.error("CSV is empty", { description: "Expected a header row plus data rows." });
    const header = at(rows, 0).map((h) => h.trim().toLowerCase());
    const ti = header.indexOf("review_text");
    const li = header.indexOf("label");
    if (ti < 0 || li < 0) return void toast.error("Missing columns", { description: "The CSV needs review_text and label columns." });
    const valid: { review_text: string; label: "spam" | "genuine" }[] = [];
    let skipped = 0;
    for (const r of rows.slice(1)) {
      const t = (r[ti] ?? "").trim();
      const l = (r[li] ?? "").trim().toLowerCase();
      if (t.length >= 10 && t.length <= 5000 && (l === "spam" || l === "genuine")) valid.push({ review_text: t, label: l });
      else skipped++;
    }
    if (!valid.length) return void toast.error("No valid rows", { description: "Labels must be spam or genuine and text at least 10 characters." });
    if (valid.length > 2000) return void toast.error("Too many rows", { description: "Upload up to 2000 rows at a time." });
    if (skipped) toast.warning(`${skipped} invalid rows skipped`);
    uploadMut.mutate(valid);
  };

  const byKey = new Map((models.data ?? []).map((m) => [m.model_key, m]));
  const anyTrained = (models.data ?? []).some((m) => m.status === "trained");
  const upCount = (uploaded.data?.spam ?? 0) + (uploaded.data?.genuine ?? 0);

  return (
    <>
      <PageHeader
        title="Model Performance"
        description="Four classifiers trained on the same TF-IDF features and evaluated on a stratified 75/25 hold-out split."
        actions={
          <Button variant="brand" onClick={() => trainMut.mutate()} disabled={trainMut.isPending}>
            {trainMut.isPending ? <Loader2 className="animate-spin" /> : <FlaskConical />}
            {trainMut.isPending ? "Training…" : "Train & Compare"}
          </Button>
        }
      />

      <div className="mb-4 flex gap-3 rounded-xl border border-primary/30 bg-primary/10 p-4 text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="text-muted-foreground">
          <span className="font-semibold text-foreground">Implementation note: </span>
          these are lightweight TypeScript implementations of the four algorithms running in the app's server functions — not scikit-learn.
          Metrics are computed on a small demonstration dataset and should not be read as real-world performance.
        </p>
      </div>

      {models.error && <ErrorBlock message={models.error.message} />}

      {models.isLoading ? (
        <LoadingBlock />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {MODEL_KEYS.map((k) => {
            const m = byKey.get(k);
            const trained = m?.status === "trained";
            const isActive = active === k;
            return (
              <div key={k} className={cn("panel animate-rise flex flex-col p-5", isActive && "ring-2 ring-primary")}>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-base font-semibold">{MODEL_META[k].name}</h3>
                  {trained ? <Badge variant="genuine">Evaluated</Badge> : <Badge variant="warning">Not evaluated</Badge>}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{MODEL_META[k].description}</p>
                <p className="mt-2 text-[11px] text-muted-foreground">Status: implemented (TypeScript, server-side)</p>
                <dl className="mt-4 grid grid-cols-2 gap-2">
                  {(
                    [
                      ["Accuracy", m?.accuracy],
                      ["Precision", m?.precision],
                      ["Recall", m?.recall],
                      ["F1-score", m?.f1_score],
                    ] as const
                  ).map(([label, v]) => (
                    <div key={label} className="rounded-lg bg-muted p-2.5">
                      <dt className="text-[11px] text-muted-foreground">{label}</dt>
                      <dd className="font-display text-lg font-bold tabular-nums">{trained ? pct(v) : "—"}</dd>
                    </div>
                  ))}
                </dl>
                {trained && m?.trained_at && (
                  <p className="mt-3 text-[11px] text-muted-foreground">
                    Train {m.train_size} · Test {m.test_size} · {dateTime(m.trained_at)}
                  </p>
                )}
                <div className="mt-auto pt-4">
                  <Button
                    size="sm"
                    className="w-full"
                    variant={isActive ? "soft" : "outline"}
                    disabled={isActive}
                    onClick={() => {
                      setActive(k as ModelKey);
                      toast.success(`${MODEL_META[k].name} is now the active model`);
                    }}
                  >
                    {isActive ? (
                      <>
                        <CheckCircle2 className="text-primary" /> Active model
                      </>
                    ) : (
                      "Set as active"
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <PanelTitle title="Model comparison" hint="Spam is the positive class for precision, recall and F1" />
          {!anyTrained ? (
            <EmptyState icon={FlaskConical} title="No evaluation results yet" description="Click Train & Compare to train all four models and measure them on held-out data." />
          ) : (
            <ModelComparisonChart models={models.data ?? []} />
          )}
        </Panel>
        <Panel>
          <PanelTitle title="Confusion matrices" hint="From the training run in this session" />
          {!lastRun ? (
            <EmptyState title="Run training to view" description="True/false positives and negatives per model appear after Train & Compare." />
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {MODEL_KEYS.map((k) => {
                const c = lastRun.results[k].confusion;
                return (
                  <div key={k}>
                    <p className="mb-1 text-[11px] font-medium text-muted-foreground">{MODEL_META[k].short}</p>
                    <div className="grid grid-cols-2 gap-1 text-center text-xs tabular-nums">
                      <span className="rounded bg-genuine/15 p-1.5" title="True negatives">TN {c.tn}</span>
                      <span className="rounded bg-spam/10 p-1.5" title="False positives">FP {c.fp}</span>
                      <span className="rounded bg-spam/10 p-1.5" title="False negatives">FN {c.fn}</span>
                      <span className="rounded bg-genuine/15 p-1.5" title="True positives">TP {c.tp}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Panel>
      </div>

      <Panel className="mt-4">
        <PanelTitle title="Training dataset" hint="Demo data is built in; uploaded rows are stored in your database and added on the next training run" />
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl bg-muted p-4">
            <p className="flex items-center gap-2 text-xs text-muted-foreground"><Database className="size-3.5" /> Demo dataset (labelled)</p>
            <p className="mt-1 font-display text-2xl font-bold">{DEMO_DATASET.length}</p>
            <p className="text-xs text-muted-foreground">{demoSpam} spam · {demoGenuine} genuine</p>
          </div>
          <div className="rounded-xl bg-muted p-4">
            <p className="flex items-center gap-2 text-xs text-muted-foreground"><Upload className="size-3.5" /> Uploaded samples</p>
            <p className="mt-1 font-display text-2xl font-bold">{uploaded.isLoading ? "…" : upCount}</p>
            <p className="text-xs text-muted-foreground">{uploaded.data?.spam ?? 0} spam · {uploaded.data?.genuine ?? 0} genuine</p>
          </div>
          <div className="flex flex-col gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFile(f);
                e.target.value = "";
              }}
            />
            <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={uploadMut.isPending}>
              {uploadMut.isPending ? <Loader2 className="animate-spin" /> : <Upload />} Upload CSV
            </Button>
            <Button variant="ghost" onClick={() => downloadFile("spamguard-demo-dataset.csv", toCsv(DEMO_DATASET))}>
              <Download /> Download demo dataset
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" className="text-destructive" disabled={!upCount || clearMut.isPending}>
                  <Trash2 /> Remove my uploaded samples
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remove your uploaded samples?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Rows you uploaded will be deleted. Samples from other users and the built-in demo dataset are kept.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => clearMut.mutate()}>Remove</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          CSV format: a header row with <code className="font-mono">review_text</code> and <code className="font-mono">label</code> (spam or genuine), up to 2000 rows per upload.
        </p>
      </Panel>
    </>
  );
}
