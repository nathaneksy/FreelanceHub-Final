-- Read-only readiness check. Run against the same project as SUPABASE_URL.
-- Does not return account details, proposal content, images, or credentials.
select
  to_regprocedure('public.freelancer_proposals()') is not null as proposal_rpc_exists,
  coalesce(has_function_privilege('authenticated', to_regprocedure('public.freelancer_proposals()'), 'execute'), false) as authenticated_can_review,
  not coalesce(has_function_privilege('anon', to_regprocedure('public.freelancer_proposals()'), 'execute'), true) as anonymous_review_denied,
  exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'proposal_wireframe_read'
  ) as private_wireframe_policy_exists,
  coalesce(position('budgetRange' in pg_get_functiondef(to_regprocedure('private.freelancer_proposals()'))) > 0, false) as extended_brief_fields_available,
  coalesce(position('projectName' in pg_get_functiondef(to_regprocedure('public.accept_freelancer_request(uuid)'))) > 0, false) as acceptance_preserves_project_name;
