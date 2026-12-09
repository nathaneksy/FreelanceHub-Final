-- First migration for a NEW Supabase development project. No destructive resets.
begin;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 name text not null check(length(name) between 1 and 100),
 role text not null check(role in ('client','freelancer')),
 discoverable boolean not null default true,
 created_at timestamptz not null default now()
);
create function private.create_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.profiles(id,name,role) values(new.id,
  left(coalesce(nullif(trim(new.raw_user_meta_data->>'name'),''),'New member'),100),
  case when new.raw_user_meta_data->>'role'='freelancer' then 'freelancer' else 'client' end);
 return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.create_profile();
create function private.account_role() returns text language sql stable security definer set search_path='' as $$
 select role from public.profiles where id=auth.uid(); $$;
create function private.selectable_freelancer(who uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=who and role='freelancer' and discoverable); $$;

create table public.clients (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles,
 user_id uuid references public.profiles, name text not null check(length(trim(name)) between 1 and 200),
 email text not null check(length(email) <=254 and email like '%@%'), archived boolean not null default false,
 created_at timestamptz not null default now(), unique(id,owner_id), unique(owner_id,user_id)
);
create table public.freelancer_requests (
 id uuid primary key default gen_random_uuid(), client_id uuid not null references public.profiles,
 submission_id uuid not null, brief jsonb not null check(jsonb_typeof(brief)='object' and length(brief::text)<=20000 and coalesce(length(trim(brief->>'purpose')),0) between 1 and 3000 and coalesce(length(trim(brief->>'audience')),0) between 1 and 3000 and jsonb_typeof(brief->'purpose')='string' and jsonb_typeof(brief->'audience')='string'),
 preferred_freelancer_id uuid references public.profiles, accepted_freelancer_id uuid references public.profiles,
 status text not null default 'pending' check(status in ('pending','accepted')), ready boolean not null default false,
 style_guide jsonb check(style_guide is null or (jsonb_typeof(style_guide)='object' and length(style_guide::text)<=16000)),
 created_at timestamptz not null default now(), unique(client_id,submission_id),
 check((status='pending' and accepted_freelancer_id is null) or (status='accepted' and accepted_freelancer_id is not null))
);
create table public.projects (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles,
 client_id uuid not null, request_id uuid unique references public.freelancer_requests,
 name text not null check(length(trim(name)) between 1 and 200), description text not null default '' check(length(description)<=3000),
 status text not null default 'Planning' check(status in ('Planning','In progress','In review','Completed')),
 start_date date, deadline date, progress integer not null default 0 check(progress between 0 and 100),
 archived boolean not null default false, created_at timestamptz not null default now(),
 foreign key(client_id,owner_id) references public.clients(id,owner_id)
);
create table public.tasks (
 id uuid primary key default gen_random_uuid(), project_id uuid not null references public.projects on delete cascade,
 title text not null check(length(trim(title)) between 1 and 200), type text not null default 'Task' check(type in ('Task','Milestone')),
 due date, visible boolean not null default true, done boolean not null default false,
 created_at timestamptz not null default now()
);
create table public.messages (
 id uuid primary key default gen_random_uuid(),project_id uuid not null references public.projects on delete cascade,
 sender_id uuid not null default auth.uid() references public.profiles,
 content text not null check(length(trim(content)) between 1 and 2000),
 created_at timestamptz not null default now(), edited_at timestamptz
);
create table public.wireframes (
 id uuid primary key default gen_random_uuid(),request_id uuid not null references public.freelancer_requests on delete cascade,
 object_path text not null unique,name text not null check(length(name) between 1 and 255),created_at timestamptz not null default now()
);
create table public.client_invitations (
 id uuid primary key default gen_random_uuid(),client_id uuid not null references public.clients on delete cascade,
 token_hash text not null unique, expires_at timestamptz not null default now()+interval '7 days',consumed_at timestamptz
);
create index on public.clients(user_id);
create index on public.projects(owner_id);
create index on public.projects(client_id);
create index on public.tasks(project_id);
create index on public.messages(project_id);
create index on public.freelancer_requests(client_id);
create index on public.freelancer_requests(preferred_freelancer_id);
create index on public.freelancer_requests(accepted_freelancer_id);
create index on public.wireframes(request_id);

create function private.project_access(project uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.projects p join public.clients c on c.id=p.client_id
  where p.id=project and (p.owner_id=auth.uid() or c.user_id=auth.uid())); $$;
create function private.project_owner(project uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.projects where id=project and owner_id=auth.uid() and private.account_role()='freelancer'); $$;

