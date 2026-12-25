-- ============================================================================
-- Query tracking migration for an existing Coderspace database.
-- Run after 01_schema.sql has been applied (profiles, audit_logs and helpers).
-- ============================================================================

create extension if not exists pgcrypto;

create table if not exists public.student_queries (
  id            uuid primary key default gen_random_uuid(),
  tracking_id   text not null unique default ('QRY-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16))),
  student_id    uuid not null references public.profiles (id) on delete cascade,
  message       text not null check (length(trim(message)) between 5 and 4000),
  is_anonymous  boolean not null default false,
  status        text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  updated_by    uuid references public.profiles (id)
);

create index if not exists student_queries_owner_idx on public.student_queries (student_id, created_at desc);
alter table public.student_queries enable row level security;

drop trigger if exists student_queries_touch on public.student_queries;
create trigger student_queries_touch before update on public.student_queries
  for each row execute function public.tg_touch_updated_at();

drop policy if exists student_queries_read_own on public.student_queries;
create policy student_queries_read_own on public.student_queries for select to authenticated
  using (student_id = auth.uid());
drop policy if exists student_queries_insert_own on public.student_queries;
create policy student_queries_insert_own on public.student_queries for insert to authenticated
  with check (student_id = auth.uid() and status = 'open' and updated_by is null);

create or replace function public.fn_admin_student_queries()
returns table (
  query_id uuid,
  tracking_id text,
  message text,
  is_anonymous boolean,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  student_name text,
  student_email text
) language sql stable security definer set search_path = public, pg_temp as $$
  select q.id, q.tracking_id, q.message, q.is_anonymous, q.status, q.created_at, q.updated_at,
         case when q.is_anonymous then 'Anonymous' else p.full_name end,
         case when q.is_anonymous then null else p.email end
  from public.student_queries q
  left join public.profiles p on p.id = q.student_id
  where public.is_admin()
  order by q.created_at desc;
$$;

create or replace function public.fn_update_student_query_status(p_query uuid, p_status text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_query public.student_queries;
  v_before jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can update query status';
  end if;
  if p_status is null or p_status not in ('open', 'in_progress', 'resolved') then
    raise exception 'Invalid query status';
  end if;

  select * into v_query from public.student_queries where id = p_query for update;
  if not found then raise exception 'Query not found'; end if;
  if v_query.status = p_status then return v_query.status; end if;

  v_before := jsonb_build_object('status', v_query.status);
  update public.student_queries
     set status = p_status, updated_by = auth.uid()
   where id = p_query;

  insert into public.audit_logs (actor_id, actor_name, action, entity, entity_id, before, after)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()),
          'update_student_query_status', 'student_queries', v_query.tracking_id,
          v_before, jsonb_build_object('status', p_status));

  return p_status;
end;
$$;

grant select on public.student_queries to authenticated;
grant insert (student_id, message, is_anonymous) on public.student_queries to authenticated;
revoke all on function public.fn_admin_student_queries() from public, anon;
revoke all on function public.fn_update_student_query_status(uuid, text) from public, anon;
grant execute on function public.fn_admin_student_queries() to authenticated;
grant execute on function public.fn_update_student_query_status(uuid, text) to authenticated;
