CREATE TABLE public.research_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key TEXT NOT NULL,
  title TEXT NOT NULL,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  key_findings JSONB NOT NULL DEFAULT '[]'::jsonb,
  sources_used JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.research_sessions TO service_role;
ALTER TABLE public.research_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX research_sessions_owner_idx ON public.research_sessions (owner_key, pinned, updated_at DESC);

CREATE TABLE public.research_rate_limits (
  owner_key TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (owner_key, window_start)
);
GRANT ALL ON public.research_rate_limits TO service_role;
ALTER TABLE public.research_rate_limits ENABLE ROW LEVEL SECURITY;