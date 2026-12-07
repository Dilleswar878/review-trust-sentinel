import { at } from "./array-access";
import { dot, mulberry32, shuffle, type SparseVec } from "./vectorizer";

// Labels: 1 = spam, 0 = genuine.
export interface Classifier {
  fit(X: SparseVec[], y: number[], dim: number): void;
  /** Probability-like score that the review is spam, in [0, 1]. */
  spamScore(x: SparseVec): number;
}

const sigmoid = (z: number) => 1 / (1 + Math.exp(-Math.max(-35, Math.min(35, z))));

/** Multinomial Naive Bayes with Laplace smoothing (alpha = 1) on TF-IDF features. */
export class MultinomialNB implements Classifier {
  logPrior = [0, 0];
  logLik: Float64Array[] = [];
  fit(X: SparseVec[], y: number[], dim: number) {
    const alpha = 1;
    const totals = [new Float64Array(dim), new Float64Array(dim)];
    const counts = [0, 0];
    X.forEach((x, n) => {
      counts[at(y, n)] = (counts[at(y, n)] ?? 0) + 1;
      for (let k = 0; k < x.idx.length; k++) at(totals, at(y, n))[at(x.idx, k)] = at(at(totals, at(y, n)), at(x.idx, k)) + at(x.val, k);
    });
    this.logPrior = counts.map((c) => Math.log(c / X.length));
    this.logLik = totals.map((t) => {
      const sum = t.reduce((a, b) => a + b, 0) + alpha * dim;
      return Float64Array.from(t, (v) => Math.log((v + alpha) / sum));
    });
  }
  spamScore(x: SparseVec) {
    const s = [0, 1].map((c) => at(this.logPrior, c) + dot(at(this.logLik, c), x));
    return sigmoid(at(s, 1) - at(s, 0));
  }
}

/** Binary logistic regression trained with full-batch gradient descent + L2 regularisation. */
export class LogisticRegression implements Classifier {
  w = new Float64Array(0);
  b = 0;
  constructor(
    private epochs = 400,
    private lr = 1.5,
    private l2 = 1e-3,
  ) {}
  fit(X: SparseVec[], y: number[], dim: number) {
    this.w = new Float64Array(dim);
    this.b = 0;
    const n = X.length;
    for (let e = 0; e < this.epochs; e++) {
      const grad = new Float64Array(dim);
      let gb = 0;
      for (let i = 0; i < n; i++) {
        const err = sigmoid(dot(this.w, at(X, i)) + this.b) - at(y, i);
        const x = at(X, i);
        for (let k = 0; k < x.idx.length; k++) grad[at(x.idx, k)] = at(grad, at(x.idx, k)) + err * at(x.val, k);
        gb += err;
      }
      for (let j = 0; j < dim; j++) this.w[j] = at(this.w, j) - this.lr * (at(grad, j) / n + this.l2 * at(this.w, j));
      this.b -= (this.lr * gb) / n;
    }
  }
  spamScore(x: SparseVec) {
    return sigmoid(dot(this.w, x) + this.b);
  }
}

/** Linear SVM (hinge loss) trained with the Pegasos stochastic sub-gradient algorithm. */
export class LinearSVM implements Classifier {
  w = new Float64Array(0);
  b = 0;
  constructor(
    private epochs = 60,
    private lambda = 1e-3,
    private seed = 7,
  ) {}
  fit(X: SparseVec[], y: number[], dim: number) {
    const rand = mulberry32(this.seed);
    this.w = new Float64Array(dim);
    this.b = 0;
    let t = 1;
    const order = X.map((_, i) => i);
    for (let e = 0; e < this.epochs; e++) {
      for (const i of shuffle(order, rand)) {
        const eta = 1 / (this.lambda * (t + 100));
        const yi = at(y, i) === 1 ? 1 : -1;
        const margin = yi * (dot(this.w, at(X, i)) + this.b);
        const scale = 1 - eta * this.lambda;
        for (let j = 0; j < dim; j++) this.w[j] = at(this.w, j) * scale;
        if (margin < 1) {
          const x = at(X, i);
          for (let k = 0; k < x.idx.length; k++) this.w[at(x.idx, k)] = at(this.w, at(x.idx, k)) + eta * yi * at(x.val, k);
          this.b += eta * yi * 0.1;
        }
        t++;
      }
    }
  }
  decision(x: SparseVec) {
    return dot(this.w, x) + this.b;
  }
  /** SVMs output a margin, not a probability: squashed with a sigmoid for display only. */
  spamScore(x: SparseVec) {
    return sigmoid(2 * this.decision(x));
  }
}

