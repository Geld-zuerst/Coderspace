-- ============================================================================
--  06_verify.sql — "did it work?" Paste this after 01_schema.sql and again
--  after 05_production.sql. Read-only: it changes nothing.
-- ============================================================================

-- 1. every table exists, with the row counts a fresh club should have
--    (profiles 1 after you make the admin, everything else 0)
select relname as table_name, n_live_tup as approx_rows
  from pg_stat_user_tables
 where schemaname = 'public'
 order by relname;

-- 2. RLS is on for every club table (14 rows, all rowsecurity = true)
select tablename, rowsecurity
  from pg_tables
 where schemaname = 'public'
 order by tablename;

-- 3. the policies are in place (25 on a complete schema)
select tablename, count(*) as policies
  from pg_policies
 where schemaname = 'public'
 group by tablename
 order by tablename;

-- 4. the functions the app calls
select routine_name
  from information_schema.routines
 where routine_schema = 'public'
 order by routine_name;

-- 5. reference rows: exactly four badges, nothing else seeded
select code, name, required_days, bonus_points from public.badges order by required_days;

-- 6. who is an admin (empty until you run fn_make_admin)
select id, email, full_name, role, current_rank from public.profiles order by role, email;

-- 7. no demo leftovers: all three should be 0 on a fresh project
select
  (select count(*) from public.sessions)     as sessions,
  (select count(*) from public.codesheets)   as codesheets,
  (select count(*) from public.submissions)  as submissions;

-- 8. signed-in students can read the club, anon cannot
select grantee, table_name, string_agg(privilege_type, ', ' order by privilege_type) as privileges
  from information_schema.role_table_grants
 where table_schema = 'public' and grantee in ('anon', 'authenticated')
 group by grantee, table_name
 order by grantee, table_name;

-- 9. the app's own rank ladder, straight from the function
select public.rank_for(0, null)      as rank_0_points,
       public.rank_for(1500, 3.0)    as rank_a,
       public.rank_for(3500, 3.5)    as rank_s,
       public.rank_for(7000, 4.0)    as rank_elite;