alter table public.profiles enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.tasks enable row level security;
alter table public.messages enable row level security;
alter table public.freelancer_requests enable row level security;
alter table public.wireframes enable row level security;
alter table public.client_invitations enable row level security;
revoke all on public.profiles, public.clients, public.projects, public.tasks, public.messages, public.freelancer_requests, public.wireframes, public.client_invitations from anon,authenticated;
grant select on public.profiles,public.clients,public.projects,public.tasks,public.messages,public.freelancer_requests,public.wireframes to authenticated;
grant update(name,discoverable) on public.profiles to authenticated;
grant insert(owner_id,name,email) on public.clients to authenticated;
grant update(name,email,archived) on public.clients to authenticated;
grant insert(owner_id,client_id,name,description,status,start_date,deadline,progress) on public.projects to authenticated;
grant update(client_id,name,description,status,start_date,deadline,progress,archived) on public.projects to authenticated;
grant insert(project_id,title,type,due,visible) on public.tasks to authenticated;
grant update(title,type,due,visible,done),delete on public.tasks to authenticated;
grant insert(project_id,sender_id,content) on public.messages to authenticated;
grant update(content,edited_at),delete on public.messages to authenticated;
grant insert(client_id,submission_id,brief,preferred_freelancer_id) on public.freelancer_requests to authenticated;
grant update(ready) on public.freelancer_requests to authenticated;
grant insert(request_id,object_path,name) on public.wireframes to authenticated;

create policy profile_self_read on public.profiles for select to authenticated using(id=auth.uid());
create policy profile_self_edit on public.profiles for update to authenticated using(id=auth.uid()) with check(id=auth.uid());
create policy client_read on public.clients for select to authenticated using(owner_id=auth.uid() or user_id=auth.uid());
create policy client_create on public.clients for insert to authenticated with check(owner_id=auth.uid() and private.account_role()='freelancer');
create policy client_edit on public.clients for update to authenticated using(owner_id=auth.uid() and private.account_role()='freelancer') with check(owner_id=auth.uid());
create policy project_read on public.projects for select to authenticated using(private.project_access(id));
create policy project_create on public.projects for insert to authenticated with check(owner_id=auth.uid() and private.account_role()='freelancer' and exists(select 1 from public.clients where id=client_id and owner_id=auth.uid() and not archived));
create policy project_edit on public.projects for update to authenticated using(private.project_owner(id)) with check(owner_id=auth.uid());
create policy task_read on public.tasks for select to authenticated using(private.project_owner(project_id) or (visible and private.project_access(project_id)));
create policy task_create on public.tasks for insert to authenticated with check(private.project_owner(project_id));
create policy task_edit on public.tasks for update to authenticated using(private.project_owner(project_id)) with check(private.project_owner(project_id));
create policy task_delete on public.tasks for delete to authenticated using(private.project_owner(project_id));
create policy message_read on public.messages for select to authenticated using(private.project_access(project_id));
create policy message_create on public.messages for insert to authenticated with check(sender_id=auth.uid() and private.project_access(project_id));
create policy message_edit on public.messages for update to authenticated using(private.project_access(project_id) and (sender_id=auth.uid() or private.project_owner(project_id))) with check(private.project_access(project_id));
create policy message_delete on public.messages for delete to authenticated using(private.project_access(project_id) and (sender_id=auth.uid() or private.project_owner(project_id)));
create policy request_read on public.freelancer_requests for select to authenticated using(client_id=auth.uid() or accepted_freelancer_id=auth.uid());
create policy request_create on public.freelancer_requests for insert to authenticated with check(client_id=auth.uid() and private.account_role()='client' and (preferred_freelancer_id is null or private.selectable_freelancer(preferred_freelancer_id)));
create policy request_publish on public.freelancer_requests for update to authenticated using(client_id=auth.uid() and status='pending' and not ready) with check(client_id=auth.uid() and status='pending');
create policy wireframe_read on public.wireframes for select to authenticated using(exists(select 1 from public.freelancer_requests r where r.id=request_id and (r.client_id=auth.uid() or r.accepted_freelancer_id=auth.uid())));
create policy wireframe_create on public.wireframes for insert to authenticated with check(split_part(object_path,'/',1)=auth.uid()::text and exists(select 1 from public.freelancer_requests r where r.id=request_id and r.client_id=auth.uid() and r.status='pending' and not r.ready));

create function public.selectable_freelancers() returns table(id uuid,name text) language sql stable security definer set search_path='' as $$
 select id,name from public.profiles where role='freelancer' and discoverable order by name; $$;
