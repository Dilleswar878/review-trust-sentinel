// Browser-safe model metadata (no training code).
export const MODEL_KEYS = ["naive_bayes", "logistic_regression", "linear_svm", "random_forest"] as const;
export type ModelKey = (typeof MODEL_KEYS)[number];

export const MODEL_META: Record<ModelKey, { name: string; short: string; scoreKind: string; description: string }> = {
  naive_bayes: {
    name: "Multinomial Naive Bayes",
    short: "Naive Bayes",
    scoreKind: "Posterior probability",
    description: "Probabilistic model using word likelihoods per class with Laplace smoothing.",
  },
  logistic_regression: {
    name: "Logistic Regression",
    short: "Logistic Reg.",
    scoreKind: "Sigmoid probability",
    description: "Linear model trained with gradient descent and L2 regularisation.",
  },
  linear_svm: {
    name: "Linear SVM",
    short: "Linear SVM",
    scoreKind: "Margin-based score",
    description: "Maximum-margin linear classifier trained with the Pegasos hinge-loss algorithm.",
  },
  random_forest: {
    name: "Random Forest",
    short: "Random Forest",
    scoreKind: "Tree vote share",
    description: "Ensemble of 60 Gini decision trees on bootstrap samples with random feature subsets.",
  },
};

export const DEFAULT_MODEL: ModelKey = "logistic_regression";

export function isModelKey(v: unknown): v is ModelKey {
  return typeof v === "string" && (MODEL_KEYS as readonly string[]).includes(v);
}
