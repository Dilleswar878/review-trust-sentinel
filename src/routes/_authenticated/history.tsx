import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, Download, Eye, Loader2, Search, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { EmptyState, ErrorBlock, LabelBadge, LoadingBlock, PageHeader, Panel } from "@/components/app/ui";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { dateTime, downloadFile, modelLabel, modelShort, pct, toCsv } from "@/lib/format";
import type { ReviewRow } from "@/lib/queries";
import { deleteReview } from "@/lib/spamguard.functions";

export const Route = createFileRoute("/_authenticated/history")({
  head: () => ({
    meta: [
      { title: "Review History — SpamGuard AI" },
      { name: "description", content: "Search, filter, sort, export and manage every review analysed by SpamGuard AI." },
      { property: "og:title", content: "Review History — SpamGuard AI" },
      { property: "og:description", content: "Every stored spam and genuine prediction, searchable and exportable to CSV." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

type Filter = "all" | "spam" | "genuine";
type Sort = "newest" | "oldest" | "score_desc" | "score_asc";
const PAGE_SIZE = 10;

const SORTS: Record<Sort, { col: string; asc: boolean; label: string }> = {
  newest: { col: "created_at", asc: false, label: "Newest first" },
  oldest: { col: "created_at", asc: true, label: "Oldest first" },
  score_desc: { col: "model_score", asc: false, label: "Score: high to low" },
  score_asc: { col: "model_score", asc: true, label: "Score: low to high" },
};

function buildQuery(search: string, filter: Filter, sort: Sort) {
  let q = supabase.from("reviews").select("*", { count: "exact" });
  const s = search.trim();
  if (/^#?\d+$/.test(s)) q = q.eq("id", Number(s.replace("#", "")));
  else if (s) q = q.ilike("review_text", `%${s}%`);
  if (filter !== "all") q = q.eq("predicted_label", filter);
  const o = SORTS[sort];
  return q.order(o.col, { ascending: o.asc, nullsFirst: false }).order("id", { ascending: o.asc });
}

function HistoryPage() {
  const qc = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [page, setPage] = useState(0);
  const [detail, setDetail] = useState<ReviewRow | null>(null);
  const [toDelete, setToDelete] = useState<ReviewRow | null>(null);
  const [exporting, setExporting] = useState(false);
  const del = useServerFn(deleteReview);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const list = useQuery({
    queryKey: ["reviews", "history", search, filter, sort, page],
    queryFn: async () => {
      const from = page * PAGE_SIZE;
      const { data, error, count } = await buildQuery(search, filter, sort).range(from, from + PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as ReviewRow[], count: count ?? 0 };
    },
    placeholderData: keepPreviousData,
  });

  const delMut = useMutation({
    mutationFn: (id: number) => del({ data: { id } }),
    onSuccess: (_r, id) => {
      toast.success(`Review #${id} deleted`);
      setToDelete(null);
      setDetail(null);
      qc.invalidateQueries({ queryKey: ["reviews"] });
    },
    onError: (e) => toast.error("Delete failed", { description: e instanceof Error ? e.message : undefined }),
  });

  const exportCsv = async () => {
    setExporting(true);
    try {
      const out: ReviewRow[] = [];
      for (let from = 0; from < 50000; from += 1000) {
        const { data, error } = await buildQuery(search, filter, sort).range(from, from + 999);
        if (error) throw new Error(error.message);
        out.push(...((data ?? []) as ReviewRow[]));
        if (!data || data.length < 1000) break;
      }
      if (!out.length) {
        toast.info("Nothing to export for the current filters");
        return;
      }
      const csv = toCsv(
        out.map((r) => ({
          id: r.id,
          review_text: r.review_text,
          predicted_label: r.predicted_label,
          model_name: modelLabel(r.model_name),
          model_score: r.model_score,
          processing_ms: r.processing_ms,
          created_at: r.created_at,
        })),
      );
      downloadFile(`spamguard-history-${new Date().toISOString().slice(0, 10)}.csv`, csv);
      toast.success(`Exported ${out.length} reviews`);
    } catch (e) {
      toast.error("Export failed", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setExporting(false);
    }
  };

  const total = list.data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Review History"
        description="Every prediction stored in the database. Search by text or review ID."
        actions={
          <Button variant="outline" onClick={exportCsv} disabled={exporting}>
            {exporting ? <Loader2 className="animate-spin" /> : <Download />} Export CSV
          </Button>
        }
      />

      <Panel>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search review text or #ID…" className="pl-9" aria-label="Search reviews" />
          </div>
          <Tabs value={filter} onValueChange={(v) => { setFilter(v as Filter); setPage(0); }}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="spam">Spam</TabsTrigger>
              <TabsTrigger value="genuine">Genuine</TabsTrigger>
            </TabsList>
          </Tabs>
          <Select value={sort} onValueChange={(v) => { setSort(v as Sort); setPage(0); }}>
            <SelectTrigger className="lg:w-48" aria-label="Sort">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(SORTS) as Sort[]).map((k) => (
                <SelectItem key={k} value={k}>{SORTS[k].label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="mt-4">
          {list.error ? (
            <ErrorBlock message={list.error.message} />
          ) : list.isLoading ? (
            <LoadingBlock />
          ) : !list.data?.rows.length ? (
            <EmptyState
              title={search || filter !== "all" ? "No matching reviews" : "No reviews stored yet"}
              description={search || filter !== "all" ? "Try a different search or filter." : "Analysed reviews are saved here automatically."}
              action={!search && filter === "all" ? <Button asChild size="sm" variant="brand"><Link to="/analyze">Analyse a review</Link></Button> : undefined}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                    <th className="py-2.5 pr-3 font-medium">ID</th>
                    <th className="py-2.5 pr-3 font-medium">Review</th>
                    <th className="py-2.5 pr-3 font-medium">Category</th>
                    <th className="py-2.5 pr-3 font-medium">Model</th>
                    <th className="py-2.5 pr-3 text-right font-medium">Score</th>
                    <th className="py-2.5 pr-3 font-medium">Date & time</th>
                    <th className="py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className={list.isFetching ? "opacity-60 transition-opacity" : ""}>
                  {list.data.rows.map((r) => (
                    <tr key={r.id} className="border-b border-border/60 hover:bg-muted/40">
                      <td className="py-3 pr-3 font-mono text-xs text-muted-foreground">#{r.id}</td>
                      <td className="max-w-xs py-3 pr-3">
                        <button className="block w-full truncate text-left hover:text-primary" onClick={() => setDetail(r)}>
                          {r.review_text}
                        </button>
                      </td>
                      <td className="py-3 pr-3"><LabelBadge label={r.predicted_label} /></td>
                      <td className="py-3 pr-3 text-xs text-muted-foreground">{modelShort(r.model_name)}</td>
                      <td className="py-3 pr-3 text-right tabular-nums">{pct(r.model_score)}</td>
                      <td className="whitespace-nowrap py-3 pr-3 text-xs text-muted-foreground">{dateTime(r.created_at)}</td>
                      <td className="py-3 text-right">
                        <Button size="icon" variant="ghost" aria-label={`View review ${r.id}`} onClick={() => setDetail(r)}>
                          <Eye />
                        </Button>
                        <Button size="icon" variant="ghost" className="text-destructive" aria-label={`Delete review ${r.id}`} onClick={() => setToDelete(r)}>
                          <Trash2 />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {total ? `Showing ${page * PAGE_SIZE + 1}–${Math.min(total, (page + 1) * PAGE_SIZE)} of ${total}` : "0 results"}
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft /> Prev
            </Button>
            <span className="tabular-nums">Page {page + 1} / {pages}</span>
            <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage((p) => p + 1)}>
              Next <ChevronRight />
            </Button>
          </div>
        </div>
      </Panel>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-w-lg">
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 font-display">
                  Review <span className="font-mono">#{detail.id}</span> <LabelBadge label={detail.predicted_label} />
                </DialogTitle>
                <DialogDescription>{dateTime(detail.created_at)}</DialogDescription>
              </DialogHeader>
              <blockquote className="max-h-60 overflow-auto rounded-lg border-l-2 border-primary bg-surface p-3 text-sm">{detail.review_text}</blockquote>
              <dl className="grid grid-cols-3 gap-2 text-sm">
                <div className="rounded-lg bg-muted p-2.5"><dt className="text-[11px] text-muted-foreground">Model</dt><dd className="font-medium">{modelShort(detail.model_name)}</dd></div>
                <div className="rounded-lg bg-muted p-2.5"><dt className="text-[11px] text-muted-foreground">Score</dt><dd className="font-medium tabular-nums">{pct(detail.model_score)}</dd></div>
                <div className="rounded-lg bg-muted p-2.5"><dt className="text-[11px] text-muted-foreground">Processing</dt><dd className="font-medium tabular-nums">{detail.processing_ms != null ? `${detail.processing_ms.toFixed(1)} ms` : "—"}</dd></div>
              </dl>
              <p className="text-[11px] text-muted-foreground">Score is the selected model's confidence in its predicted label. Automated estimate — not a guaranteed verdict.</p>
              <div className="flex justify-end">
                <Button variant="destructive" size="sm" onClick={() => setToDelete(detail)}><Trash2 /> Delete</Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete review #{toDelete?.id}?</AlertDialogTitle>
            <AlertDialogDescription>This permanently removes the prediction from history, the dashboard and analytics.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (toDelete) delMut.mutate(toDelete.id);
              }}
              disabled={delMut.isPending}
            >
              {delMut.isPending && <Loader2 className="animate-spin" />} Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
