# Deploy Coderspace, start to finish

This folder (`deploy/`) is the whole site: `index.html` at the root, the `api/` functions beside it,
and no build step. Upload it as it is. Everything below is click-by-click, in order.

Time: about 20 minutes, most of it waiting for Supabase to provision.

---

## 0. What you need

- A Supabase account (free tier is enough for a club).
- A Vercel account, or any host that serves static files and Node functions.
- The college email address that will be the first admin.

---

## 1. Create the Supabase project

1. Go to <https://supabase.com/dashboard> and sign in.
2. **New project**. Name it `coderspace`, pick a database password and **save it somewhere**.
3. Region: **Mumbai (ap-south-1)** if it is listed, otherwise **Singapore**. Closer is faster.
4. **Create new project** and wait until the dashboard stops showing "Setting up project".

---

## 2. Create the tables

1. Left sidebar → **SQL Editor**.
2. **+ New query**.
3. Open `supabase/01_schema.sql` from this project, copy all of it, paste, **Run** (or Ctrl+Enter).
4. You should see **"Success. No rows returned"**. If you see an error, nothing was applied -
   read the message, it names the line.

Then the production step:

5. **+ New query** again, paste `supabase/05_production.sql`, **Run**.
   This adds the four badges, the admin bootstrap function and locks `anon` out. It adds no
   students, sessions or submissions, and it is safe to run twice.

Then prove it:

6. **+ New query**, paste `supabase/06_verify.sql`, **Run**. You should see 14 tables with RLS on,
   about 25 policies, the four badges, and `sessions / codesheets / submissions = 0`.

---

## 3. Create your account, then make it the admin

1. Left sidebar → **Authentication** → **Users** → **Add user** → **Create new user**.
2. Email: your college address. Password: something long. Tick **Auto Confirm User**.
3. Back to **SQL Editor** → new query → run this with your address:

```sql
select public.fn_make_admin('you@yourcollege.edu');
```

4. It returns `{"role": "admin", ...}`. If it says *"No auth user with email ..."*, the user was not
   created - go back to step 3.1. Running it twice is harmless.

Why a function: the profile guard refuses role changes from anyone who is not already an admin, and
in the SQL editor there is no signed-in user. `fn_make_admin` is the one explicit exception, it is
`security definer`, and only the SQL editor can call it.

---

## 4. Turn sign-ups off, and set the site URL

Students are created by invite, so public sign-up must be closed or anyone can create an account.

1. **Authentication** → **Sign In / Providers** → **Email**: turn **Allow new users to sign up** OFF.
   Leave **Email** provider enabled (people still sign in with a password).
2. **Authentication** → **URL Configuration**:
   - **Site URL**: your final site address, e.g. `https://coderspace.vercel.app`.
   - **Redirect URLs**: add `https://coderspace.vercel.app/**` (and `http://localhost:8899/**` if you
     want to test locally). Invite and password-reset emails come back through these.

---

## 5. Copy the two keys into the site

1. Project dashboard → **Connect** (top of the page) shows the **Project URL**, e.g.
   `https://abcdefghijkl.supabase.co`. Copy it.
2. Left sidebar → **Settings** → **API Keys**. Copy the **Publishable key** (`sb_publishable_...`).
   If your project only shows legacy keys, copy the **anon** key (the long `eyJ...` one) from the
   **Legacy API keys** tab instead - both work.
3. Open `js/config.js` in this folder and fill the two lines:

```js
SUPABASE_URL: 'https://abcdefghijkl.supabase.co',
SUPABASE_ANON_KEY: 'sb_publishable_...',     // or the legacy anon key
```

4. Optional, on the same file: `EMAIL_DOMAIN: 'nitp.ac.in'` restricts sign-in to that domain.

That key is public by design - Row Level Security is what protects the data. The **secret** key
(`sb_secret_...`, or the legacy `service_role`) must never appear in `js/config.js`.

---

## 6. Deploy to Vercel

1. Put this folder in a Git repository (or run `vercel` from inside it).
2. <https://vercel.com/new> → **Import** the repository.
3. **Root Directory**: the folder that contains this `index.html` (if you imported a repo where the
   site is in a subfolder, pick that subfolder).
4. **Framework Preset**: **Other**. Leave **Build Command** and **Output Directory** empty - there is
   nothing to build. `vercel.json` is already in this folder.
5. Before you press Deploy, open **Environment Variables** and add these four:

| Name | Value | Needed for |
|---|---|---|
| `SUPABASE_URL` | `https://abcdefghijkl.supabase.co` | the invite function |
| `SUPABASE_ANON_KEY` | publishable or legacy anon key | the invite function checking who is calling |
| `SUPABASE_SERVICE_ROLE_KEY` | **secret** key (`sb_secret_...`) or legacy `service_role` | creating the invited user |
| `ALLOWED_EMAIL_DOMAIN` | `nitp.ac.in` (optional) | rejects invites outside the college |
| `SITE_URL` | `https://coderspace.vercel.app` (optional) | the link inside the invite email |

6. **Deploy**. The site is live at the URL Vercel gives you.
7. Put that URL into **Authentication → URL Configuration → Site URL** (step 4.2) if you set a
   placeholder there.

---

## 7. First run

1. Open the site. You should see the sign-in page with **no demo buttons** - this build has no demo.
2. Sign in with the admin account from step 3.
3. **Admin** → create one session and one codesheet, so the club has something to show.
4. **Admin → Invite student** to add the first students (needs the service-role variable from 6.5).
5. If the invite button says the function is not configured, the environment variable is missing or
   you did not redeploy after adding it.

---

## 8. If something is wrong

| What you see | What it means |
|---|---|
| "This site is not connected yet" | `js/config.js` still has an empty URL or key. The site refuses to run rather than show fake data. |
| Sign-in says "Invalid login credentials" | The user does not exist, or was created without a password. Reset it in Authentication → Users. |
| Leaderboard is empty after signing in | Expected on a fresh project: no sessions or codesheets yet. Create one in Admin. |
| "Only an admin can do that" | Your profile row is not an admin. Run `select public.fn_make_admin('you@...')` again. |
| Every table returns nothing for a student | Row Level Security: students only see rows the policies allow. Check with `06_verify.sql` query 8. |
| Invite returns 500 | `SUPABASE_SERVICE_ROLE_KEY` is missing or is the publishable key by mistake. |

---

## 9. Keeping it safe

- The secret key lives only in Vercel's environment variables, never in the repository.
- Sign-ups stay off; students arrive by invite.
- `anon` has no table privileges at all (`05_production.sql` revokes them); every read goes through
  a signed-in user and a policy.
- To add a second admin later: make the account, then run `fn_make_admin` for that address, or change
  the role from Admin → Students while signed in as an admin.
