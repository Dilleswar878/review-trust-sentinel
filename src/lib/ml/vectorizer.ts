import { at } from "./array-access";
import { tokenize } from "./preprocess";

export type SparseVec = { idx: number[]; val: number[] };

/** TF-IDF vectoriser: sublinear tf, smoothed idf, L2 normalisation (same defaults as scikit-learn's TfidfVectorizer with sublinear_tf=True). */
export class TfidfVectorizer {
  vocab = new Map<string, number>();
  idf: number[] = [];
  terms: string[] = [];

  fit(docs: string[]) {
    const df = new Map<string, number>();
    for (const d of docs) for (const t of new Set(tokenize(d))) df.set(t, (df.get(t) ?? 0) + 1);
    const n = docs.length;
    this.vocab.clear();
    this.terms = [];
    this.idf = [];
    for (const [t, c] of df) {
      this.vocab.set(t, this.terms.length);
      this.terms.push(t);
      this.idf.push(Math.log((1 + n) / (1 + c)) + 1);
    }
    return this;
  }

  get dim() {
    return this.terms.length;
  }

  transform(doc: string): SparseVec {
    const counts = new Map<number, number>();
    for (const t of tokenize(doc)) {
      const i = this.vocab.get(t);
      if (i !== undefined) counts.set(i, (counts.get(i) ?? 0) + 1);
    }
    const idx: number[] = [];
    const val: number[] = [];
    let norm = 0;
    for (const [i, c] of counts) {
      const v = (1 + Math.log(c)) * at(this.idf, i);
      idx.push(i);
      val.push(v);
      norm += v * v;
    }
    norm = Math.sqrt(norm) || 1;
    for (let k = 0; k < val.length; k++) val[k] = at(val, k) / norm;
    return { idx, val };
  }
}

export function dot(w: Float64Array, x: SparseVec) {
  let s = 0;
  for (let k = 0; k < x.idx.length; k++) s += at(w, at(x.idx, k)) * at(x.val, k);
  return s;
}

/** Deterministic PRNG so training and evaluation are reproducible. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: T[], rand: () => number) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = at(a, i);
    a[i] = at(a, j);
    a[j] = tmp;
  }
  return a;
}
