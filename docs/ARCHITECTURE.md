# Coding Club Leaderboard - architecture

Step 1 of your workflow: the complete database schema, the table relationships, the folder structure, and how stars, scores, streaks and ranks are calculated. No frontend code yet - this is the part you approve first.

**Stack:** HTML5, CSS3, vanilla JavaScript (ES6), Supabase (Postgres + Auth + RLS), Chart.js where a chart helps, deployed on Vercel or Netlify. No React, no Next.js, no Vue.

**Status:** schema and architecture only. Phase 1 starts after you say go.

---

## 1. What is in this pack

```
coding-club/
├── supabase/
│   ├── 01_schema.sql      14 tables, 2 views, query tracking and RLS
│   ├── 02_seed_admin.sql  makes your account the first admin
│   └── 03_smoke_test.sql  proves the scoring, the cap and the streak engine
└── docs/
    └── ARCHITECTURE.md    this file
```

The SQL has been checked with the real PostgreSQL parser, so it is syntactically valid. It has not been run against a live Supabase project yet: `03_smoke_test.sql` exists so you can paste both files into Supabase and see the numbers appear in about two minutes.

---

## 2. The tables and how they connect

```
auth.users
   │ 1:1
   ▼
profiles ─────────────┬──────────────┬───────────────┬────────────────┐
   │ 1:N              │ 1:N          │ 1:N           │ 1:N            │ 1:N
   ▼                  ▼              ▼               ▼                ▼
session_participants  submissions   streaks     student_badges   monthly_rank_history
   │ N:1                  │ N:1          (1 row)      │ N:1            (snapshot)
   ▼                      ▼                          ▼
sessions ──1:N──> session_ratings   questions ──N:1──> codesheets     badges
                                          ▲
                          score_adjustments ── audit_logs (written by functions)
profiles ──1:N──> student_queries (owner-only reads, admin-managed status)
```

| # | Table | One row is | Links to | Why it exists |
|---|---|---|---|---|
| 1 | `profiles` | one person | `auth.users` (1:1) | name, roll no, role, current rank |
| 2 | `sessions` | one club session | `profiles.created_by` | online/offline, time, venue or link |
| 3 | `session_participants` | one student in one session | `sessions`, `profiles` | attendance, recorded before any rating |
| 4 | `session_ratings` | one rating | `sessions`, `profiles` | 1–5 stars, admin only, one per student per session |
| 5 | `codesheets` | one day's sheet | `profiles.created_by` | `publish_date` is unique: one sheet per day |
| 6 | `questions` | one question | `codesheets` | title, difficulty, topic, link, deadline |
| 7 | `submissions` | one student's answer to one question | `questions`, `profiles` | status, award, points, reviewer |
| 8 | `streaks` | one student's streak | `profiles` (1:1) | current, longest, active days, last active date |
| 9 | `badges` | one badge definition | - | Bronze/Silver/Gold/Diamond thresholds and bonuses |
| 10 | `student_badges` | one award | `profiles`, `badges` | awarded once, kept forever |
| 11 | `monthly_rank_history` | one student, one month | `profiles` | score, average and rank at each month close |
| 11b | `rank_history` | one rank change | `profiles` | every move between tiers, with the reason and the date |
| 12 | `score_adjustments` | one manual correction | `profiles`, admin | previous score, new score, reason, admin, date |
| 13 | `audit_logs` | one administrative action | `profiles` (actor) | before/after JSON for every change |
| 14 | `student_queries` | one club or campus query | `profiles` (owner) | private tracking ID, anonymity choice and admin-managed status |

Three relationships do real work:

- **`session_ratings` has a composite foreign key to `session_participants`.** A rating literally cannot exist for a student who was not marked present in that session. The "only rate participants" rule is enforced by the database, not by a disabled button.
- **`submissions` is unique on `(question_id, student_id)`.** A second submission for the same question is rejected by Postgres, so nobody can farm points by resubmitting.
- **`streaks` is a real table, not a view.** It is recalculated by `fn_refresh_streak()` whenever a submission is approved, so the leaderboard reads one row per student instead of walking history on every page load.
- **Queries are private by default.** Students can read only their own rows. Admins use a function that masks names and emails for anonymous queries; status changes are admin-only and logged.

---

## 3. Stars

An admin marks who attended a session (`session_participants`), then rates each of them 1–5 (`session_ratings`).

| Stars | Meaning |
|---|---|
| 1 | Participated |
| 2 | Basic participation |
| 3 | Good participation |
| 4 | Very good performance |
| 5 | Excellent performance |

Absent students get no row at all, which is the same as zero. **Session points = stars × 10**, so 4 stars is 40 points. Changing a rating later is allowed, and the trigger writes both the old and the new value into `audit_logs`.

---

## 4. Codesheets and submissions

