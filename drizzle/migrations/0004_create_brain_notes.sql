CREATE TABLE public.brain_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key TEXT NOT NULL,
  content TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'deep_research',
  research_session_id UUID REFERENCES public.research_sessions(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.brain_notes TO service_role;
ALTER TABLE public.brain_notes ENABLE ROW LEVEL SECURITY;
CREATE INDEX brain_notes_owner_idx ON public.brain_notes (owner_key, created_at DESC);