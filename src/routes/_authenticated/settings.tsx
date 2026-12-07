import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, Cpu, Database, Info, Loader2, Moon, Palette, RefreshCw, Sun, XCircle } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, Panel, PanelTitle } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dateTime } from "@/lib/format";
import { MODEL_KEYS, MODEL_META, type ModelKey } from "@/lib/ml/models-meta";
import { useActiveModel, useTheme, type Theme } from "@/lib/preferences";
import { servicesQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [
      { title: "Settings — SpamGuard AI" },
      { name: "description", content: "SpamGuard AI application info, database and prediction service status, active model and theme." },
      { property: "og:title", content: "Settings — SpamGuard AI" },
      { property: "og:description", content: "Check connection status and choose the active spam detection model." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function StatusRow({ icon: Icon, title, ok, loading, message, detail }: { icon: typeof Database; title: string; ok?: boolean | undefined; loading: boolean; message?: string | undefined; detail?: string | undefined }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary">
        <Icon className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{loading ? "Checking…" : message}</p>
        {detail && !loading && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
      </div>
      {loading ? (
        <Loader2 className="size-5 animate-spin text-muted-foreground" />
      ) : ok ? (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-genuine"><CheckCircle2 className="size-4" /> Online</span>
      ) : (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-destructive"><XCircle className="size-4" /> Offline</span>
      )}
    </div>
  );
}

function SettingsPage() {
  const services = useQuery(servicesQuery);
  const [model, setModel] = useActiveModel();
  const [theme, setTheme] = useTheme();
  const d = services.data;
  const loading = services.isFetching;

  const test = async () => {
    const r = await services.refetch();
    if (r.error) toast.error("Connection test failed", { description: r.error.message });
    else if (r.data?.database.ok && r.data.prediction.ok) toast.success("All services are online");
    else toast.error("Some services are offline", { description: [r.data?.database.message, r.data?.prediction.message].filter(Boolean).join(" · ") });
  };

  return (
    <>
      <PageHeader
        title="Settings"
        description="Connection status, active model and appearance."
        actions={
          <Button variant="brand" onClick={test} disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <RefreshCw />} Test Connection
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel>
          <PanelTitle title="Service status" hint={d ? `Last checked ${dateTime(d.checkedAt)}` : undefined} />
          {services.error && !loading ? (
            <p className="text-sm text-destructive">Could not reach the app server: {services.error.message}</p>
          ) : (
            <div className="space-y-3">
              <StatusRow
                icon={Database}
                title="Database"
                loading={loading && !d}
                ok={d?.database.ok}
                message={d?.database.ok ? `Connected · ${d.database.latencyMs.toFixed(0)} ms` : d?.database.message}
                detail={d?.database.ok ? `${d.database.reviews} predictions stored` : undefined}
              />
              <StatusRow
                icon={Cpu}
                title="Prediction service"
                loading={loading && !d}
                ok={d?.prediction.ok}
                message={d?.prediction.ok ? `${d.prediction.message} · ${d.prediction.latencyMs.toFixed(0)} ms` : d?.prediction.message}
                detail={d?.prediction.ok ? `In-app TypeScript classifiers · ${d.prediction.samples} training samples · no external ML service` : undefined}
              />
            </div>
          )}
        </Panel>

        <Panel>
          <PanelTitle title="Preferences" hint="Saved in this browser" />
          <div className="space-y-5">
            <div>
              <label className="mb-1.5 block text-sm font-medium">Active model</label>
              <Select value={model} onValueChange={(v) => { setModel(v as ModelKey); toast.success(`Active model: ${MODEL_META[v as ModelKey].name}`); }}>
                <SelectTrigger aria-label="Active model"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MODEL_KEYS.map((k) => <SelectItem key={k} value={k}>{MODEL_META[k].name}</SelectItem>)}
                </SelectContent>
              </Select>
              <p className="mt-1.5 text-xs text-muted-foreground">Used by default on the Review Analysis page.</p>
            </div>
            <div>
              <label className="mb-1.5 flex items-center gap-2 text-sm font-medium"><Palette className="size-4" /> Theme</label>
              <div className="grid grid-cols-2 gap-2">
                {(["dark", "light"] as Theme[]).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTheme(t)}
                    className={cn(
                      "flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium capitalize transition-colors",
                      theme === t ? "border-primary bg-primary/10 text-primary" : "border-border hover:bg-muted",
                    )}
                  >
                    {t === "dark" ? <Moon className="size-4" /> : <Sun className="size-4" />} {t}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <Panel className="mt-4">
        <PanelTitle title="Application information" />
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["Name", "SpamGuard AI – AI-Based Spam Review Detection System"],
            ["Tagline", "Detect Fake Reviews. Build Digital Trust."],
            ["Version", "1.0.0 (academic project)"],
            ["Frontend", "React, TypeScript, Tailwind CSS, Recharts"],
            ["Backend", "Lovable Cloud database + server functions"],
            ["Features", "TF-IDF (unigrams + bigrams, sublinear tf) + style signals"],
            ["Algorithms", "Multinomial NB, Logistic Regression, Linear SVM, Random Forest"],
            ["Evaluation", "Stratified 75/25 hold-out split, fixed seed"],
            ["Dataset", "Built-in labelled demo set + optional CSV uploads"],
          ].map(([k, v]) => (
            <div key={k} className="rounded-lg bg-muted p-3">
              <dt className="text-[11px] text-muted-foreground">{k}</dt>
              <dd className="mt-0.5 font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 flex gap-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0" />
          Each account sees and manages only its own reviews. Predictions are estimates, not guaranteed truth.
        </p>
      </Panel>
    </>
  );
}
