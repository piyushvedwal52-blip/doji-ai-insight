ALTER TABLE public.brain_memories ADD COLUMN source_url text;
ALTER TABLE public.brain_memories DROP CONSTRAINT brain_memories_source_check;
ALTER TABLE public.brain_memories ADD CONSTRAINT brain_memories_source_check CHECK (source IN ('manual', 'deep_research', 'daily_brief'));
CREATE UNIQUE INDEX brain_memories_owner_source_url_key ON public.brain_memories (owner_key, source_url);
