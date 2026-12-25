-- ============================================================================
--  05_production.sql — open the club for real.
--
--  Run this AFTER 01_schema.sql, on a project that has no demo data in it.
--  It adds no students, no sessions and no submissions: only the reference
--  rows the app needs (the four badges) and a clean way to make the first
--  admin from a real auth user. Safe to run twice.
--
--  Steps:
--    1. Supabase -> Authentication -> Users -> Add user  (your college email)
--    2. paste this file and run it
--    3. select public.fn_make_admin('you@yourcollege.edu');
-- ============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. reference rows the app cannot run without
--    (badges are awarded by fn_award_badges; nothing else is seeded)
-- ---------------------------------------------------------------------------
insert into public.badges (code, name, required_days, bonus_points, color_hex) values
  ('bronze',  'Bronze',   10,  20, '#9E8873'),
  ('silver',  'Silver',   25,  50, '#C0C0C0'),
  ('gold',    'Gold',     50, 100, '#FFD700'),
  ('diamond', 'Diamond', 100, 250, '#4FC3F7')
on conflict (code) do update
  set name          = excluded.name,
      required_days = excluded.required_days,
      bonus_points  = excluded.bonus_points,
      color_hex     = excluded.color_hex;

-- ---------------------------------------------------------------------------
-- 2. the profile guard, with one explicit exception for the bootstrap
--    (identical to 01_schema.sql; re-stated so this file also fixes a project
--     created before the bootstrap existed)
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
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

-- ---------------------------------------------------------------------------
-- 3. make the first admin from a real auth user
--    Finds the auth user by email, creates or updates their profile, sets the
--    role to admin. Running it twice changes nothing the second time.
-- ---------------------------------------------------------------------------
create or replace function public.fn_make_admin(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id    uuid;
  v_email text;
  v_role  public.user_role;
begin
  v_email := lower(btrim(coalesce(p_email, '')));

  if v_email = '' or position('@' in v_email) = 0 then
    raise exception 'Pass the email of the account you created in Authentication -> Users';
  end if;

  select u.id into v_id
    from auth.users u
   where lower(u.email) = v_email
   limit 1;

  if v_id is null then
    raise exception 'No auth user with email %. Create it first: Authentication -> Users -> Add user, then run this again.', v_email;
  end if;

  perform set_config('coderspace.bootstrap', 'on', true);

  insert into public.profiles (id, email, full_name, role)
  values (
    v_id,
    v_email,
    coalesce(
      nullif((select u.raw_user_meta_data ->> 'full_name' from auth.users u where u.id = v_id), ''),
      split_part(v_email, '@', 1)
    ),
    'admin'
  )
  on conflict (id) do update
    set role  = 'admin',
        email = excluded.email
  returning role into v_role;

  perform set_config('coderspace.bootstrap', 'off', true);

  return jsonb_build_object(
    'id', v_id,
    'email', v_email,
    'role', v_role,
    'next', 'sign in at the site with this account'
  );
end;
$$;

-- nobody but the SQL editor may call it: it is security definer
revoke all on function public.fn_make_admin(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. lock the door behind you
-- ---------------------------------------------------------------------------
-- anon (not signed in) gets nothing at all
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

-- a signed-in student may still read the club, which 01_schema.sql grants
grant usage on schema public to authenticated;

commit;

-- ---------------------------------------------------------------------------
-- 5. do it: replace with the address you created in step 1
-- ---------------------------------------------------------------------------
-- select public.fn_make_admin('you@yourcollege.edu');