type TreeNode = { leaf: true; p: number } | { leaf: false; f: number; t: number; l: TreeNode; r: TreeNode };

/** Random Forest of CART trees (Gini impurity), bootstrap samples, random feature subsets per split. */
export class RandomForest implements Classifier {
  trees: TreeNode[] = [];
  constructor(
    private nTrees = 60,
    private maxDepth = 14,
    private seed = 42,
  ) {}
  fit(X: SparseVec[], y: number[]) {
    const rand = mulberry32(this.seed);
    const dense = X.map((x) => {
      const m = new Map<number, number>();
      x.idx.forEach((i, k) => m.set(i, at(x.val, k)));
      return m;
    });
    this.trees = [];
    for (let t = 0; t < this.nTrees; t++) {
      const sample = X.map(() => Math.floor(rand() * X.length));
      this.trees.push(this.grow(sample, dense, y, 0, rand));
    }
  }
  private grow(rows: number[], X: Map<number, number>[], y: number[], depth: number, rand: () => number): TreeNode {
    const pos = rows.reduce((a, r) => a + at(y, r), 0);
    const p = pos / rows.length;
    if (depth >= this.maxDepth || rows.length < 3 || pos === 0 || pos === rows.length) return { leaf: true, p };
    const present = new Set<number>();
    for (const r of rows) for (const f of at(X, r).keys()) present.add(f);
    const feats = shuffle([...present], rand).slice(0, Math.max(4, Math.ceil(Math.sqrt(present.size) * 1.5)));
    const gini = (a: number, n: number) => (n === 0 ? 0 : 1 - (a / n) ** 2 - ((n - a) / n) ** 2);
    const parent = gini(pos, rows.length);
    let best = { gain: 1e-9, f: -1, t: 0 };
    for (const f of feats) {
      const vals = [...new Set(rows.map((r) => at(X, r).get(f) ?? 0))].sort((a, b) => a - b);
      const cands = vals.length > 4 ? [at(vals, 0), at(vals, Math.floor(vals.length / 2))] : vals.slice(0, -1);
      for (const t of cands) {
        let ln = 0, lp = 0;
        for (const r of rows) if ((at(X, r).get(f) ?? 0) <= t) { ln++; lp += at(y, r); }
        const rn = rows.length - ln, rp = pos - lp;
        if (ln === 0 || rn === 0) continue;
        const gain = parent - (ln / rows.length) * gini(lp, ln) - (rn / rows.length) * gini(rp, rn);
        if (gain > best.gain) best = { gain, f, t };
      }
    }
    if (best.f < 0) return { leaf: true, p };
    const L = rows.filter((r) => (at(X, r).get(best.f) ?? 0) <= best.t);
    const R = rows.filter((r) => (at(X, r).get(best.f) ?? 0) > best.t);
    return { leaf: false, f: best.f, t: best.t, l: this.grow(L, X, y, depth + 1, rand), r: this.grow(R, X, y, depth + 1, rand) };
  }
  spamScore(x: SparseVec) {
    const m = new Map<number, number>();
    x.idx.forEach((i, k) => m.set(i, at(x.val, k)));
    let s = 0;
    for (const tree of this.trees) {
      let n = tree;
      while (!n.leaf) n = (m.get(n.f) ?? 0) <= n.t ? n.l : n.r;
      s += n.p;
    }
    return s / this.trees.length;
  }
}
