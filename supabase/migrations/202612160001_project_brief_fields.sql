begin;

create or replace function private.freelancer_proposals()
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
      'scope', r.brief->>'scope',
      'budgetRange', r.brief->>'budgetRange',
      'timeline', r.brief->>'timeline',
      'referenceLinks', r.brief->>'referenceLinks',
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

notify pgrst, 'reload schema';

commit;
