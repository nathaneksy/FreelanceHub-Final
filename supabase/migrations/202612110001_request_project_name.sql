create or replace function public.accept_freelancer_request(request uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.freelancer_requests;
  c uuid;
  project_name text;
begin
  if private.account_role() <> 'freelancer' or auth.uid() is null then
    return false;
  end if;

  update public.freelancer_requests
  set status = 'accepted', accepted_freelancer_id = auth.uid()
  where id = request and ready and status = 'pending'
    and (preferred_freelancer_id is null or preferred_freelancer_id = auth.uid())
  returning * into r;
  if not found then
    return false;
  end if;

  insert into public.clients(owner_id, user_id, name, email)
  select auth.uid(), p.id, p.name, u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.id = r.client_id
  on conflict (owner_id, user_id) do update set name = excluded.name
  returning id into c;

  if jsonb_typeof(r.brief->'projectName') = 'string' then
    project_name := nullif(btrim(r.brief->>'projectName'), '');
  end if;

  insert into public.projects(owner_id, client_id, request_id, name, description)
  values (
    auth.uid(), c, r.id,
    left(coalesce(project_name, r.brief->>'purpose'), 200),
    r.brief->>'purpose'
  );
  return true;
end;
$$;