One codesheet per day (`publish_date` is unique), 5–10 questions each, ordered by `position`. A question carries a title, description, difficulty, topic, problem link and a deadline (defaults to midnight IST of the sheet's date).

A student submits code, a solution link, or both. The database refuses an empty submission through a check constraint, and refuses a second one for the same question through the unique constraint.

| Status | Points |
|---|---|
| Approved - solved | 3 |
| Approved - genuine attempt | 1 |
| Rejected, copied or empty | 0 |
| Pending | 0 until reviewed |

The 30-point daily cap is enforced inside `fn_review_submission()`: it sums the student's already-approved points for that IST date and raises an error if the new approval would pass 30. A full 10-question sheet solved is exactly 30 - which matches your spec, and is worth confirming (question 2 at the end).

---

## 5. Score

```
total_score = (sum of stars × 10)
            + approved codesheet points
            + badge bonus points
            + manual corrections
```

Worked example: 12 stars across the month (120) + 9 solved and 3 attempts (27 + 3 = 30) + Bronze (20) = **170 points**.

It is a view (`v_student_scores`), recalculated from raw rows every time it is read, so a score can never drift away from the records behind it. Manual corrections are stored as a `delta` in `score_adjustments` and added in, which is why an admin can move a total without deleting history.

---

## 6. Streaks

A day counts when **all** of these are true:

1. a codesheet was published for that date,
2. the student has a submission for a question on that sheet,
3. an admin approved it as solved or a genuine attempt,
4. the submission timestamp, converted to Asia/Kolkata, falls on that date.

Days with no published sheet are skipped, not counted as misses. Pending submissions do not count until approved. Today never breaks a streak before midnight - it is simply still open.

`fn_compute_streak()` walks backwards from today over sheet days only, and computes the longest run with a gaps-and-islands query. It returns current streak, longest streak, total active days and the last active date, and `fn_refresh_streak()` writes them into the `streaks` table.

Badges are checked on every approval: 10 days → Bronze +20, 25 → Silver +50, 50 → Gold +100, 100 → Diamond +250. Each badge is awarded once and kept permanently.

The activity calendar is a one-year grid, 53 columns by 7 rows, shaded by how many approved submissions that day had: 0, 1, 2, 3+.

---

## 7. Ranks

A rank needs **both** the score and the average star rating:

| Rank | Score | Average stars | Colour |
|---|---|---|---|
| C Coder | 0 | none | Grey |
| B Coder | 500 | 2.5+ | Blue |
| A Coder | 1,500 | 3.0+ | Purple |
| S Coder | 3,500 | 3.5+ | Platinum |
| Elite Coder | 7,000 | 4.0+ | Gold |

`rank_for(total, avg)` returns the highest tier where both conditions hold. That single rule produces the retention behaviour you asked for: a student with 2,000 points but a 2.6 average is not an A Coder, they fall back to the B Coder they already qualified for - the previous eligible rank, with no separate logic.

Ranks are live. `fn_refresh_rank()` recomputes a student's rank from `v_student_scores` whenever their numbers change: a session rating (through the `session_ratings_rank` trigger), an approved submission (inside `fn_review_submission()`), or a correction (inside `fn_correct_score()`). It writes the new rank to `profiles.current_rank`, and records the move in `rank_history` with the reason and the date. The profile shows that live rank and its change history.

`fn_close_month()` no longer sets a rank. It records where every student stood that month in `monthly_rank_history`, so the month is a snapshot of history rather than the thing that moves a badge.

---

## 8. Security

| Rule | How it is enforced |
|---|---|
| Students read the leaderboard, sessions, sheets, badges, streaks | `select` policies for `authenticated` |
| Students see only their own submissions | `using (student_id = auth.uid() or is_admin())` |
| Students see only their own queries | `student_queries` select policy checks `student_id = auth.uid()` |
| Anonymous query authors stay masked in the admin view | `fn_admin_student_queries()` returns `Anonymous` and a null email without returning the owner ID |
| Only admins can change query status | `fn_update_student_query_status()` validates the status and writes an audit log |
| Students cannot approve anything | no update policy grants them a status change; insert forces `pending`, update check forces `points = 0` |
| Students cannot set stars, scores or ranks | those tables have no student write policy at all; `profiles` has a trigger that blocks role and rank changes |
| Only admins create sessions, sheets, questions | `is_admin()` on every write policy |
| Only admins correct scores | `fn_correct_score` raises unless `is_admin()` |
| Admin data is not readable by students | `audit_logs` and `score_adjustments` are admin-only |
| Every manual change is traceable | `audit_logs` written inside the same function that makes the change |
| The service-role key never reaches the browser | it is only used by serverless functions in `api/`, if we need any at all |

Hiding a button is never the protection. Every rule above holds even if someone opens the console and calls the API directly.

---

## 9. Folder structure

```
coding-club/
├── public/                        the static site - this is what gets deployed
│   ├── index.html                 login, password reset, role redirect
│   ├── leaderboard.html           monthly / all-time, podium, search, "you" highlight
│   ├── profile.html               rank, progress, calendar, badges, history
│   ├── sessions.html              upcoming / past, online / offline
│   ├── codesheet.html             today's questions, submit, past sheets
│   ├── query.html                 submit queries, choose anonymity, track status
│   ├── admin.html                 admin dashboard and query management
│   ├── css/
│   │   ├── tokens.css             colours, spacing, radii, shadows (dark + light)
│   │   ├── base.css               reset, typography, layout, nav
│   │   ├── components.css         cards, tables, badges, podium, calendar, modal, toast
│   │   └── pages.css              page-specific rules
│   ├── js/
│   │   ├── config.js              Supabase URL + anon key from env at build time
│   │   ├── supabase-client.js     one createClient for the whole app
│   │   ├── auth.js                sign in, session guard, admin guard
│   │   ├── api.js                 every database call lives here
│   │   ├── ui.js                  toast, modal, theme switch, skeletons, number count-up
│   │   ├── calendar.js            the one-year heatmap
│   │   ├── charts.js              Chart.js wrappers for score history
│   │   └── pages/
│   │       ├── leaderboard.js
│   │       ├── profile.js
│   │       ├── sessions.js
│   │       ├── codesheet.js
│   │       ├── query.js
│   │       └── admin.js
│   └── assets/
│       ├── logo.svg
│       ├── ranks/                 c.svg b.svg a.svg s.svg elite.svg
│       └── badges/                bronze.svg silver.svg gold.svg diamond.svg
├── api/                           serverless functions only if we need the service role
│   ├── invite-student.js
│   └── _lib/guard.js              verifies the JWT and the admin role
├── supabase/
│   ├── 01_schema.sql
│   ├── 02_seed_admin.sql
│   ├── 03_smoke_test.sql
│   ├── 04_demo_data.sql           seed data for the walkthrough (phase 4)
│   ├── 05_production.sql
│   ├── 06_verify.sql
│   └── 07_queries.sql             query tracking migration for existing projects
├── docs/
│   ├── ARCHITECTURE.md
│   └── PHASES.md                  how to run and test each phase
├── .env.example
├── vercel.json
└── README.md
```

Two habits that keep it maintainable: **`api.js` is the only file that talks to Supabase**, and **each page loads one module from `pages/`**, so a change to the leaderboard cannot break the codesheet.

---

## 10. Setup

1. Create a Supabase project (Mumbai or Singapore region).
2. SQL Editor → paste `01_schema.sql` → Run. Expect "Success. No rows returned". It includes query tracking for new projects; existing projects should run `07_queries.sql`.
3. Authentication → Users → Add user with your college email.
4. Paste `02_seed_admin.sql`, with your address → Run. You are now the admin.
5. Paste `03_smoke_test.sql` → Run. Expected: Aarav 53 points, Bhavya 21, both rank C, one-day streak.
6. Settings → API: copy the Project URL and the anon key into `.env`.
7. Push to GitHub → import on Vercel → add the same two variables → deploy.

---

## 11. Phases

| Phase | Scope | How you test it |
|---|---|---|
| **1** | Login, roles, sessions, participation, stars, leaderboard | Sign in as a student: no admin page, no way to reach admin data. As admin: create a session, mark two students present, rate them 5 and 2. Leaderboard shows 50 and 20 points. |
| **2** | Codesheets, questions, submissions, review queue, points | Publish a sheet with 3 questions. Submit as a student. Approve one solved, one attempt, reject one. Totals update. Try to submit twice: refused. Try to push a day past 30 points: refused. |
| **3** | Streaks, calendar, badges, ranks, month close | Back-date approved submissions in SQL to build a 10-day streak, confirm Bronze appears with +20, check the calendar shading, run the month close, check `monthly_rank_history`, and rate a session to watch the live rank move on the profile. |
| **4** | Mobile pass, empty states, light theme, animations, performance, deployment | 360 px width, both themes, empty database, 100 fake students for leaderboard performance, Lighthouse pass. |

I stop after each phase, show you how to run it, and wait for your approval before the next one.

---

## 12. Design tokens

| Token | Dark (default) | Light |
|---|---|---|
| Background | `#0A0A0B` | `#FFFFFF` |
| Surface | `#141416` | `#F7F7F8` |
| Surface raised | `#1C1C20` | `#FFFFFF` |
| Border | `#26262B` | `#E6E6E9` |
| Text | `#F5F5F7` | `#17171A` |
| Muted | `#9A9AA2` | `#6B6B73` |
| **Accent** | `#FF7A00` | `#F26A00` |
| Accent hover | `#FF9433` | `#D95C00` |
| Success | `#22C55E` | `#16A34A` |
| Danger | `#EF4444` | `#DC2626` |

Rank colours: C `#9CA3AF`, B `#3B82F6`, A `#A855F7`, S `#FF7A00`, Elite `#FFD700`.

Motion is deliberately small: 150–200 ms transitions, 2 px card lift on hover, count-up numbers on the leaderboard, fade-in rows. No bouncing, no parallax.

---

## 13. Four decisions before phase 1

1. **Login domain** - which email domain is allowed? The university address only, or any Google account? (Enforced in Supabase Auth settings, not in the schema.)
2. **Daily cap** - 30 points a day with 3 points per solve means a full 10-question sheet is exactly 30. Confirm that is what you meant.
3. **Month close** - an admin button, or automatic on the 1st via a scheduled job?
4. **Reviewer names** - should the review queue show the student's name next to each submission? (The leaderboard shows names anyway, so I assumed yes.)
