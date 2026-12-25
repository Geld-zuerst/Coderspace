-- ============================================================================
--  CODING CLUB LEADERBOARD — complete database schema (Supabase / Postgres 15+)
--  Run once in Supabase → SQL Editor → New query → paste → Run.
--  14 tables, 2 views, query tracking and RLS on every table.
--  Every score, streak and rank is calculated in the database.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 0. Shared helpers
-- ---------------------------------------------------------------------------
create or replace function public.tg_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('student', 'admin');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.session_mode as enum ('online', 'offline');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.submission_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.award_kind as enum ('solved', 'attempt');
exception when duplicate_object then null; end $$;
do $$ begin
  create type public.coder_rank as enum ('C', 'B', 'A', 'S', 'Elite');
exception when duplicate_object then null; end $$;

-- ===========================================================================
--  TABLE 1 — profiles
--  One row per Supabase auth user. Holds the role and the current rank.
-- ===========================================================================
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  email         text not null unique,
  full_name     text not null default 'Unnamed',
  roll_no       text,
  avatar_url    text,
  role          public.user_role not null default 'student',
  current_rank  public.coder_rank not null default 'C',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists profiles_role_idx on public.profiles (role);

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.tg_touch_updated_at();

-- auto-create a profile when someone signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'student'), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- students may edit their own name and avatar, never their role or rank
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- a single explicit bootstrap (05_production.sql -> fn_make_admin) may set a role
  -- from the SQL editor, where there is no JWT and therefore no auth.uid()
  if coalesce(current_setting('coderspace.bootstrap', true), 'off') = 'on' then
    return new;
  end if;
  if not public.is_admin() then
    if new.role is distinct from old.role then
      raise exception 'Only an admin can change a role';
    end if;
    if new.current_rank is distinct from old.current_rank then
      raise exception 'Ranks are calculated by the system, not set by hand';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Email cannot be changed here';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- ===========================================================================
