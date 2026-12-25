-- ============================================================================
--  Smoke test — proves the rules work, then rolls everything back.
--  Run after 01_schema.sql and 05_production.sql. Nothing it creates survives,
--  so it is safe on a live project and safe to run as often as you like.
-- ============================================================================

begin;

-- 0. throwaway auth users. profiles.id references auth.users, so the test
--    needs real user rows before it can insert profiles.
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'aarav@test.dev', now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Aarav Kumar"}'::jsonb, now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'bhavya@test.dev', now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Bhavya Singh"}'::jsonb, now(), now()),
  ('99999999-9999-9999-9999-999999999999', '00000000-0000-0000-0000-000000000000',
   'authenticated', 'authenticated', 'admin@test.dev', now(),
   '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Club Admin"}'::jsonb, now(), now())
on conflict (id) do nothing;

-- the signup trigger already created their profiles; name them and make the admin
update public.profiles set full_name = 'Aarav Kumar' where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set full_name = 'Bhavya Singh' where id = '22222222-2222-2222-2222-222222222222';
select public.fn_make_admin('admin@test.dev');

-- 2. a past session, both attended, then rated 5 and 2 ----------------------
insert into public.sessions (id, title, mode, starts_at, venue)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'Monthly Session 1', 'offline', now() - interval '3 days', 'Lab 2');

insert into public.session_participants (session_id, student_id) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111'),
  ('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222');

insert into public.session_ratings (session_id, student_id, stars) values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 5),
  ('aaaaaaaa-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 2);

-- 3. today's sheet with one question ---------------------------------------
insert into public.codesheets (id, title, publish_date)
values ('cccccccc-0000-0000-0000-000000000001', 'Day 1', (now() at time zone 'Asia/Kolkata')::date);

insert into public.questions (id, codesheet_id, title, difficulty, position)
values ('qqqqqqqq-0000-0000-0000-000000000001', 'cccccccc-0000-0000-0000-000000000001', 'Two Sum', 'easy', 1);

-- 4. two submissions --------------------------------------------------------
insert into public.submissions (id, question_id, student_id, answer_text) values
  ('55555555-0000-0000-0000-000000000001', 'qqqqqqqq-0000-0000-0000-000000000001',
   '11111111-1111-1111-1111-111111111111', 'hash map, O(n)'),
  ('55555555-0000-0000-0000-000000000002', 'qqqqqqqq-0000-0000-0000-000000000001',
   '22222222-2222-2222-2222-222222222222', 'brute force, O(n^2)');

-- 5. act as the admin and approve one solved, one attempt ------------------
select set_config('request.jwt.claims',
  json_build_object('sub', '99999999-9999-9999-9999-999999999999')::text, true);

select (public.fn_review_submission('55555555-0000-0000-0000-000000000001', 'approved', 'solved')).points  as solved_points;   -- expect 3
select (public.fn_review_submission('55555555-0000-0000-0000-000000000002', 'approved', 'attempt')).points as attempt_points;  -- expect 1

-- 6. scores: Aarav 50 + 3 = 53, Bhavya 20 + 1 = 21 -------------------------
select full_name, star_sum, star_points, codesheet_points, total_score, current_rank
from public.v_student_scores order by total_score desc;

-- 7. leaderboard, all-time --------------------------------------------------
select full_name, rank_badge, total_score, current_streak, longest_streak, active_days
from public.fn_leaderboard(null);

-- 8. streaks row was written by the badge function -------------------------
select p.full_name, s.current_streak, s.longest_streak, s.total_active_days
from public.streaks s join public.profiles p on p.id = s.student_id;

-- 9. duplicate submission must fail (unique question + student) ------------
-- insert into public.submissions (question_id, student_id, answer_text)
-- values ('qqqqqqqq-0000-0000-0000-000000000001','11111111-1111-1111-1111-111111111111','again');
--   -> ERROR: duplicate key value violates unique constraint "submissions_question_id_student_id_key"

-- 10. manual correction is logged with before and after --------------------
select public.fn_correct_score('11111111-1111-1111-1111-111111111111', 60, 'Late review of session 1');
select student_id, previous_score, new_score, delta, reason from public.score_adjustments;
select action, entity, before, after from public.audit_logs order by created_at;

-- 12. leave the project exactly as it was
rollback;
