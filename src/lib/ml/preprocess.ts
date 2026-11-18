// Text cleaning + tokenisation shared by every classifier.
export const MIN_REVIEW_LENGTH = 10;
export const MAX_REVIEW_LENGTH = 5000;

export type ValidationResult = { ok: true; text: string } | { ok: false; error: string };

export function validateReview(input: unknown): ValidationResult {
  if (typeof input !== "string") return { ok: false, error: "Review text must be text." };
  const text = input.replace(/\s+/g, " ").trim();
  if (!text) return { ok: false, error: "Please enter a review to analyse." };
  if (text.length < MIN_REVIEW_LENGTH)
    return { ok: false, error: `Review is too short — enter at least ${MIN_REVIEW_LENGTH} characters.` };
  if (text.length > MAX_REVIEW_LENGTH)
    return { ok: false, error: `Review is too long — keep it under ${MAX_REVIEW_LENGTH} characters.` };
  const letters = text.match(/[a-zA-Z\u00C0-\u024F\u0900-\u097F]/g)?.length ?? 0;
  if (letters < 5) return { ok: false, error: "Review must contain real words, not only symbols or numbers." };
  return { ok: true, text };
}

const STOPWORDS = new Set(
  "a an the and or but if of at by for with about into to from in on is are was were be been being am i me my we our you your he she it its they them their this that these those as so than too very can will just do does did have has had s t".split(
    " ",
  ),
);

export type TextSignals = {
  urls: number;
  htmlTags: number;
  emails: number;
  exclamations: number;
  capsRatio: number;
  money: number;
  phone: number;
  wordCount: number;
};

export function extractSignals(raw: string): TextSignals {
  const letters = raw.match(/[a-zA-Z]/g) ?? [];
  const caps = raw.match(/[A-Z]/g) ?? [];
  return {
    urls: (raw.match(/(https?:\/\/\S+|www\.\S+|\b\S+\.(com|net|org|in|xyz|ly|io|co)\b)/gi) ?? []).length,
    htmlTags: (raw.match(/<[^>]+>/g) ?? []).length,
    emails: (raw.match(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g) ?? []).length,
    exclamations: (raw.match(/!/g) ?? []).length,
    capsRatio: letters.length >= 8 ? caps.length / letters.length : 0,
    money: (raw.match(/[$₹€£]|\b(rs|inr|usd)\b/gi) ?? []).length,
    phone: (raw.match(/\+?\d[\d\s-]{8,}\d/g) ?? []).length,
    wordCount: raw.split(/\s+/).filter(Boolean).length,
  };
}

/** Lowercase, strip HTML, replace URLs/emails/numbers with marker tokens, add style markers, unigrams + bigrams. */
export function tokenize(raw: string): string[] {
  const s = extractSignals(raw);
  let text = raw
    .replace(/<[^>]+>/g, " htmltag ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/(https?:\/\/\S+|www\.\S+)/gi, " urltoken ")
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, " emailtoken ")
    .replace(/\+?\d[\d\s-]{8,}\d/g, " phonetoken ")
    .replace(/[$₹€£]/g, " moneytoken ")
    .replace(/\d+%/g, " percenttoken ")
    .replace(/\d+/g, " numtoken ")
    .toLowerCase()
    .replace(/[^a-z\u00C0-\u024F\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const words = text.split(" ").filter((w) => w.length > 1 && !STOPWORDS.has(w));
  const tokens = [...words];
  for (let i = 0; i < words.length - 1; i++) tokens.push(`${words[i]}_${words[i + 1]}`);
  if (s.capsRatio > 0.5) tokens.push("__caps_heavy", "__caps_heavy");
  if (s.exclamations >= 3) tokens.push("__many_exclaim", "__many_exclaim");
  if (s.urls > 0) tokens.push("__has_link");
  if (s.wordCount <= 6) tokens.push("__very_short");
  text = "";
  return tokens;
}