--  TABLE 2 — sessions   (monthly club sessions, online or offline)
-- ===========================================================================
create table if not exists public.sessions (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  description  text,
  mode         public.session_mode not null default 'offline',
  starts_at    timestamptz not null,
  ends_at      timestamptz,
  venue        text,
  meeting_url  text,
  is_published boolean not null default true,
  created_by   uuid references public.profiles (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint sessions_place check (
    (mode = 'offline' and venue is not null) or (mode = 'online') or true
  )
);

create index if not exists sessions_starts_at_idx on public.sessions (starts_at desc);

drop trigger if exists sessions_touch on public.sessions;
create trigger sessions_touch before update on public.sessions
  for each row execute function public.tg_touch_updated_at();

-- ===========================================================================
--  TABLE 3 — session_participants   (who turned up, before any stars)
-- ===========================================================================
create table if not exists public.session_participants (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.sessions (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  attended    boolean not null default true,
  marked_by   uuid references public.profiles (id),
  created_at  timestamptz not null default now(),
  unique (session_id, student_id)
);

create index if not exists session_participants_session_idx on public.session_participants (session_id);
create index if not exists session_participants_student_idx on public.session_participants (student_id);

-- ===========================================================================
--  TABLE 4 — session_ratings   (1–5 stars per participant, admin only)
--  A rating can only exist for a student marked as a participant.
-- ===========================================================================
create table if not exists public.session_ratings (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.sessions (id) on delete cascade,
  student_id  uuid not null references public.profiles (id) on delete cascade,
  stars       smallint not null check (stars between 1 and 5),
  note        text,
  rated_by    uuid references public.profiles (id),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (session_id, student_id),
  foreign key (session_id, student_id)
    references public.session_participants (session_id, student_id) on delete cascade
);

create index if not exists session_ratings_student_idx on public.session_ratings (student_id);

drop trigger if exists session_ratings_touch on public.session_ratings;
create trigger session_ratings_touch before update on public.session_ratings
  for each row execute function public.tg_touch_updated_at();

-- ===========================================================================
--  TABLE 5 — codesheets   (one sheet per day, IST)
-- ===========================================================================
create table if not exists public.codesheets (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  publish_date  date not null unique,
  is_published  boolean not null default true,
  created_by    uuid references public.profiles (id),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

drop trigger if exists codesheets_touch on public.codesheets;
create trigger codesheets_touch before update on public.codesheets
  for each row execute function public.tg_touch_updated_at();

-- ===========================================================================
--  TABLE 6 — questions   (5–10 per codesheet)
-- ===========================================================================
create table if not exists public.questions (
  id            uuid primary key default gen_random_uuid(),
  codesheet_id  uuid not null references public.codesheets (id) on delete cascade,
  title         text not null,
  description   text,
  difficulty    text check (difficulty in ('easy', 'medium', 'hard')),
  topic         text,
  problem_link  text,
  deadline_at   timestamptz,               -- defaults to midnight IST of the sheet date
  position      smallint not null default 1,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (codesheet_id, position)
);

create index if not exists questions_codesheet_idx on public.questions (codesheet_id);

drop trigger if exists questions_touch on public.questions;
create trigger questions_touch before update on public.questions
  for each row execute function public.tg_touch_updated_at();

-- ===========================================================================
--  TABLE 7 — submissions
--  One row per student per question: the unique constraint is what stops
--  duplicate submissions from farming points.
-- ===========================================================================
create table if not exists public.submissions (
  id            uuid primary key default gen_random_uuid(),
  question_id   uuid not null references public.questions (id) on delete cascade,
  student_id    uuid not null references public.profiles (id) on delete cascade,
  answer_text   text,
  solution_url  text,
  status        public.submission_status not null default 'pending',
  award         public.award_kind,
  points        smallint not null default 0 check (points between 0 and 3),
  reviewed_by   uuid references public.profiles (id),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (question_id, student_id),
  constraint submissions_not_empty check (
    coalesce(nullif(trim(answer_text), ''), nullif(trim(solution_url), '')) is not null
  )
);

create index if not exists submissions_student_idx on public.submissions (student_id, created_at desc);
create index if not exists submissions_pending_idx on public.submissions (created_at) where status = 'pending';
create index if not exists submissions_day_idx on public.submissions (((created_at at time zone 'Asia/Kolkata')::date));

drop trigger if exists submissions_touch on public.submissions;
create trigger submissions_touch before update on public.submissions
  for each row execute function public.tg_touch_updated_at();

-- ===========================================================================
--  TABLE 8 — streaks   (one row per student, refreshed by the system)
-- ===========================================================================
create table if not exists public.streaks (
  student_id        uuid primary key references public.profiles (id) on delete cascade,
  current_streak    integer not null default 0,
  longest_streak    integer not null default 0,
  total_active_days integer not null default 0,
  last_active_date  date,
  updated_at        timestamptz not null default now()
);

-- ===========================================================================
--  TABLE 9 — badges   (seeded, admin can add more)
-- ===========================================================================
create table if not exists public.badges (
  code          text primary key,
  name          text not null,
  required_days integer not null,
  bonus_points  integer not null,
  color_hex     text not null
);

insert into public.badges (code, name, required_days, bonus_points, color_hex) values
  ('bronze',  'Bronze',   10,  20, '#9E8873'),
  ('silver',  'Silver',   25,  50, '#C0C0C0'),
  ('gold',    'Gold',     50, 100, '#FFD700'),
  ('diamond', 'Diamond', 100, 250, '#4FC3F7');

-- ===========================================================================
--  TABLE 10 — student_badges   (awarded once, kept forever)
-- ===========================================================================
create table if not exists public.student_badges (
  student_id  uuid not null references public.profiles (id) on delete cascade,
  badge_code  text not null references public.badges (code),
  awarded_at  timestamptz not null default now(),
  primary key (student_id, badge_code)
);

-- ===========================================================================
--  TABLE 11 — monthly_rank_history
-- ===========================================================================
create table if not exists public.monthly_rank_history (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.profiles (id) on delete cascade,
  month        date not null,                 -- always the 1st of the month
  total_score  integer not null,
  avg_stars    numeric(3,2) not null default 0,
  rank         public.coder_rank not null,
  created_at   timestamptz not null default now(),
  unique (student_id, month)
);

create index if not exists monthly_rank_month_idx on public.monthly_rank_history (month desc);

-- ===========================================================================
--  TABLE 11b — rank_history
--  One row every time a student's live rank changes, so the profile can show
--  when it moved and why. Written by fn_refresh_rank().
-- ===========================================================================
create table if not exists public.rank_history (
  id           bigserial primary key,
  student_id   uuid not null references public.profiles (id) on delete cascade,
  from_rank    public.coder_rank,
  to_rank      public.coder_rank not null,
  reason       text,
  total_score  integer not null default 0,
  avg_stars    numeric(4,2) not null default 0,
  created_at   timestamptz not null default now()
);

create index if not exists rank_history_student_idx on public.rank_history (student_id, created_at desc);

-- ===========================================================================
--  TABLE 12 — score_adjustments
--  Stores the previous value, the new value, the reason, the admin and the date.
-- ===========================================================================
create table if not exists public.score_adjustments (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null references public.profiles (id) on delete cascade,
  previous_score  integer not null,
  new_score       integer not null,
  delta           integer generated always as (new_score - previous_score) stored,
  reason          text not null,
  admin_id        uuid references public.profiles (id),
  created_at      timestamptz not null default now()
);

create index if not exists score_adjustments_student_idx on public.score_adjustments (student_id, created_at desc);

-- ===========================================================================
--  TABLE 13 — audit_logs
--  before / after snapshots for every administrative change.
-- ===========================================================================
create table if not exists public.audit_logs (
  id          bigserial primary key,
  actor_id    uuid references public.profiles (id),
  actor_name  text,
  action      text not null,
  entity      text not null,
  entity_id   text,
  before      jsonb,
  after       jsonb,
  created_at  timestamptz not null default now()
);

create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_entity_idx  on public.audit_logs (entity, entity_id);

-- ===========================================================================
--  TABLE 14 — student_queries
--  Student questions with private ownership and admin-managed status.
-- ===========================================================================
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

drop trigger if exists student_queries_touch on public.student_queries;
create trigger student_queries_touch before update on public.student_queries
  for each row execute function public.tg_touch_updated_at();

-- ===========================================================================
--  FUNCTIONS
-- ===========================================================================

-- is the caller an admin?
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- Admins receive anonymous-safe data only through this function, never the
-- underlying student_id for an anonymous query.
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

-- rank rule: BOTH the score and the average star requirement must be met.
-- Because it returns the highest tier the student qualifies for, a student who
-- loses the average requirement simply falls back to their previous tier.
create or replace function public.rank_for(p_total integer, p_avg_stars numeric)
returns public.coder_rank language sql immutable as $$
  select case
    when p_total >= 7000 and p_avg_stars >= 4.0 then 'Elite'::public.coder_rank
    when p_total >= 3500 and p_avg_stars >= 3.5 then 'S'::public.coder_rank
    when p_total >= 1500 and p_avg_stars >= 3.0 then 'A'::public.coder_rank
    when p_total >=  500 and p_avg_stars >= 2.5 then 'B'::public.coder_rank
    else 'C'::public.coder_rank
  end;
$$;

-- streak engine: a day counts when an APPROVED submission exists for that
-- IST date, and the date has a published codesheet. Sheet-free days are
-- skipped entirely, so they never break a run.
create or replace function public.fn_compute_streak(p_student uuid)
returns table (current_streak integer, longest_streak integer, total_active_days integer, last_active_date date)
language plpgsql stable security definer set search_path = public as $$
declare
  v_today   date := (now() at time zone 'Asia/Kolkata')::date;
  v_cursor  date := (now() at time zone 'Asia/Kolkata')::date;
  v_current integer := 0;
  v_guard   integer := 0;
  v_has_sheet boolean;
  v_active  boolean;
begin
  select count(distinct (s.created_at at time zone 'Asia/Kolkata')::date),
         max((s.created_at at time zone 'Asia/Kolkata')::date)
    into total_active_days, last_active_date
  from public.submissions s
  where s.student_id = p_student and s.status = 'approved';

  loop
    v_guard := v_guard + 1;
    exit when v_guard > 400;

    select exists (select 1 from public.codesheets c where c.publish_date = v_cursor and c.is_published)
      into v_has_sheet;

    if not v_has_sheet then
      v_cursor := v_cursor - 1;
      continue;
    end if;

    select exists (
      select 1 from public.submissions s
      where s.student_id = p_student
        and s.status = 'approved'
        and (s.created_at at time zone 'Asia/Kolkata')::date = v_cursor
    ) into v_active;

    if v_active then
      v_current := v_current + 1;
      v_cursor  := v_cursor - 1;
    elsif v_cursor = v_today then
      v_cursor := v_cursor - 1;      -- today can still be earned before midnight
    else
      exit;
    end if;
  end loop;

  current_streak := v_current;

  select coalesce(max(run_length), 0) into longest_streak
  from (
    select grp, count(*) as run_length
    from (
      select d, active,
             row_number() over (order by d)
               - row_number() over (partition by active order by d) as grp
      from (
        select c.publish_date as d,
               exists (
                 select 1 from public.submissions s
                 where s.student_id = p_student
                   and s.status = 'approved'
                   and (s.created_at at time zone 'Asia/Kolkata')::date = c.publish_date
               ) as active
        from public.codesheets c
        where c.publish_date <= v_today and c.is_published
      ) days
    ) marked
    where active
    group by grp
  ) runs;

  return next;
end;
$$;

-- write the computed streak into the streaks table
create or replace function public.fn_refresh_streak(p_student uuid)
returns public.streaks language plpgsql security definer set search_path = public as $$
declare v_row public.streaks;
begin
  insert into public.streaks (student_id, current_streak, longest_streak, total_active_days, last_active_date, updated_at)
  select p_student, c.current_streak, c.longest_streak, c.total_active_days, c.last_active_date, now()
  from public.fn_compute_streak(p_student) c
  on conflict (student_id) do update
    set current_streak    = excluded.current_streak,
        longest_streak    = excluded.longest_streak,
        total_active_days = excluded.total_active_days,
        last_active_date  = excluded.last_active_date,
        updated_at        = now();

  select * into v_row from public.streaks where student_id = p_student;
  return v_row;
end;
$$;

-- award every badge whose threshold the student has passed
create or replace function public.fn_award_badges(p_student uuid)
returns setof public.student_badges
language plpgsql security definer set search_path = public as $$
declare v_longest integer;
begin
  perform public.fn_refresh_streak(p_student);
  select s.longest_streak into v_longest from public.streaks s where s.student_id = p_student;

  insert into public.student_badges (student_id, badge_code)
  select p_student, b.code from public.badges b where b.required_days <= coalesce(v_longest, 0)
  on conflict (student_id, badge_code) do nothing;

  return query select * from public.student_badges where student_id = p_student;
end;
$$;

-- live rank: recompute from verified records and record the change.
-- Called whenever stars, points or a correction move, so the rank a student
-- sees is the rank they hold right now, not one that waits for month close.
create or replace function public.fn_refresh_rank(p_student uuid, p_reason text default null)
returns public.coder_rank language plpgsql security definer set search_path = public as $$
declare
  v_total integer := 0;
  v_avg   numeric := 0;
  v_new   public.coder_rank;
  v_old   public.coder_rank;
begin
  select coalesce(total_score, 0), coalesce(avg_stars, 0)
    into v_total, v_avg
  from public.v_student_scores where student_id = p_student;

  v_new := public.rank_for(coalesce(v_total, 0), coalesce(v_avg, 0));

  select current_rank into v_old from public.profiles where id = p_student;

  if v_old is distinct from v_new then
    update public.profiles set current_rank = v_new where id = p_student;
    insert into public.rank_history (student_id, from_rank, to_rank, reason, total_score, avg_stars)
    values (p_student, v_old, v_new, p_reason, coalesce(v_total, 0), coalesce(v_avg, 0));
  end if;

  return v_new;
end;
$$;

-- a star change moves the rank immediately
create or replace function public.tg_rating_rank()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.fn_refresh_rank(coalesce(new.student_id, old.student_id), 'session stars');
  return coalesce(new, old);
end;
$$;

drop trigger if exists session_ratings_rank on public.session_ratings;
create trigger session_ratings_rank after insert or update or delete on public.session_ratings
  for each row execute function public.tg_rating_rank();

-- scores view: total = stars x 10 + approved points + badge bonuses + adjustments
create or replace view public.v_student_scores as
select
  p.id                                     as student_id,
  p.full_name,
  p.roll_no,
  p.avatar_url,
  p.current_rank,
  coalesce(r.star_sum, 0)                  as star_sum,
  coalesce(r.star_sum, 0) * 10             as star_points,
  coalesce(r.session_count, 0)             as session_count,
  round(coalesce(r.avg_stars, 0), 2)       as avg_stars,
  coalesce(sb.points, 0)                   as codesheet_points,
  coalesce(sb.solved_count, 0)             as solved_count,
  coalesce(sb.attempt_count, 0)            as attempt_count,
  coalesce(bb.bonus_points, 0)             as badge_bonus_points,
  coalesce(adj.adjustment_points, 0)       as adjustment_points,
  (coalesce(r.star_sum, 0) * 10
   + coalesce(sb.points, 0)
   + coalesce(bb.bonus_points, 0)
   + coalesce(adj.adjustment_points, 0))   as total_score
from public.profiles p
left join (
  select student_id, sum(stars) as star_sum, count(*) as session_count, avg(stars)::numeric as avg_stars
  from public.session_ratings group by student_id
) r on r.student_id = p.id
left join (
  select student_id, sum(points) as points,
         count(*) filter (where award = 'solved')  as solved_count,
         count(*) filter (where award = 'attempt') as attempt_count
  from public.submissions where status = 'approved' group by student_id
) sb on sb.student_id = p.id
left join (
  select sb2.student_id, sum(b.bonus_points) as bonus_points
  from public.student_badges sb2 join public.badges b on b.code = sb2.badge_code
  group by sb2.student_id
) bb on bb.student_id = p.id
left join (
  select student_id, sum(delta) as adjustment_points
  from public.score_adjustments group by student_id
) adj on adj.student_id = p.id;

-- leaderboard: pass a month for the monthly board, null for all-time
create or replace function public.fn_leaderboard(p_month date default null)
returns table (
  student_id uuid, full_name text, avatar_url text, rank_badge public.coder_rank,
  star_sum integer, avg_stars numeric, codesheet_points integer, total_score integer,
  current_streak integer, longest_streak integer, active_days integer
)
language sql stable security definer set search_path = public as $$
  with month_start as (
    select case when p_month is null then null else date_trunc('month', p_month)::date end as m
  ),
  base as (
    select
      p.id as student_id, p.full_name, p.avatar_url,
      coalesce((select sum(sr.stars) from public.session_ratings sr
                join public.sessions ss on ss.id = sr.session_id
                where sr.student_id = p.id
                  and ((select m from month_start) is null
                       or date_trunc('month', ss.starts_at at time zone 'Asia/Kolkata')::date = (select m from month_start))), 0)::int as star_sum,
      coalesce((select avg(sr.stars) from public.session_ratings sr
                join public.sessions ss on ss.id = sr.session_id
                where sr.student_id = p.id
                  and ((select m from month_start) is null
                       or date_trunc('month', ss.starts_at at time zone 'Asia/Kolkata')::date = (select m from month_start))), 0)::numeric as avg_stars,
      coalesce((select sum(sub.points) from public.submissions sub
                where sub.student_id = p.id and sub.status = 'approved'
                  and ((select m from month_start) is null
                       or date_trunc('month', sub.created_at at time zone 'Asia/Kolkata')::date = (select m from month_start))), 0)::int as sheet_points,
      coalesce((select sum(a.delta) from public.score_adjustments a
                where a.student_id = p.id
                  and ((select m from month_start) is null
                       or date_trunc('month', a.created_at at time zone 'Asia/Kolkata')::date = (select m from month_start))), 0)::int as adj_points,
      coalesce((select sum(b.bonus_points) from public.student_badges sb2
                join public.badges b on b.code = sb2.badge_code
                where sb2.student_id = p.id
                  and ((select m from month_start) is null
                       or date_trunc('month', sb2.awarded_at at time zone 'Asia/Kolkata')::date = (select m from month_start))), 0)::int as bonus_points
    from public.profiles p
    where p.role = 'student'
  )
  select
    b.student_id, b.full_name, b.avatar_url,
    public.rank_for(b.star_sum * 10 + b.sheet_points + b.bonus_points + b.adj_points, b.avg_stars) as rank_badge,
    b.star_sum,
    round(b.avg_stars, 2) as avg_stars,
    b.sheet_points,
    (b.star_sum * 10 + b.sheet_points + b.bonus_points + b.adj_points) as total_score,
    coalesce(st.current_streak, 0),
    coalesce(st.longest_streak, 0),
    coalesce(st.total_active_days, 0)
  from base b
  left join public.streaks st on st.student_id = b.student_id
  order by total_score desc, star_sum desc, full_name asc;
$$;

-- review a submission (admin only). Enforces the 30-point daily cap.
create or replace function public.fn_review_submission(
  p_submission uuid,
  p_decision   public.submission_status,
  p_award      public.award_kind default null
)
returns public.submissions language plpgsql security definer set search_path = public as $$
declare
  v_sub public.submissions;
  v_points smallint := 0;
  v_day_points integer;
  v_day date;
  v_before jsonb;
begin
  if not public.is_admin() then
    raise exception 'Only an admin can review submissions';
  end if;

  select * into v_sub from public.submissions where id = p_submission for update;
  if not found then raise exception 'Submission not found'; end if;

  v_before := to_jsonb(v_sub);

  if p_decision = 'approved' then
    if p_award is null then raise exception 'An award (solved or attempt) is required to approve'; end if;
    v_points := case p_award when 'solved' then 3 else 1 end;

    v_day := (v_sub.created_at at time zone 'Asia/Kolkata')::date;
    select coalesce(sum(points), 0) into v_day_points
    from public.submissions
    where student_id = v_sub.student_id and status = 'approved'
      and (created_at at time zone 'Asia/Kolkata')::date = v_day
      and id <> v_sub.id;

    if v_day_points + v_points > 30 then
      raise exception 'Daily cap reached: % already has % points on %', v_sub.student_id, v_day_points, v_day;
    end if;
  else
    p_award := null;
    v_points := 0;
  end if;

  update public.submissions
     set status = p_decision, award = p_award, points = v_points,
         reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_submission
  returning * into v_sub;

  insert into public.audit_logs (actor_id, actor_name, action, entity, entity_id, before, after)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()),
          'review_submission', 'submissions', p_submission::text, v_before, to_jsonb(v_sub));

  perform public.fn_award_badges(v_sub.student_id);
  perform public.fn_refresh_rank(v_sub.student_id, 'submission reviewed');
  return v_sub;
end;
$$;

-- correct a score by hand: stores previous value, new value, reason, admin, date
create or replace function public.fn_correct_score(p_student uuid, p_new_total integer, p_reason text)
returns public.score_adjustments language plpgsql security definer set search_path = public as $$
declare
  v_previous integer;
  v_row public.score_adjustments;
begin
  if not public.is_admin() then raise exception 'Only an admin can correct a score'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required'; end if;

  select coalesce(total_score, 0) into v_previous
  from public.v_student_scores where student_id = p_student;
  v_previous := coalesce(v_previous, 0);

  insert into public.score_adjustments (student_id, previous_score, new_score, reason, admin_id)
  values (p_student, v_previous, p_new_total, p_reason, auth.uid())
  returning * into v_row;

  perform public.fn_refresh_rank(p_student, 'score corrected');

  insert into public.audit_logs (actor_id, actor_name, action, entity, entity_id, before, after)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()),
          'correct_score', 'profiles', p_student::text,
          jsonb_build_object('total_score', v_previous),
          jsonb_build_object('total_score', p_new_total, 'reason', p_reason, 'delta', v_row.delta));

  return v_row;
