import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { DEMO_DATASET, type Sample } from "./ml/dataset";
import { evaluateModels, explain, predictWith, trainEngine, type TrainedEngine } from "./ml/engine";
import { MODEL_KEYS, MODEL_META, isModelKey, type ModelKey } from "./ml/models-meta";
import { validateReview } from "./ml/preprocess";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function loadSamples(): Promise<{ samples: Sample[]; uploaded: number; key: string }> {
  const db = await admin();
  const { data, error } = await db.from("training_samples").select("id, review_text, label").order("id").limit(5000);
  if (error) throw new Error(`Could not load training data: ${error.message}`);
  const rows = (data ?? []).map((r) => ({ review_text: r.review_text, label: r.label as Sample["label"] }));
  const lastId = data?.length ? (data[data.length - 1]?.id ?? 0) : 0;
  return { samples: [...DEMO_DATASET, ...rows], uploaded: rows.length, key: `${rows.length}:${lastId}` };
}

let cache: { key: string; engine: TrainedEngine } | null = null;

async function getEngine() {
  const { samples, key } = await loadSamples();
  if (!cache || cache.key !== key) cache = { key, engine: trainEngine(samples) };
  return cache.engine;
}

const analyzeInput = z.object({ text: z.string().max(6000), model: z.string() });

export const analyzeReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => analyzeInput.parse(d))
  .handler(async ({ data, context }) => {
    const valid = validateReview(data.text);
    if (!valid.ok) throw new Error(valid.error);
    if (!isModelKey(data.model)) throw new Error("Unknown model selected.");
    const model: ModelKey = data.model;

    const started = performance.now();
    const engine = await getEngine();
    const t0 = performance.now();
    const result = predictWith(engine, model, valid.text);
    const consensus = MODEL_KEYS.map((k) => {
      const p = predictWith(engine, k, valid.text);
      return { model: k, label: p.label, spamScore: p.spamScore };
    });
    const why = explain(engine, valid.text, result.label);
    const inferenceMs = performance.now() - t0;

    const { data: row, error } = await context.supabase
      .from("reviews")
      .insert({
        user_id: context.userId,
        review_text: valid.text,
        predicted_label: result.label,
        model_name: model,
        model_score: Number(result.confidence.toFixed(4)),
        processing_ms: Number(inferenceMs.toFixed(2)),
      })
      .select()
      .single();
    if (error) throw new Error(`Prediction made but could not be saved: ${error.message}`);

    return {
      id: row.id,
      createdAt: row.created_at,
      text: valid.text,
      model,
      modelName: MODEL_META[model].name,
      scoreKind: MODEL_META[model].scoreKind,
      label: result.label,
      confidence: result.confidence,
      spamScore: result.spamScore,
      inferenceMs,
      totalMs: performance.now() - started,
      trainingSamples: engine.sampleCount,
      consensus,
      ...why,
    };
  });

export const trainAndCompare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
  const { samples } = await loadSamples();
  const started = performance.now();
  const { results, trainSize, testSize } = evaluateModels(samples);
  const db = await admin();
  const trainedAt = new Date().toISOString();
  for (const key of MODEL_KEYS) {
    const m = results[key];
    const { error } = await db
      .from("model_information")
      .update({
        accuracy: m.accuracy,
        precision: m.precision,
        recall: m.recall,
        f1_score: m.f1_score,
        status: "trained",
        train_size: trainSize,
        test_size: testSize,
        trained_at: trainedAt,
      })
      .eq("model_key", key);
    if (error) throw new Error(`Could not save results for ${key}: ${error.message}`);
  }
  cache = null;
  return { results, trainSize, testSize, durationMs: performance.now() - started };
});

const sampleRow = z.object({
  review_text: z.string().trim().min(10).max(5000),
  label: z.enum(["spam", "genuine"]),
});

export const uploadTrainingSamples = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ rows: z.array(sampleRow).min(1).max(2000) }).parse(d))
  .handler(async ({ data, context }) => {
    const rows = data.rows.map((r) => ({ ...r, user_id: context.userId }));
    const { error } = await context.supabase.from("training_samples").insert(rows);
    if (error) throw new Error(`Upload failed: ${error.message}`);
    cache = null;
    return { inserted: data.rows.length };
  });

export const clearTrainingSamples = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
  const { error } = await context.supabase.from("training_samples").delete().eq("user_id", context.userId);
  if (error) throw new Error(`Could not clear your uploaded samples: ${error.message}`);
  cache = null;
  return { ok: true };
});

export const deleteReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.number().int().positive() }).parse(d))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("reviews").delete().eq("id", data.id).eq("user_id", context.userId);
    if (error) throw new Error(`Delete failed: ${error.message}`);
    return { ok: true };
  });

export const checkServices = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
  const checkedAt = new Date().toISOString();
  let database: { ok: boolean; latencyMs: number; message: string; reviews?: number } = {
    ok: false,
    latencyMs: 0,
    message: "",
  };
  const t0 = performance.now();
  try {
    const { count, error } = await context.supabase.from("reviews").select("id", { count: "exact", head: true });
    if (error) throw error;
    database = { ok: true, latencyMs: performance.now() - t0, message: "Connected", reviews: count ?? 0 };
  } catch (e) {
    database = { ok: false, latencyMs: performance.now() - t0, message: e instanceof Error ? e.message : "Unreachable" };
  }

  let prediction: { ok: boolean; latencyMs: number; message: string; samples?: number } = {
    ok: false,
    latencyMs: 0,
    message: "",
  };
  const t1 = performance.now();
  try {
    const engine = await getEngine();
    const p = predictWith(engine, "naive_bayes", "Test connection review: the item arrived on time and works well.");
    prediction = {
      ok: p.label === "genuine" || p.label === "spam",
      latencyMs: performance.now() - t1,
      message: "Server-side classifier responding",
      samples: engine.sampleCount,
    };
  } catch (e) {
    prediction = { ok: false, latencyMs: performance.now() - t1, message: e instanceof Error ? e.message : "Failed" };
  }
  return { checkedAt, database, prediction };
});
