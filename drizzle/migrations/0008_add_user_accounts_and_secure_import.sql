ALTER TABLE public.brain_memories ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.research_sessions ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE public.research_rate_limits ADD COLUMN IF NOT EXISTS user_id uuid;

COMMENT ON COLUMN public.brain_memories.user_id IS 'Verified account id; legacy owner_key rows remain unchanged until explicitly imported.';
COMMENT ON COLUMN public.research_sessions.user_id IS 'Verified account id; legacy owner_key rows remain unchanged until explicitly imported.';
COMMENT ON COLUMN public.research_rate_limits.user_id IS 'Verified account id for per-user research limits.';

CREATE INDEX IF NOT EXISTS brain_memories_user_id_idx ON public.brain_memories (user_id);
CREATE INDEX IF NOT EXISTS research_sessions_user_id_idx ON public.research_sessions (user_id);
CREATE INDEX IF NOT EXISTS research_rate_limits_user_id_idx ON public.research_rate_limits (user_id);
CREATE INDEX IF NOT EXISTS brain_memories_user_list_idx ON public.brain_memories (user_id, deleted_at, pinned, created_at DESC);
CREATE INDEX IF NOT EXISTS research_sessions_user_list_idx ON public.research_sessions (user_id, pinned, updated_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS brain_memories_user_source_url_active_key
  ON public.brain_memories (user_id, source_url)
  WHERE user_id IS NOT NULL AND source_url IS NOT NULL AND deleted_at IS NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.brain_memories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_sessions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.research_rate_limits TO authenticated;
GRANT ALL ON public.brain_memories TO service_role;
GRANT ALL ON public.research_sessions TO service_role;
GRANT ALL ON public.research_rate_limits TO service_role;

ALTER TABLE public.brain_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_rate_limits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own Brain memories"
  ON public.brain_memories FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users can create own Brain memories"
  ON public.brain_memories FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users can update own Brain memories"
  ON public.brain_memories FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users can delete permitted own Brain memories"
  ON public.brain_memories FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can read own research sessions"
  ON public.research_sessions FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users can create own research sessions"
  ON public.research_sessions FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users can update own research sessions"
  ON public.research_sessions FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users can delete own research sessions"
  ON public.research_sessions FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY "Users can read own research limits"
  ON public.research_rate_limits FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
CREATE POLICY "Users can create own research limits"
  ON public.research_rate_limits FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users can update own research limits"
  ON public.research_rate_limits FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users can delete own research limits"
  ON public.research_rate_limits FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.preview_owner_key_import(p_owner_key text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total_memories integer;
  total_sessions integer;
  claimable_memories integer;
  claimable_sessions integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_owner_key IS NULL OR length(p_owner_key) NOT BETWEEN 16 AND 64 OR p_owner_key !~ '^[a-zA-Z0-9-]+$' THEN
    RAISE EXCEPTION 'Invalid backup key';
  END IF;

  SELECT count(*)::integer,
         count(*) FILTER (WHERE user_id IS NULL)::integer
    INTO total_memories, claimable_memories
    FROM public.brain_memories
   WHERE owner_key = p_owner_key;
  SELECT count(*)::integer,
         count(*) FILTER (WHERE user_id IS NULL)::integer
    INTO total_sessions, claimable_sessions
    FROM public.research_sessions
   WHERE owner_key = p_owner_key;

  IF total_memories + total_sessions = 0 THEN
    RAISE EXCEPTION 'Unknown backup key';
  END IF;

  RETURN jsonb_build_object(
    'memories', claimable_memories,
    'researchSessions', claimable_sessions,
    'totalMemories', total_memories,
    'totalResearchSessions', total_sessions
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_owner_key_import(p_owner_key text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  claimed_memories integer;
  claimed_sessions integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  IF p_owner_key IS NULL OR length(p_owner_key) NOT BETWEEN 16 AND 64 OR p_owner_key !~ '^[a-zA-Z0-9-]+$' THEN
    RAISE EXCEPTION 'Invalid backup key';
  END IF;

  UPDATE public.brain_memories
     SET user_id = auth.uid()
   WHERE owner_key = p_owner_key
     AND user_id IS NULL;
  GET DIAGNOSTICS claimed_memories = ROW_COUNT;

  UPDATE public.research_sessions
     SET user_id = auth.uid()
   WHERE owner_key = p_owner_key
     AND user_id IS NULL;
  GET DIAGNOSTICS claimed_sessions = ROW_COUNT;

  RETURN jsonb_build_object(
    'memories', claimed_memories,
    'researchSessions', claimed_sessions
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.preview_owner_key_import(text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.claim_owner_key_import(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.preview_owner_key_import(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_owner_key_import(text) TO authenticated;

GRANT SELECT ON public.daily_brief_cache TO anon, authenticated;
GRANT SELECT ON public.ipo_sync_state TO anon, authenticated;
GRANT SELECT ON public.daily_brief_items TO anon, authenticated;
GRANT SELECT ON public.ipos TO anon, authenticated;

CREATE POLICY "Public can read saved Daily Brief categories"
  ON public.daily_brief_cache FOR SELECT TO anon
  USING (true);
CREATE POLICY "Public can read IPO sync status"
  ON public.ipo_sync_state FOR SELECT TO anon
  USING (true);