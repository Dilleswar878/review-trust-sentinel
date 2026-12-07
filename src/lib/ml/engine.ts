import { type Sample } from "./dataset";
import { LinearSVM, LogisticRegression, MultinomialNB, RandomForest, type Classifier } from "./models";
import { MODEL_KEYS, type ModelKey } from "./models-meta";
import { extractSignals } from "./preprocess";
import { TfidfVectorizer, mulberry32, shuffle } from "./vectorizer";

export function createModel(key: ModelKey): Classifier {
  switch (key) {
    case "naive_bayes":
      return new MultinomialNB();
    case "logistic_regression":
      return new LogisticRegression();
    case "linear_svm":
      return new LinearSVM();
    case "random_forest":
      return new RandomForest();
  }
}

export type TrainedEngine = {
  vectorizer: TfidfVectorizer;
  models: Record<ModelKey, Classifier>;
  sampleCount: number;
};

export function trainEngine(samples: Sample[]): TrainedEngine {
  const vectorizer = new TfidfVectorizer().fit(samples.map((s) => s.review_text));
  const X = samples.map((s) => vectorizer.transform(s.review_text));
  const y = samples.map((s) => (s.label === "spam" ? 1 : 0));
  const models = {} as Record<ModelKey, Classifier>;
  for (const key of MODEL_KEYS) {
    const m = createModel(key);
    m.fit(X, y, vectorizer.dim);
    models[key] = m;
  }
  return { vectorizer, models, sampleCount: samples.length };
}

export type Metrics = {
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  confusion: { tp: number; fp: number; tn: number; fn: number };
};

export function computeMetrics(yTrue: number[], yPred: number[]): Metrics {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  yTrue.forEach((t, i) => {
    const p = yPred[i];
    if (t === 1 && p === 1) tp++;
    else if (t === 0 && p === 1) fp++;
    else if (t === 0 && p === 0) tn++;
    else fn++;
  });
  const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
  const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
  const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
  return { accuracy: (tp + tn) / Math.max(1, yTrue.length), precision, recall, f1_score: f1, confusion: { tp, fp, tn, fn } };
}

/** Stratified 75/25 hold-out split with a fixed seed: fit on train, score on the unseen test part. */
export function evaluateModels(samples: Sample[], seed = 42) {
  const rand = mulberry32(seed);
  const train: Sample[] = [];
  const test: Sample[] = [];
  for (const label of ["spam", "genuine"] as const) {
    const group = shuffle(samples.filter((s) => s.label === label), rand);
    const cut = Math.round(group.length * 0.75);
    train.push(...group.slice(0, cut));
    test.push(...group.slice(cut));
  }
  const engine = trainEngine(train);
  const Xt = test.map((s) => engine.vectorizer.transform(s.review_text));
  const yt = test.map((s) => (s.label === "spam" ? 1 : 0));
  const results = {} as Record<ModelKey, Metrics>;
  for (const key of MODEL_KEYS) {
    const preds = Xt.map((x) => (engine.models[key].spamScore(x) >= 0.5 ? 1 : 0));
    results[key] = computeMetrics(yt, preds);
  }
  return { results, trainSize: train.length, testSize: test.length };
}

export type Prediction = {
  label: "spam" | "genuine";
  spamScore: number;
  confidence: number;
};

export function predictWith(engine: TrainedEngine, key: ModelKey, text: string): Prediction {
  const x = engine.vectorizer.transform(text);
  const spamScore = engine.models[key].spamScore(x);
  const label = spamScore >= 0.5 ? "spam" : "genuine";
  return { label, spamScore, confidence: label === "spam" ? spamScore : 1 - spamScore };
}

/** Human-readable reasons: detected text signals + strongest terms by Logistic Regression weight. */
export function explain(engine: TrainedEngine, text: string, label: "spam" | "genuine") {
  const s = extractSignals(text);
  const signals: string[] = [];
  if (s.urls) signals.push(`${s.urls} link${s.urls > 1 ? "s" : ""} detected`);
  if (s.htmlTags) signals.push("HTML markup present");
  if (s.emails) signals.push("email address present");
  if (s.phone) signals.push("phone number present");
  if (s.exclamations >= 3) signals.push(`${s.exclamations} exclamation marks`);
  if (s.capsRatio > 0.5) signals.push(`${Math.round(s.capsRatio * 100)}% capital letters`);
  if (s.money) signals.push("money / currency mentions");
  if (s.wordCount <= 6) signals.push("very short text");

  const lr = engine.models.logistic_regression as LogisticRegression;
  const x = engine.vectorizer.transform(text);
  const contribs = x.idx
    .map((i, k) => ({ term: engine.vectorizer.terms[i] ?? "", c: (lr.w[i] ?? 0) * (x.val[k] ?? 0) }))
    .filter((t) => !t.term.startsWith("__"));
  const spamTerms = contribs.filter((t) => t.c > 0).sort((a, b) => b.c - a.c).slice(0, 4).map((t) => t.term.replace(/_/g, " "));
  const genuineTerms = contribs.filter((t) => t.c < 0).sort((a, b) => a.c - b.c).slice(0, 4).map((t) => t.term.replace(/_/g, " "));

  const parts: string[] = [];
  if (label === "spam") {
    parts.push("The text resembles promotional or manipulative reviews in the training data.");
    if (signals.length) parts.push(`Signals: ${signals.join(", ")}.`);
    if (spamTerms.length) parts.push(`Spam-leaning terms: ${spamTerms.join(", ")}.`);
  } else {
    parts.push("The text resembles descriptive, experience-based reviews in the training data.");
    if (genuineTerms.length) parts.push(`Genuine-leaning terms: ${genuineTerms.join(", ")}.`);
    if (signals.length) parts.push(`Noted signals: ${signals.join(", ")}.`);
  }
  return { explanation: parts.join(" "), signals, spamTerms, genuineTerms };
}