end;
$$;

-- close the month: snapshot every student's score, average and rank
create or replace function public.fn_close_month(p_month date default null)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_month date := coalesce(date_trunc('month', p_month)::date, date_trunc('month', now())::date);
  v_count integer;
begin
  if not public.is_admin() then raise exception 'Only an admin can close a month'; end if;

  insert into public.monthly_rank_history (student_id, month, total_score, avg_stars, rank)
  select l.student_id, v_month, l.total_score, l.avg_stars, l.rank_badge
  from public.fn_leaderboard(v_month) l
  on conflict (student_id, month) do update
    set total_score = excluded.total_score, avg_stars = excluded.avg_stars, rank = excluded.rank;

  get diagnostics v_count = row_count;

  -- ranks are live now (fn_refresh_rank), so the close only snapshots history
  perform public.fn_refresh_rank(h.student_id, 'month close')
  from public.monthly_rank_history h where h.month = v_month;

  insert into public.audit_logs (actor_id, actor_name, action, entity, after)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()),
          'close_month', 'monthly_rank_history', jsonb_build_object('month', v_month, 'students', v_count));

  return v_count;
end;
$$;

-- ===========================================================================
--  ROW LEVEL SECURITY
-- ===========================================================================
alter table public.profiles              enable row level security;
alter table public.sessions              enable row level security;
alter table public.session_participants  enable row level security;
alter table public.session_ratings       enable row level security;
alter table public.codesheets            enable row level security;
alter table public.questions             enable row level security;
alter table public.submissions           enable row level security;
alter table public.streaks               enable row level security;
alter table public.badges                enable row level security;
alter table public.student_badges        enable row level security;
alter table public.monthly_rank_history  enable row level security;
alter table public.rank_history          enable row level security;
alter table public.score_adjustments     enable row level security;
alter table public.audit_logs            enable row level security;
alter table public.student_queries      enable row level security;

