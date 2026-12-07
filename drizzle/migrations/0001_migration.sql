ALTER TABLE public.reviews ADD COLUMN user_id UUID;
CREATE INDEX reviews_user_created_idx ON public.reviews (user_id, created_at DESC);
DROP POLICY "Anyone can read predictions" ON public.reviews;
REVOKE ALL ON public.reviews FROM anon;
GRANT SELECT, INSERT, DELETE ON public.reviews TO authenticated;
CREATE POLICY "Users read own reviews" ON public.reviews FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users add own reviews" ON public.reviews FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own reviews" ON public.reviews FOR DELETE TO authenticated USING (auth.uid() = user_id);

ALTER TABLE public.training_samples ADD COLUMN user_id UUID;
DROP POLICY "Anyone can read uploaded training samples" ON public.training_samples;
REVOKE ALL ON public.training_samples FROM anon;
GRANT SELECT, INSERT, DELETE ON public.training_samples TO authenticated;
CREATE POLICY "Signed-in users read training samples" ON public.training_samples FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users add own training samples" ON public.training_samples FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own training samples" ON public.training_samples FOR DELETE TO authenticated USING (auth.uid() = user_id);