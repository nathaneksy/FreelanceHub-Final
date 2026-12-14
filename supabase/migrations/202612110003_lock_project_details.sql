begin;

revoke update (client_id, name, description) on public.projects from authenticated;

commit;