create function public.freelancer_request_summaries() returns table(id uuid,status text,purpose text,audience text) language sql stable security definer set search_path='' as $$
 select r.id,r.status,r.brief->>'purpose',r.brief->>'audience' from public.freelancer_requests r
 where private.account_role()='freelancer' and ((r.ready and r.status='pending' and (r.preferred_freelancer_id is null or r.preferred_freelancer_id=auth.uid())) or r.accepted_freelancer_id=auth.uid()) order by r.created_at desc; $$;
create function public.accept_freelancer_request(request uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare r public.freelancer_requests; c uuid;
begin
 if private.account_role()<>'freelancer' or auth.uid() is null then return false; end if;
 update public.freelancer_requests set status='accepted',accepted_freelancer_id=auth.uid()
 where id=request and ready and status='pending' and (preferred_freelancer_id is null or preferred_freelancer_id=auth.uid()) returning * into r;
 if not found then return false; end if;
 insert into public.clients(owner_id,user_id,name,email)
 select auth.uid(),p.id,p.name,u.email from public.profiles p join auth.users u on u.id=p.id where p.id=r.client_id
 on conflict(owner_id,user_id) do update set name=excluded.name returning id into c;
 insert into public.projects(owner_id,client_id,request_id,name,description) values(auth.uid(),c,r.id,left(r.brief->>'purpose',200),r.brief->>'purpose');
 return true;
end; $$;
create function public.save_request_style_guide(request uuid,guide jsonb) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if private.account_role()<>'client' or auth.uid() is null then return false; end if;
 update public.freelancer_requests set style_guide=guide where id=request and client_id=auth.uid() and status='accepted';
 return found;
end; $$;
create function public.create_client_invitation(client uuid) returns text language plpgsql security definer set search_path='' as $$
declare token text;
begin
 if not exists(select 1 from public.clients where id=client and owner_id=auth.uid() and not archived and user_id is null) or private.account_role()<>'freelancer' then raise exception 'Client unavailable'; end if;
 token:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 delete from public.client_invitations where client_id=client and consumed_at is null;
 insert into public.client_invitations(client_id,token_hash) values(client,encode(sha256(convert_to(token,'utf8')),'hex'));
 return token;
end; $$;
create function public.claim_client_invitation(token text) returns boolean language plpgsql security definer set search_path='' as $$
declare invitation public.client_invitations;
begin
 if auth.uid() is null or private.account_role()<>'client' then return false; end if;
 select * into invitation from public.client_invitations where token_hash=encode(sha256(convert_to(token,'utf8')),'hex') and consumed_at is null and expires_at>now() for update;
 if not found then return false; end if;
 update public.clients c set user_id=auth.uid() from auth.users u where c.id=invitation.client_id and not c.archived and c.user_id is null and u.id=auth.uid() and lower(c.email)=lower(u.email);
 if not found then return false; end if;
 update public.client_invitations set consumed_at=now() where id=invitation.id;
 return true;
end; $$;
revoke all on all functions in schema private from public;
grant execute on function private.account_role(),private.selectable_freelancer(uuid),private.project_access(uuid),private.project_owner(uuid) to authenticated;
revoke all on function public.selectable_freelancers(),public.freelancer_request_summaries(),public.accept_freelancer_request(uuid),public.save_request_style_guide(uuid,jsonb),public.create_client_invitation(uuid),public.claim_client_invitation(text) from public;
grant execute on function public.selectable_freelancers() to anon,authenticated;
grant execute on function public.freelancer_request_summaries(),public.accept_freelancer_request(uuid),public.save_request_style_guide(uuid,jsonb),public.create_client_invitation(uuid),public.claim_client_invitation(text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('wireframes','wireframes',false,768000,array['image/png','image/jpeg','image/webp']);
create policy wireframe_upload on storage.objects for insert to authenticated with check(bucket_id='wireframes' and (storage.foldername(name))[1]=auth.uid()::text and private.account_role()='client');
create policy wireframe_object_read on storage.objects for select to authenticated using(bucket_id='wireframes' and ((storage.foldername(name))[1]=auth.uid()::text or exists(select 1 from public.wireframes w join public.freelancer_requests r on r.id=w.request_id where w.object_path=storage.objects.name and r.accepted_freelancer_id=auth.uid())));
create policy wireframe_object_delete on storage.objects for delete to authenticated using(bucket_id='wireframes' and (storage.foldername(name))[1]=auth.uid()::text);
commit;
