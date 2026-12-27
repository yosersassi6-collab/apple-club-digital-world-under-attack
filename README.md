# Apple Club EPI — Digital World Under Attack

A mobile-first event registration and organizer platform built for Vercel. The uploaded 46-second MP4 is used as the full-screen hero background (`public/event-bg.mp4`). The site includes:

- `/event`: event landing page, solo/group registration, eight-character access code, save/copy code, and verified planning access.
- `/admin`: organizer-only login, registration search, participant totals, CSV export, and planning editor.
- `/api/*`: server-side registration, planning verification, and organizer APIs.
- `supabase/schema.sql`: database schema, Row Level Security, atomic registration function, schedule editor function, and initial planning.

## 1. Create and configure Supabase

1. Create a Supabase project.
2. Open **SQL Editor** and run the complete `supabase/schema.sql` file.
3. In **Authentication → Providers / Sign In**, disable public sign-ups (new user registration). Do not add a sign-up screen to this app.
4. Create the organizer account yourself in **Authentication → Users → Add user**. Use a strong password and a real organizer email.
5. Copy that user's UUID. In the SQL Editor, allow-list only that account:

   ```sql
   insert into public.admin_users (user_id)
   values ('PASTE_AUTH_USER_UUID_HERE');
   ```

6. In **Authentication → URL Configuration**, set the Vercel deployment URL as the Site URL and add it to the allowed redirect URLs.
7. Keep the Supabase secret key private. Never put it in frontend code or a `VITE_` variable. The server also accepts the legacy `SUPABASE_SERVICE_ROLE_KEY` name if your project only exposes the older key format.

The database tables have RLS enabled and no public/regular authenticated read policies. The browser never queries the registrations, participants, or schedule tables directly. Planning is returned by `/api/planning` only after the server verifies a registered participant email and the matching registration-code hash. Every participant in a group can use the shared group code with their own email.

## 2. Deploy to Vercel

1. Put this project folder in a GitHub repository.
2. In Vercel, choose **Add New → Project**, import that repository, and keep the Vite defaults:
   - Framework preset: **Vite**
   - Build command: `npm run build`
   - Output directory: `dist`
   - Install command: `npm install`
3. Add these Environment Variables in Vercel for **Production**, **Preview**, and **Development** as needed:

   | Variable | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Supabase project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (or legacy anon key) |
   | `SUPABASE_URL` | Same Supabase project URL |
   | `SUPABASE_SECRET_KEY` | Supabase secret key (server-only; preferred) |

4. Deploy. Vercel will serve the Vite site from `dist/` and deploy each root-level JavaScript file in `api/` as a Node.js Function. Shared server helpers are kept in `server/`, outside the function routes.
5. Test `/event`, a solo registration, a 2-person group registration, email+code planning access for both members, and `/admin` using the allow-listed organizer account.

## 3. Local development

```bash
cp .env.example .env.local
# Fill in the four Supabase values.
npm install
npm run dev
```

For a local Vercel Functions test, use the Vercel CLI (`vercel dev`) after linking the project and configuring the same environment variables. Plain `vite dev` serves the front end only; it does not execute the `/api` functions.

## 4. Security notes

- Only server-side functions use `SUPABASE_SECRET_KEY` (or the legacy `SUPABASE_SERVICE_ROLE_KEY` fallback).
- The registration code is generated on the server using a cryptographically secure random generator. Only its SHA-256 hash is stored in the database; the plain code is returned once.
- The database registration RPC validates the participant count, required fields, consent, and email uniqueness and inserts the registration and all participants atomically.
- A unique normalized-email index prevents an email from registering more than once. A case-insensitive unique index prevents duplicate group names.
- Admin APIs validate the Supabase access token and require the user UUID to exist in `admin_users`.
- The consent value and timestamp are stored with each registration.
- Server-side database rate limits apply to new registrations and planning verification attempts.
- Initial schedule locations are `À confirmer` unless the supplied activity explicitly names the stadium. Organizers can edit the places in `/admin`.

## 5. Existing website integration

This is a standalone Vercel-ready event platform because the original Apple Club EPI website source code was not included. The brand link currently points to the existing public website at `https://apple-club-epi.lovable.app/`. To add an Event navigation link to the original site's own navigation without changing its other pages, the original site's source project must also be updated.
