begin;

create function private.can_view_freelancer_proposal(r public.freelancer_requests)
returns boolean
language sql stable
set search_path = ''
as $$
  select r.ready and (
    (r.status = 'pending' and
      (r.preferred_freelancer_id is null or r.preferred_freelancer_id = auth.uid()))
    or (r.status = 'accepted' and r.accepted_freelancer_id = auth.uid())
  );
$$;

create function private.freelancer_proposals()
returns table (
  id uuid, status text, project_name text, client_name text,
  preferred_freelancer_name text, brief jsonb, wireframe_images jsonb
)
language sql stable security definer
set search_path = ''
as $$
  select r.id, r.status,
    left(coalesce(
      case when jsonb_typeof(r.brief->'projectName') = 'string'
        then nullif(btrim(r.brief->>'projectName'), '') end,
      r.brief->>'purpose'
    ), 200),
    client.name, preferred.name,
    jsonb_build_object(
      'purpose', r.brief->>'purpose',
      'audience', r.brief->>'audience',
      'personas', r.brief->>'personas',
      'sitemap', r.brief->>'sitemap',
      'wireframes', r.brief->>'wireframes'
    ),
    coalesce((
      select jsonb_agg(
        jsonb_build_object('id', w.id, 'name', w.name, 'object_path', w.object_path)
        order by w.object_path
      )
      from public.wireframes w
      where w.request_id = r.id
    ), '[]'::jsonb)
  from public.freelancer_requests r
  join public.profiles client on client.id = r.client_id
  left join public.profiles preferred on preferred.id = r.preferred_freelancer_id
  where (select private.account_role()) = 'freelancer'
    and private.can_view_freelancer_proposal(r)
  order by r.created_at desc, r.id;
$$;

create function public.freelancer_proposals()
returns table (
  id uuid, status text, project_name text, client_name text,
  preferred_freelancer_name text, brief jsonb, wireframe_images jsonb
)
language sql stable security invoker
set search_path = ''
as $$
  select * from private.freelancer_proposals();
$$;

create function private.can_read_proposal_wireframe(object_name text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select private.account_role() = 'freelancer' and exists (
    select 1
    from public.wireframes w
    join public.freelancer_requests r on r.id = w.request_id
    where w.object_path = object_name
      and private.can_view_freelancer_proposal(r)
  );
$$;

revoke all on function private.can_view_freelancer_proposal(public.freelancer_requests),
  private.freelancer_proposals(), public.freelancer_proposals(),
  private.can_read_proposal_wireframe(text) from public, anon, authenticated;
grant execute on function private.freelancer_proposals(), public.freelancer_proposals(),
  private.can_read_proposal_wireframe(text) to authenticated;

create policy proposal_wireframe_read on storage.objects
  for select to authenticated
  using (bucket_id = 'wireframes' and private.can_read_proposal_wireframe(name));

commit;
