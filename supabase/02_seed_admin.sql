-- ============================================================================
--  02_seed_admin.sql — make yourself the first admin.
--
--  Needs 01_schema.sql and 05_production.sql (which defines fn_make_admin).
--  1. Supabase -> Authentication -> Users -> Add user
--     use your college email, and let Supabase set or invite a password
--  2. run this with your own address
-- ============================================================================

select public.fn_make_admin('your.college@email');

-- Check it worked:
select id, email, full_name, role, current_rank from public.profiles order by created_at;

-- Running it again is harmless: the second run only re-sets the same role.
