CREATE TABLE public.daily_brief_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brief_date DATE NOT NULL,
  category TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ok', 'empty')),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (brief_date, category)
);

CREATE INDEX daily_brief_cache_date_idx ON public.daily_brief_cache (brief_date DESC);

GRANT ALL ON public.daily_brief_cache TO service_role;

ALTER TABLE public.daily_brief_cache ENABLE ROW LEVEL SECURITY;
