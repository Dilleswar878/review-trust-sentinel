import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Activity, Cpu, Percent, ScanSearch, ShieldAlert, ShieldCheck } from "lucide-react";
import { DistributionPie, ModelComparisonChart, TrendChart } from "@/components/app/charts";
import { EmptyState, ErrorBlock, LabelBadge, LoadingBlock, PageHeader, Panel, PanelTitle, StatCard } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { dateShort, modelShort, pct } from "@/lib/format";
import { allReviewsQuery, modelsQuery, recentReviewsQuery } from "@/lib/queries";
import { buildTrend, summarize } from "@/lib/stats";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Dashboard — SpamGuard AI" },
      { name: "description", content: "Overview of analysed reviews, spam detection rate and model comparison in SpamGuard AI." },
      { property: "og:title", content: "Dashboard — SpamGuard AI" },
      { property: "og:description", content: "Live overview of spam and genuine reviews detected by SpamGuard AI." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const reviews = useQuery(allReviewsQuery);
  const recent = useQuery(recentReviewsQuery);
  const models = useQuery(modelsQuery);

  const rows = reviews.data ?? [];
  const s = summarize(rows);
  const trend = buildTrend(rows, "daily").buckets;
  const trained = (models.data ?? []).filter((m) => m.status === "trained");

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Detect fake reviews. Build digital trust. Every figure below comes from predictions stored in your database."
        actions={
          <Button asChild variant="brand">
            <Link to="/analyze">
              <ScanSearch /> Analyse a review
            </Link>
          </Button>
        }
      />

      {reviews.error && <ErrorBlock message={`Could not load reviews: ${reviews.error.message}`} />}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total analysed" value={reviews.isLoading ? "…" : s.total} icon={Activity} hint="All stored predictions" />
        <StatCard label="Spam detected" value={reviews.isLoading ? "…" : s.spam} icon={ShieldAlert} tone="spam" hint="Classified as spam" />
        <StatCard label="Genuine detected" value={reviews.isLoading ? "…" : s.genuine} icon={ShieldCheck} tone="genuine" hint="Classified as genuine" />
        <StatCard label="Spam rate" value={reviews.isLoading ? "…" : pct(s.rate)} icon={Percent} tone="violet" hint="Spam ÷ total analysed" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel>
          <PanelTitle title="Spam vs Genuine" hint="Share of all predictions" />
          {reviews.isLoading ? (
            <LoadingBlock />
          ) : s.total === 0 ? (
            <EmptyState title="No predictions yet" description="Analyse your first review to see the distribution." />
          ) : (
            <DistributionPie spam={s.spam} genuine={s.genuine} />
          )}
        </Panel>
        <Panel className="lg:col-span-2">
          <PanelTitle title="Analysis trend" hint="Reviews analysed per day, last 14 days" />
          {reviews.isLoading ? (
            <LoadingBlock />
          ) : s.total === 0 ? (
            <EmptyState title="No activity yet" description="Trends appear once reviews are analysed." />
          ) : (
            <TrendChart data={trend} />
          )}
        </Panel>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-2">
          <PanelTitle title="Model comparison" hint="Hold-out test metrics from the last training run" />
          {models.isLoading ? (
            <LoadingBlock />
          ) : trained.length === 0 ? (
            <EmptyState
              icon={Cpu}
              title="Models not evaluated yet"
              description="Run Train & Compare to measure accuracy, precision, recall and F1."
              action={
                <Button asChild size="sm" variant="soft">
                  <Link to="/models">Go to Model Performance</Link>
                </Button>
              }
            />
          ) : (
            <ModelComparisonChart models={models.data ?? []} height={260} />
          )}
        </Panel>
        <Panel className="lg:col-span-3">
          <PanelTitle
            title="Recent predictions"
            right={
              <Button asChild size="sm" variant="ghost">
                <Link to="/history">View all</Link>
              </Button>
            }
          />
          {recent.isLoading ? (
            <LoadingBlock />
          ) : !recent.data?.length ? (
            <EmptyState title="Nothing here yet" description="Your latest predictions will appear here." />
          ) : (
            <ul className="divide-y divide-border">
              {recent.data.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-3">
                  <span className="w-10 shrink-0 font-mono text-xs text-muted-foreground">#{r.id}</span>
                  <p className="min-w-0 flex-1 truncate text-sm">{r.review_text}</p>
                  <span className="hidden text-xs text-muted-foreground md:inline">{modelShort(r.model_name)}</span>
                  <LabelBadge label={r.predicted_label} />
                  <span className="hidden w-24 text-right text-xs text-muted-foreground sm:inline">{dateShort(r.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