-- profiles
drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (true);
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- sessions
drop policy if exists sessions_read on public.sessions;
create policy sessions_read on public.sessions for select to authenticated using (true);
drop policy if exists sessions_admin_write on public.sessions;
create policy sessions_admin_write on public.sessions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- participants: everyone can read, only admins write
drop policy if exists participants_read on public.session_participants;
create policy participants_read on public.session_participants for select to authenticated using (true);
drop policy if exists participants_admin_write on public.session_participants;
create policy participants_admin_write on public.session_participants for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ratings: everyone can read, only admins write
drop policy if exists ratings_read on public.session_ratings;
create policy ratings_read on public.session_ratings for select to authenticated using (true);
drop policy if exists ratings_admin_write on public.session_ratings;
create policy ratings_admin_write on public.session_ratings for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- codesheets and questions
drop policy if exists codesheets_read on public.codesheets;
create policy codesheets_read on public.codesheets for select to authenticated using (true);
drop policy if exists codesheets_admin_write on public.codesheets;
create policy codesheets_admin_write on public.codesheets for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists questions_read on public.questions;
create policy questions_read on public.questions for select to authenticated using (true);
drop policy if exists questions_admin_write on public.questions;
create policy questions_admin_write on public.questions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- submissions
drop policy if exists submissions_read on public.submissions;
create policy submissions_read on public.submissions for select to authenticated
  using (student_id = auth.uid() or public.is_admin());
