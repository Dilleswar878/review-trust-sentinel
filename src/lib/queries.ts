import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { checkServices } from "./spamguard.functions";

export type ReviewRow = {
  id: number;
  review_text: string;
  predicted_label: "spam" | "genuine";
  model_name: string;
  model_score: number | null;
  processing_ms: number | null;
  created_at: string;
};

export type ModelRow = {
  id: number;
  model_key: string;
  model_name: string;
  accuracy: number | null;
  precision: number | null;
  recall: number | null;
  f1_score: number | null;
  status: string;
  train_size: number | null;
  test_size: number | null;
  trained_at: string | null;
};

const SUMMARY_COLUMNS = "id, predicted_label, model_name, model_score, created_at";

/** All prediction rows (light columns) for charts; paginates past the 1000-row API cap. */
export async function fetchAllReviews(columns = SUMMARY_COLUMNS) {
  const out: ReviewRow[] = [];
  for (let from = 0; from < 20000; from += 1000) {
    const { data, error } = await supabase
      .from("reviews")
      .select(columns)
      .order("created_at", { ascending: false })
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as unknown as ReviewRow[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export const allReviewsQuery = queryOptions({
  queryKey: ["reviews", "all"],
  queryFn: () => fetchAllReviews(),
});

export const recentReviewsQuery = queryOptions({
  queryKey: ["reviews", "recent"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("reviews")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(8);
    if (error) throw new Error(error.message);
    return (data ?? []) as ReviewRow[];
  },
});

export const modelsQuery = queryOptions({
  queryKey: ["models"],
  queryFn: async () => {
    const { data, error } = await supabase.from("model_information").select("*").order("id");
    if (error) throw new Error(error.message);
    return (data ?? []) as ModelRow[];
  },
});

export const uploadedSamplesQuery = queryOptions({
  queryKey: ["training-samples"],
  queryFn: async () => {
    const count = (label: "spam" | "genuine") =>
      supabase.from("training_samples").select("id", { count: "exact", head: true }).eq("label", label);
    const [spam, genuine] = await Promise.all([count("spam"), count("genuine")]);
    if (spam.error) throw new Error(spam.error.message);
    if (genuine.error) throw new Error(genuine.error.message);
    return { spam: spam.count ?? 0, genuine: genuine.count ?? 0 };
  },
});

export const servicesQuery = queryOptions({
  queryKey: ["services"],
  queryFn: () => checkServices(),
  staleTime: 30_000,
});
