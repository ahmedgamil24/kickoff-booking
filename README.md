# Kickoff

Kickoff is a football match booking management application built with React, TypeScript, Vite, Tailwind CSS, Supabase, and Vercel.

**Live deployment:** https://kickoff-booking-v2.vercel.app/

**Admin dashboard:** https://kickoff-booking-v2.vercel.app/admin

It provides:

- Public match registration
- Confirmed and waitlisted player management
- Configurable match dates and registration windows
- Egyptian mobile-phone validation
- Supabase-authenticated administration
- English and Arabic localization
- Light and dark themes
- Skeleton loading states and toast notifications

## Technology stack

- React
- TypeScript
- Vite
- Tailwind CSS
- shadcn-style UI components
- Lucide React
- React Router
- i18next
- Sonner
- Supabase Auth and PostgreSQL
- Vercel

## Requirements

- Node.js 20 or newer
- npm
- A Supabase project
- A Vercel account for deployment

## Local setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create `.env.local` in the project root:

```text
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
```

Use only the Supabase publishable key in frontend environment variables. Never expose a Supabase secret or service-role key in this project.

An example is available in `.env.example`.

### 3. Apply the database schema

Open the Supabase project used by `VITE_SUPABASE_URL`, open the SQL Editor, and run:

```text
supabase/schema.sql
```

This creates the tables, RLS policies, secure database functions, registration schedule, and admin allowlist.

### 4. Create an admin user

Create the user in **Supabase Dashboard → Authentication → Users**.

Then add the user's UUID to the admin allowlist:

```sql
insert into public.admin_users (user_id)
select id
from auth.users
where email = 'admin@example.com'
on conflict (user_id) do nothing;
```

Do not use the email only for authorization; the database allowlist and `public.is_admin()` determine admin access.

### 5. Start the development server

```bash
npm run dev
```

Open the URL printed by Vite.

## Application routes

- `/` — public booking page
- `/admin` — admin sign-in and dashboard

Any unknown route falls back to `/`.

## Booking rules

- Maximum confirmed players: 12
- First 12 eligible players become confirmed
- Additional players join the waiting list
- Waiting-list order uses FIFO
- Confirmed player cancellation promotes the first waitlisted player
- Egyptian mobile numbers are accepted in forms such as:
  - `01012345678`
  - `01112345678`
  - `01212345678`
  - `01512345678`
  - `+201012345678`
- Registration capacity and cancellation logic are enforced through Supabase database functions

## Admin schedule

Admins can set:

- Match date
- Registration opening date and time
- Registration closing date and time
- Manual open or closed registration status

The schedule uses `Africa/Cairo` timezone values and is stored in Supabase. The public page and database registration function read the saved schedule rather than relying only on frontend calculations.

## Available scripts

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

## Verification

Run the frontend checks before committing or deploying:

```bash
npm run lint
npm run build
```

## Vercel deployment

1. Push the repository to GitHub.
2. Import the repository into Vercel.
3. Select Vite as the framework preset.
4. Add these environment variables:

```text
VITE_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY
```

Use the correct `VITE_SUPABASE_PUBLISHABLE_KEY` name in Vercel.

5. Deploy.

The included `vercel.json` rewrites application routes to `index.html`, allowing direct refreshes of `/admin`.

## Supabase setup checklist

- Run `supabase/schema.sql` in the SQL Editor.
- Enable the `pgcrypto` extension.
- Create the admin Supabase Auth account.
- Insert the admin UUID into `public.admin_users`.
- Confirm the frontend environment variables point to the same project.
- Test public registration.
- Test duplicate registration handling.
- Test waiting-list capacity.
- Test admin sign-in and schedule updates.

## Project structure

```text
src/
├── app/
├── components/
│   ├── shared/
│   └── ui/
├── features/
│   ├── admin/
│   └── booking/
├── pages/
├── routes/
├── types/
├── utils/
├── i18n.ts
├── App.tsx
└── main.tsx

supabase/
└── schema.sql

docs/
└── PROJECT_SPEC.md
```

## Documentation

See `docs/PROJECT_SPEC.md` for the detailed business rules, database model, security requirements, and scheduling behavior.
