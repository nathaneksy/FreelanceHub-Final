-- RETURNING checks SELECT policies before a STABLE lookup can see the inserted row.
-- Evaluate ownership against the row itself; retain linked-client access checks.
begin;
alter policy project_read on public.projects
  using (owner_id = auth.uid() or private.project_access(id));
commit;