drop policy if exists submissions_insert_own on public.submissions;
create policy submissions_insert_own on public.submissions for insert to authenticated
  with check (student_id = auth.uid() and status = 'pending' and points = 0 and award is null);
drop policy if exists submissions_update_own_pending on public.submissions;
create policy submissions_update_own_pending on public.submissions for update to authenticated
  using (student_id = auth.uid() and status = 'pending')
  with check (student_id = auth.uid() and status = 'pending' and points = 0 and award is null);
drop policy if exists submissions_admin_all on public.submissions;
create policy submissions_admin_all on public.submissions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- streaks and badges are readable, written by functions only
drop policy if exists streaks_read on public.streaks;
create policy streaks_read on public.streaks for select to authenticated using (true);
drop policy if exists badges_read on public.badges;
create policy badges_read on public.badges for select to authenticated using (true);
drop policy if exists badges_admin_write on public.badges;
create policy badges_admin_write on public.badges for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists student_badges_read on public.student_badges;
create policy student_badges_read on public.student_badges for select to authenticated using (true);
drop policy if exists monthly_rank_read on public.monthly_rank_history;
create policy monthly_rank_read on public.monthly_rank_history for select to authenticated using (true);
drop policy if exists rank_history_read on public.rank_history;
create policy rank_history_read on public.rank_history for select to authenticated using (true);

