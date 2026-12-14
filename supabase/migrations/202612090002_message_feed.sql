begin;
-- Names are shared only inside projects the caller can access, never emails.
create function public.project_message_feed(project uuid)
returns table(id uuid,project_id uuid,sender_id uuid,content text,created timestamptz,edited_at timestamptz,sender text)
language sql stable security definer set search_path='' as $$
 select m.id,m.project_id,m.sender_id,m.content,m.created_at,m.edited_at,p.name
 from public.messages m join public.profiles p on p.id=m.sender_id
 where m.project_id=project and private.project_access(project) order by m.created_at,m.id; $$;
revoke all on function public.project_message_feed(uuid) from public;
grant execute on function public.project_message_feed(uuid) to authenticated;
commit;
