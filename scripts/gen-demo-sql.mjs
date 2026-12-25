/**
 * scripts/gen-demo-sql.mjs
 * Turns the same demo dataset the browser uses into supabase/04_demo_data.sql.
 * Every date is written relative to current_date, so the seed stays fresh
 * whenever it is pasted into a new project.
 *
 *   node scripts/gen-demo-sql.mjs
 */
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';

const require = createRequire(import.meta.url);
const here = path.dirname(new URL(import.meta.url).pathname);
const data = require(path.join(here, '..', 'public', 'js', 'demo-data.js'));

const store = data.build({ seed: 20261224, historyDays: 160, students: 16 });
const TODAY = store.meta.today;

const dayDiff = (stamp) => {
  const a = new Date(TODAY + 'T00:00:00Z');
  const b = new Date(String(stamp).slice(0, 10) + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
};

const q = (v) => (v === null || v === undefined ? 'null' : "'" + String(v).replace(/'/g, "''") + "'");
const dayExpr = (offset) => (offset === 0 ? 'current_date' : offset > 0 ? `(current_date + ${offset})` : `(current_date - ${-offset})`);
const tsExpr = (stamp) => {
  const d = dayDiff(stamp);
  const hh = String(stamp).slice(11, 13) || '12';
  const mm = String(stamp).slice(14, 16) || '00';
  return `((${dayExpr(d)})::timestamp + time '${hh}:${mm}') at time zone 'Asia/Kolkata'`;
};
const dateExpr = (stamp) => `(${dayExpr(dayDiff(stamp))})::date`;

function batch(header, rows, per = 120) {
  const out = [];
  for (let i = 0; i < rows.length; i += per) {
    out.push(header + '\n' + rows.slice(i, i + per).join(',\n') + ';');
  }
  return out.join('\n\n');
}

const L = [];
L.push(`-- ============================================================================
--  Coderspace — demo data (generated from public/js/demo-data.js)
--  ${store.profiles.length} accounts, ${store.sessions.length} sessions, ${store.codesheets.length} codesheets,
--  ${store.questions.length} questions, ${store.submissions.length} submissions.
--
--  Run AFTER 01_schema.sql. Every date is relative to current_date, so the
--  seed looks like a live club whenever you paste it.
--
--  Sign in as:
--    admin    arjun.mehta@college.edu   / demo1234
--    student  meera.menon@college.edu   / demo1234
--
--  To remove it again, run the deletes at the bottom of this file.
-- ============================================================================

begin;

-- 1. auth users (the profiles trigger creates the profile rows) --------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password,
                        email_confirmed_at, created_at, updated_at,
                        raw_app_meta_data, raw_user_meta_data,
                        confirmation_token, recovery_token, email_change_token_new, email_change)
values
`);

const users = store.profiles.map((p) => `  (${q(p.id)}, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
   ${q(p.email)}, crypt('demo1234', gen_salt('bf')), now(), now(), now(),
   '{"provider":"email","providers":["email"]}'::jsonb,
   jsonb_build_object('full_name', ${q(p.full_name)}),
   '', '', '', '')`);
L.push(users.join(',\n') + '\n  on conflict (id) do nothing;\n');

const adminId = store.profiles.filter((p) => p.role === 'admin')[0].id;
L.push(`-- 2. profiles: name, roll number, role and the rank they currently hold ----
--    (the profile trigger only lets an admin change role and rank, so act as one)
select set_config('request.jwt.claims', json_build_object('sub', '${adminId}')::text, true);
`);
L.push(`update public.profiles p set
     full_name = v.full_name, roll_no = v.roll_no, role = v.role, current_rank = v.rank, created_at = v.created
   from (values
` + store.profiles.map((p) => `  (${q(p.id)}::uuid, ${q(p.full_name)}, ${q(p.roll_no)}, ${q(p.role)}::public.user_role, ${q(p.current_rank)}::public.coder_rank, ${tsExpr(p.created_at)})`).join(',\n') + `
   ) as v(id, full_name, roll_no, role, rank, created)
 where p.id = v.id;

select set_config('request.jwt.claims', '', true);
`);

L.push(`-- 3. sessions ---------------------------------------------------------------
`);
L.push(batch(
  `insert into public.sessions (id, title, description, mode, starts_at, ends_at, venue, meeting_url, is_published, created_by, created_at) values`,
  store.sessions.map((s) => `  (${q(s.id)}, ${q(s.title)}, ${q(s.description)}, ${q(s.mode)}::public.session_mode, ${tsExpr(s.starts_at)}, ${s.ends_at ? tsExpr(s.ends_at) : 'null'}, ${q(s.venue)}, ${q(s.meeting_url)}, true, ${q(s.created_by)}, ${tsExpr(s.created_at)})`)
));

L.push(`-- 4. attendance -------------------------------------------------------------
`);
L.push(batch(
  `insert into public.session_participants (id, session_id, student_id, attended, marked_by, created_at) values`,
  store.session_participants.map((p) => `  (${q(p.id)}, ${q(p.session_id)}, ${q(p.student_id)}, ${p.attended}, ${q(p.marked_by)}, ${tsExpr(p.created_at)})`)
));

L.push(`-- 5. stars ------------------------------------------------------------------
`);
L.push(batch(
  `insert into public.session_ratings (id, session_id, student_id, stars, note, rated_by, created_at) values`,
  store.session_ratings.map((r) => `  (${q(r.id)}, ${q(r.session_id)}, ${q(r.student_id)}, ${r.stars}, ${q(r.note)}, ${q(r.rated_by)}, ${tsExpr(r.created_at)})`)
));

L.push(`-- 6. codesheets -------------------------------------------------------------
`);
L.push(batch(
  `insert into public.codesheets (id, title, publish_date, is_published, created_by, created_at) values`,
  store.codesheets.map((c) => `  (${q(c.id)}, ${q(c.title)}, ${dateExpr(c.publish_date)}, true, ${q(c.created_by)}, ${tsExpr(c.created_at)})`)
));

L.push(`-- 7. questions --------------------------------------------------------------
`);
L.push(batch(
  `insert into public.questions (id, codesheet_id, title, description, difficulty, topic, problem_link, deadline_at, position, created_at) values`,
  store.questions.map((q2) => `  (${q(q2.id)}, ${q(q2.codesheet_id)}, ${q(q2.title)}, ${q(q2.description)}, ${q(q2.difficulty)}, ${q(q2.topic)}, ${q(q2.problem_link)}, ${tsExpr(q2.deadline_at)}, ${q2.position}, ${tsExpr(q2.created_at)})`)
));

L.push(`-- 8. submissions ------------------------------------------------------------
`);
L.push(batch(
  `insert into public.submissions (id, question_id, student_id, answer_text, solution_url, status, award, points, reviewed_by, reviewed_at, created_at) values`,
  store.submissions.map((s, i) => `  (${q(s.id)}, ${q(s.question_id)}, ${q(s.student_id)}, ${q(i < store.submissions.length - 40 ? '// accepted solution' : (s.answer_text || '').split('\n').slice(0, 2).join(' · '))}, ${q(i < store.submissions.length - 40 ? null : s.solution_url)}, ${q(s.status)}::public.submission_status, ${s.award ? q(s.award) + '::public.award_kind' : 'null'}, ${s.points}, ${q(s.reviewed_by)}, null, ${tsExpr(s.created_at)})`)
));
L.push(`
update public.submissions set reviewed_at = created_at + interval '4 hours' where status <> 'pending';
`);

L.push(`-- 9. streaks (recomputed by the functions, seeded here so the board is warm) -
`);
const streakRows = store.profiles.filter((p) => p.role === 'student').map((p) => {
  const days = {};
  store.submissions.forEach((s) => {
    if (s.student_id === p.id && s.status === 'approved') days[String(s.created_at).slice(0, 10)] = true;
  });
  const list = Object.keys(days).sort();
  return { id: p.id, active: list.length, last: list[list.length - 1] || null };
});
L.push(batch(
  `insert into public.streaks (student_id, current_streak, longest_streak, total_active_days, last_active_date) values`,
  streakRows.map((r) => `  (${q(r.id)}, 0, 0, ${r.active}, ${r.last ? dateExpr(r.last) : 'null'})`)
));
L.push(`
-- let the real functions recompute every streak and award badges
do $$
declare s record;
begin
  for s in select id from public.profiles where role = 'student' loop
    perform public.fn_award_badges(s.id);
  end loop;
end $$;
`);

L.push(`-- 10. manual corrections ----------------------------------------------------
`);
if (store.score_adjustments.length) {
  L.push(batch(
    `insert into public.score_adjustments (id, student_id, previous_score, new_score, reason, admin_id, created_at) values`,
    store.score_adjustments.map((a) => `  (${q(a.id)}, ${q(a.student_id)}, ${a.previous_score}, ${a.new_score}, ${q(a.reason)}, ${q(a.admin_id)}, ${tsExpr(a.created_at)})`)
  ));
}

L.push(`-- 11. last month's close ----------------------------------------------------
`);
if (store.monthly_rank_history.length) {
  L.push(batch(
    `insert into public.monthly_rank_history (student_id, month, total_score, avg_stars, rank) values`,
    store.monthly_rank_history.map((h) => `  (${q(h.student_id)}, (date_trunc('month', current_date) - interval '1 month')::date, ${h.total_score}, ${h.avg_stars}, ${q(h.rank)}::public.coder_rank)`),
    60
  ));
}

L.push(`-- 11b. rank moves ----------------------------------------------------------
`);
if (store.rank_history && store.rank_history.length) {
  L.push(batch(
    `insert into public.rank_history (student_id, from_rank, to_rank, reason, total_score, avg_stars, created_at) values`,
    store.rank_history.map((r) => `  (${q(r.student_id)}, ${q(r.from_rank)}::public.coder_rank, ${q(r.to_rank)}::public.coder_rank, ${q(r.reason)}, ${r.total_score || 0}, ${r.avg_stars || 0}, ${tsExpr(r.created_at)})`)
  ));
}

L.push(`-- 12. audit trail -----------------------------------------------------------
`);
L.push(batch(
  `insert into public.audit_logs (actor_id, actor_name, action, entity, entity_id, before, after, created_at) values`,
  store.audit_logs.map((a) => `  (${q(a.actor_id)}, ${q(a.actor_name)}, ${q(a.action)}, ${q(a.entity)}, ${q(a.entity_id)}, ${a.before ? q(JSON.stringify(a.before)) + '::jsonb' : 'null'}, ${a.after ? q(JSON.stringify(a.after)) + '::jsonb' : 'null'}, ${tsExpr(a.created_at)})`)
));

L.push(`
commit;

-- ---------------------------------------------------------------------------
--  To wipe the demo again (keeps the schema and the badge definitions):
--
--  delete from public.submissions;
--  delete from public.questions;
--  delete from public.codesheets;
--  delete from public.session_ratings;
--  delete from public.session_participants;
--  delete from public.sessions;
--  delete from public.student_badges;
--  delete from public.score_adjustments;
--  delete from public.monthly_rank_history;
--  delete from public.audit_logs;
--  delete from public.profiles where email like '%@college.edu';
--  delete from auth.users where email like '%@college.edu';
-- ---------------------------------------------------------------------------
`);

const out = L.join('\n');
const target = path.join(here, '..', 'supabase', '04_demo_data.sql');
fs.writeFileSync(target, out);
console.log('wrote', target, (out.length / 1024 / 1024).toFixed(2) + ' MB');
console.log('rows:', {
  profiles: store.profiles.length, sessions: store.sessions.length,
  participants: store.session_participants.length, ratings: store.session_ratings.length,
  codesheets: store.codesheets.length, questions: store.questions.length,
  submissions: store.submissions.length, badges: store.student_badges.length
});
