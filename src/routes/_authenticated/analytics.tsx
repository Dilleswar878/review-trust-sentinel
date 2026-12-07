import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Activity, Percent, ShieldAlert, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { DistributionPie, ModelComparisonChart, ModelUsageChart, TrendChart } from "@/components/app/charts";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Panel, PanelTitle, StatCard } from "@/components/app/ui";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { format } from "date-fns";
import { modelShort, pct } from "@/lib/format";
import { MODEL_KEYS } from "@/lib/ml/models-meta";
import { allReviewsQuery, modelsQuery } from "@/lib/queries";
import { buildTrend, byModel, summarize, type Period } from "@/lib/stats";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({
    meta: [
      { title: "Analytics — SpamGuard AI" },
      { name: "description", content: "Daily, weekly and monthly spam review trends, distribution and model comparison from stored predictions." },
      { property: "og:title", content: "Analytics — SpamGuard AI" },
      { property: "og:description", content: "Spam vs genuine review trends over time, by model." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AnalyticsPage,
});

const PERIOD_LABEL: Record<Period, string> = { daily: "last 14 days", weekly: "last 12 weeks", monthly: "last 12 months" };

function AnalyticsPage() {
  const [period, setPeriod] = useState<Period>("daily");
  const reviews = useQuery(allReviewsQuery);
  const models = useQuery(modelsQuery);
  const rows = reviews.data ?? [];
  const { buckets, since } = buildTrend(rows, period);
  const inPeriod = rows.filter((r) => new Date(r.created_at) >= since);
  const s = summarize(inPeriod);
  const all = summarize(rows);
  const usageMap = byModel(inPeriod);
  const usage = MODEL_KEYS.map((k) => ({ name: modelShort(k), ...(usageMap.get(k) ?? { spam: 0, genuine: 0 }) }));
  const anyTrained = (models.data ?? []).some((m) => m.status === "trained");

  return (
    <>
      <PageHeader
        title="Analytics"
        description={`Insights from stored predictions — ${PERIOD_LABEL[period]} (since ${format(since, "dd MMM yyyy")}).`}
        actions={
          <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
            <TabsList>
              <TabsTrigger value="daily">Daily</TabsTrigger>
              <TabsTrigger value="weekly">Weekly</TabsTrigger>
              <TabsTrigger value="monthly">Monthly</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />
      {reviews.error && <ErrorBlock message={reviews.error.message} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Analysed in period" value={reviews.isLoading ? "…" : s.total} icon={Activity} hint={`${all.total} all time`} />
        <StatCard label="Spam in period" value={reviews.isLoading ? "…" : s.spam} icon={ShieldAlert} tone="spam" hint={`${all.spam} all time`} />
        <StatCard label="Genuine in period" value={reviews.isLoading ? "…" : s.genuine} icon={ShieldCheck} tone="genuine" hint={`${all.genuine} all time`} />
        <StatCard label="Spam rate in period" value={reviews.isLoading ? "…" : pct(s.rate)} icon={Percent} tone="violet" hint={`${pct(all.rate)} all time`} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <PanelTitle title="Review trends" hint={`Spam and genuine predictions, ${PERIOD_LABEL[period]}`} />
          {reviews.isLoading ? <LoadingBlock /> : s.total === 0 ? <EmptyState title="No reviews in this period" description="Analyse reviews or choose a longer period." /> : <TrendChart data={buckets} stacked />}
        </Panel>
        <Panel>
          <PanelTitle title="Distribution" hint="Spam vs genuine in period" />
          {reviews.isLoading ? <LoadingBlock /> : s.total === 0 ? <EmptyState title="No data" /> : <DistributionPie spam={s.spam} genuine={s.genuine} />}
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Panel>
          <PanelTitle title="Predictions by model" hint="Which model produced each stored prediction" />
          {reviews.isLoading ? <LoadingBlock /> : s.total === 0 ? <EmptyState title="No data" /> : <ModelUsageChart data={usage} />}
        </Panel>
        <Panel>
          <PanelTitle title="Model comparison" hint="Hold-out evaluation metrics" />
          {models.isLoading ? <LoadingBlock /> : !anyTrained ? <EmptyState title="Models not evaluated yet" description="Run Train & Compare on the Model Performance page." /> : <ModelComparisonChart models={models.data ?? []} height={256} />}
        </Panel>
      </div>
    </>
  );
}
