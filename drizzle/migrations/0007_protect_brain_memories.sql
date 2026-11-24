ALTER TABLE public.brain_memories ADD COLUMN deleted_at timestamptz;
CREATE FUNCTION public.guard_brain_memory_delete() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.deleted_at IS NULL AND OLD.status <> 'suggested' THEN
    RAISE EXCEPTION 'Move this memory to Trash before deleting forever' USING ERRCODE = '23514';
  END IF;
  RETURN OLD;
END;
$$;
CREATE TRIGGER brain_memories_delete_guard BEFORE DELETE ON public.brain_memories FOR EACH ROW EXECUTE FUNCTION public.guard_brain_memory_delete();
CREATE FUNCTION public.guard_brain_memory_truncate() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Brain memories cannot be truncated' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER brain_memories_truncate_guard BEFORE TRUNCATE ON public.brain_memories FOR EACH STATEMENT EXECUTE FUNCTION public.guard_brain_memory_truncate();