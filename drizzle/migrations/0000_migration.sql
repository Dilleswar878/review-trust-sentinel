CREATE TABLE public.reviews (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  review_text TEXT NOT NULL,
  predicted_label TEXT NOT NULL CHECK (predicted_label IN ('spam','genuine')),
  model_name TEXT NOT NULL,
  model_score DOUBLE PRECISION,
  processing_ms DOUBLE PRECISION,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.reviews TO anon, authenticated;
GRANT ALL ON public.reviews TO service_role;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read predictions" ON public.reviews FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX reviews_created_at_idx ON public.reviews (created_at DESC);

CREATE TABLE public.model_information (
  id SERIAL PRIMARY KEY,
  model_key TEXT NOT NULL UNIQUE,
  model_name TEXT NOT NULL,
  accuracy DOUBLE PRECISION,
  "precision" DOUBLE PRECISION,
  recall DOUBLE PRECISION,
  f1_score DOUBLE PRECISION,
  status TEXT NOT NULL DEFAULT 'not_trained',
  train_size INTEGER,
  test_size INTEGER,
  trained_at TIMESTAMPTZ
);
GRANT SELECT ON public.model_information TO anon, authenticated;
GRANT ALL ON public.model_information TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.model_information_id_seq TO service_role;
ALTER TABLE public.model_information ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read model information" ON public.model_information FOR SELECT TO anon, authenticated USING (true);

INSERT INTO public.model_information (model_key, model_name, status) VALUES
  ('naive_bayes', 'Multinomial Naive Bayes', 'not_trained'),
  ('logistic_regression', 'Logistic Regression', 'not_trained'),
  ('linear_svm', 'Linear SVM', 'not_trained'),
  ('random_forest', 'Random Forest', 'not_trained');

CREATE TABLE public.training_samples (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  review_text TEXT NOT NULL,
  label TEXT NOT NULL CHECK (label IN ('spam','genuine')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.training_samples TO anon, authenticated;
GRANT ALL ON public.training_samples TO service_role;
ALTER TABLE public.training_samples ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read uploaded training samples" ON public.training_samples FOR SELECT TO anon, authenticated USING (true);