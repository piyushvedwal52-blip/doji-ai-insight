CREATE TABLE public.brain_memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_key text NOT NULL,
  content text NOT NULL,
  category text NOT NULL CHECK (category IN ('Goals','Projects','Preferences','Interests','Business Ideas','Investments')),
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed','suggested')),
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','deep_research')),
  research_session_id uuid REFERENCES public.research_sessions(id) ON DELETE SET NULL,
  pinned boolean NOT NULL DEFAULT false,
  legacy_note_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.brain_memories TO service_role;
ALTER TABLE public.brain_memories ENABLE ROW LEVEL SECURITY;
CREATE INDEX brain_memories_owner_idx ON public.brain_memories (owner_key, status, pinned, created_at DESC);

INSERT INTO public.brain_memories (owner_key, content, category, status, source, research_session_id, legacy_note_id, created_at, updated_at)
SELECT owner_key,
       CASE WHEN note IS NOT NULL AND note <> '' THEN content || E'\n\nNote: ' || note ELSE content END,
       'Interests', 'confirmed', 'deep_research', research_session_id, id, created_at, created_at
FROM public.brain_notes;

COMMENT ON TABLE public.brain_notes IS 'DEPRECATED: migrated into brain_memories; no longer written or read.';

ALTER TABLE public.research_sessions ADD COLUMN brain_analyzed_count integer NOT NULL DEFAULT 0;