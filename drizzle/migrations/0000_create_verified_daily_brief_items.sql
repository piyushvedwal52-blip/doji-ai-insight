CREATE TABLE public.daily_brief_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL CHECK (category IN ('Global', 'India', 'AI', 'Technology', 'Startup', 'Business', 'Government Policies', 'Economic News', 'Other')),
  headline_english TEXT NOT NULL,
  headline_hindi TEXT NOT NULL,
  headline_hinglish TEXT NOT NULL,
  summary_english TEXT NOT NULL,
  summary_hindi TEXT NOT NULL,
  summary_hinglish TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  published_at TIMESTAMPTZ NOT NULL,
  reliability_score NUMERIC(4,3) NOT NULL CHECK (reliability_score >= 0 AND reliability_score <= 1),
  verification_notes TEXT NOT NULL,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

GRANT SELECT ON public.daily_brief_items TO anon, authenticated;
GRANT ALL ON public.daily_brief_items TO service_role;

ALTER TABLE public.daily_brief_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read verified Daily Brief items"
ON public.daily_brief_items
FOR SELECT
TO anon, authenticated
USING (verified = TRUE);

CREATE INDEX daily_brief_items_verified_published_idx
ON public.daily_brief_items (verified, published_at DESC);

CREATE INDEX daily_brief_items_category_idx
ON public.daily_brief_items (category);