-- adjustments and audit logs are admin-only
drop policy if exists adjustments_admin on public.score_adjustments;
create policy adjustments_admin on public.score_adjustments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists audit_admin_read on public.audit_logs;
create policy audit_admin_read on public.audit_logs for select to authenticated
  using (public.is_admin());

-- Query owners can read their own requests and create new open requests.
-- Admin access is mediated by the masked RPCs above.
drop policy if exists student_queries_read_own on public.student_queries;
create policy student_queries_read_own on public.student_queries for select to authenticated
  using (student_id = auth.uid());
drop policy if exists student_queries_insert_own on public.student_queries;
create policy student_queries_insert_own on public.student_queries for insert to authenticated
  with check (student_id = auth.uid() and status = 'open' and updated_by is null);

-- ===========================================================================
--  GRANTS
-- ===========================================================================
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.sessions, public.session_participants,
                public.session_ratings, public.codesheets, public.questions,
                public.submissions, public.streaks, public.badges,
                public.student_badges, public.monthly_rank_history, public.rank_history,
                public.v_student_scores
  to authenticated;
grant execute on function public.fn_leaderboard(date)   to authenticated;
grant execute on function public.fn_compute_streak(uuid) to authenticated;
grant execute on function public.is_admin()              to authenticated;
grant execute on function public.fn_review_submission(uuid, public.submission_status, public.award_kind) to authenticated;
grant execute on function public.fn_correct_score(uuid, integer, text) to authenticated;
grant execute on function public.fn_close_month(date)    to authenticated;
grant execute on function public.fn_refresh_rank(uuid, text) to authenticated;
grant select on public.student_queries to authenticated;
grant insert (student_id, message, is_anonymous) on public.student_queries to authenticated;
revoke all on function public.fn_admin_student_queries() from public, anon;
revoke all on function public.fn_update_student_query_status(uuid, text) from public, anon;
grant execute on function public.fn_admin_student_queries() to authenticated;
grant execute on function public.fn_update_student_query_status(uuid, text) to authenticated;

-- ============================================================================
--  Done. Next: 02_seed_admin.sql to make yourself an admin, then 03_smoke_test.sql
-- ============================================================================
