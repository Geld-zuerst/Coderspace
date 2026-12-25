# How to run and test each phase

Every phase below is already built. This file is the checklist to prove each one works, in demo mode
or against your own Supabase project. Open the site, keep the browser console closed, and click.

---

## Phase 1 — login, roles, sessions, stars, leaderboard

**Login**
1. Open `index.html` (signed out). You should see the split login screen.
2. Try an empty email → the form says "Enter your college email."
3. Click **Continue as a student** → you land on the leaderboard.
4. Click the avatar → Profile → **Sign out** in the Demo panel (or open `index.html?signout=1`).

**Roles**
5. Sign in as a student. The header has no **Admin** link, and `admin.html` redirects you to the
   leaderboard. Same in Supabase mode: the RLS policies refuse admin data even from the console.
6. Sign in as admin (Demo chip → Admin view). The Admin tab appears.

**Sessions and stars**
7. Admin → **Sessions & stars** → pick the newest past session → **Attendance & stars**.
8. Tick a student who is not yet marked present, click the 5th star, Save.
9. Open **Leaderboard**: that student gained 50 points (5 stars × 10).
10. Rate someone else 2 stars → 20 points. Their rank chip may change if the average drops.
11. Try to rate a student who is not ticked as present: the star click ticks them automatically,
    because the database will not accept a rating without attendance.

**Session scoreboard**
12. From Sessions, click any past session. You land on its scoreboard: every participant ranked by
    the stars they earned in that session, their points, their rank chip and their streak, with a
    podium on top and a strip showing where you sit. The standings reorder the moment a rating changes.
13. As admin, **Rate** on the session card (or on the scoreboard's session page) and set a star: the
    session table reorders immediately, and if the student's rank crosses a threshold their profile
    badge changes and a row appears in **Rank history**.

**Leaderboard**
14. The podium shows 1st, 2nd and 3rd with different treatments; first place has the crown.
13. Switch **This month / All-time**: the ordering changes, the rank chips stay the student's rank.
14. Search a name → the list filters. Your own row is highlighted and the strip at the top shows your
    position.
15. Numbers count up on load; rows fade in.

---

## Phase 2 — codesheets, submissions, review, points

1. As admin: **Codesheet → New codesheet**. Pick today, add 5 questions with titles, difficulty and
   a topic. Publish.
2. As a student: open **Codesheet**. The sheet shows today's date, the question count and a countdown
   to midnight IST.
3. Expand a question, paste some code, submit. The card switches to **Waiting review** and the sidebar
   counter goes up.
4. Submit the same question again → refused ("You have already submitted an answer for this question").
5. Submit an empty answer → refused before it reaches the database.
6. As admin: **Review queue**. The answer is there with the student's name, roll number and question.
7. Approve it as **Solved +3** → the student's total goes up by 3, the queue shrinks.
8. Approve another as **Attempt +1** → +1.
9. Reject a third → it shows as Rejected with 0 points, and the student sees that on their profile.
10. Daily cap: keep approving the same student's answers on the same day until they have 30. The next
    approval is refused with "Daily cap reached".

## Query tracking

1. As a student, open **Query** (next to Codesheet), submit a club or campus question, and save the
   generated `QRY-...` tracking ID. The query appears in **Track a query** with status **Open**.
2. Submit another query with **Ask anonymously** checked. In Admin → **Queries**, its author should
   appear only as **Anonymous**, with no email or user ID exposed.
3. As admin, change the query status to **In progress**, then **Resolved**. The student's query list
   reflects each status after refresh; students see only their own queries, while admins use the
   admin-only query view to manage all requests.
4. As another student, confirm the first student's queries are not returned. In Supabase, run the
   `07_queries.sql` migration on an existing project; new projects include the same schema and
   policies in `01_schema.sql`.

---

## Phase 3 — streaks, calendar, badges, ranks, month close

1. Open your **Profile**. The activity calendar shades every day you had an approved answer, with
   tooltips, a legend and today outlined.
2. Current streak, longest streak and total active days are shown as stat cards.
3. Badges: Bronze 10 days, Silver 25, Gold 50, Diamond 100. Earned ones are coloured, the rest are
   greyed with the requirement underneath.
4. The rank panel shows both meters — score and average stars — and the next rank you are working
   toward. A student with enough points but a low average stays at the lower rank, by design.
5. Rank moves live: rate a student 5 stars, approve an answer, or correct a score and watch the badge
   on their profile change, with the reason and the date in **Rank history**.
6. As admin: **Month close** → pick the current month → **Close month**. Every student is written to
   `monthly_rank_history` as a snapshot; the live rank stays as it is. Check **Closed months** and the
   audit log.
7. Supabase only: `select * from public.rank_history order by created_at desc limit 20;` and
   `select * from public.monthly_rank_history order by month desc limit 20;`

---

## Phase 4 — mobile, empty states, light theme, performance

1. Narrow the window to 360 px. The navigation becomes a bottom tab bar, the leaderboard drops the
   stars column, cards stack, the podium stays three across.
2. Toggle the theme (sun/moon). Both themes use the same tokens; nothing is hard-coded.
3. Empty states: sign in as a brand-new student (Demo → Admin → Invite student, then sign in with
   that email in Supabase mode) — the leaderboard, calendar, badges and history all explain
   themselves instead of showing blank boxes.
4. Performance: the leaderboard renders 32 students instantly; the demo dataset builds in ~90 ms and
   is generated once per page load, not per interaction.

---

## Quick regression script (Supabase mode)

```sql
-- points: stars × 10 + approved answers + badge bonuses + corrections
select full_name, star_sum, codesheet_points, badge_bonus_points, total_score
from public.v_student_scores order by total_score desc limit 10;

-- the leaderboard function the site calls
select * from public.fn_leaderboard(null) limit 10;

-- the streak engine
select p.full_name, s.current_streak, s.longest_streak, s.total_active_days
from public.streaks s join public.profiles p on p.id = s.student_id
order by s.current_streak desc limit 10;

-- every manual change, newest first
select created_at, actor_name, action, entity, before, after
from public.audit_logs order by created_at desc limit 20;
```
