import { describe, expect, it } from "vitest";
import { DEMO_DATASET, EXAMPLE_GENUINE, EXAMPLE_SPAM } from "./dataset";
import { computeMetrics, evaluateModels, predictWith, trainEngine } from "./engine";
import { MODEL_KEYS } from "./models-meta";
import { validateReview } from "./preprocess";

describe("review validation", () => {
  it("rejects an empty review", () => {
    expect(validateReview("   ").ok).toBe(false);
  });
  it("rejects a review shorter than 10 characters", () => {
    expect(validateReview("bad item").ok).toBe(false);
  });
  it("rejects a review made only of symbols and numbers", () => {
    expect(validateReview("!!!! 12345 ????").ok).toBe(false);
  });
  it("rejects a review over 5000 characters", () => {
    expect(validateReview("a".repeat(5001)).ok).toBe(false);
  });
  it("accepts the genuine example", () => {
    expect(validateReview(EXAMPLE_GENUINE).ok).toBe(true);
  });
});

describe("classifiers", () => {
  const engine = trainEngine(DEMO_DATASET);
  const unseenSpam = "LIMITED OFFER!!! Click http://win-big.xyz to get FREE cash now!!!";
  const unseenGenuine =
    "The blanket is warm and soft. After one wash it shrank a little, but it is still comfortable for winter nights.";

  for (const key of MODEL_KEYS) {
    it(`${key} labels the spam example as spam`, () => {
      expect(predictWith(engine, key, EXAMPLE_SPAM).label).toBe("spam");
    });
    it(`${key} labels the genuine example as genuine`, () => {
      expect(predictWith(engine, key, EXAMPLE_GENUINE).label).toBe("genuine");
    });
    it(`${key} labels an unseen promotional review as spam`, () => {
      expect(predictWith(engine, key, unseenSpam).label).toBe("spam");
    });
    it(`${key} labels an unseen descriptive review as genuine`, () => {
      expect(predictWith(engine, key, unseenGenuine).label).toBe("genuine");
    });
  }

  it("computes precision, recall and F1 for the spam class", () => {
    const m = computeMetrics([1, 1, 0, 0], [1, 0, 1, 0]);
    expect(m.accuracy).toBe(0.5);
    expect(m.precision).toBe(0.5);
    expect(m.recall).toBe(0.5);
    expect(m.f1_score).toBe(0.5);
  });

  it("evaluates on a held-out 25% test split", () => {
    const { trainSize, testSize, results } = evaluateModels(DEMO_DATASET);
    expect(trainSize + testSize).toBe(DEMO_DATASET.length);
    expect(testSize).toBe(30);
    for (const k of MODEL_KEYS) expect(results[k].accuracy).toBeGreaterThan(0.8);
  });
});
