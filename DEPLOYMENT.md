# Vercel deployment

The public letter is served as a static site. Answer submissions and the admin dashboard use Vercel Functions with a hosted Neon Postgres database.

## Set up the database and secrets

1. Create a Neon Postgres database and copy its connection string.
2. In Vercel, add these environment variables to the project:
   - `DATABASE_URL`: the Neon connection string.
   - `ADMIN_PASSWORD`: a unique password with at least 16 characters.
   - `ADMIN_SESSION_SECRET`: generate a random secret locally with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`.
3. Keep these values out of source control and chat. The answer table is created automatically when the API is first used.

## Deploy

From the project directory, run:

```powershell
npx vercel@latest login
npx vercel@latest
npx vercel@latest --prod
```

Follow the prompts to link the project. Vercel will provide a public `*.vercel.app` address. The letter is at `/`; the private dashboard is at `/admin`.

The existing `backend/answers.json` is intentionally excluded from deployment and is not copied into the hosted database. New submissions are stored in Neon. For local XAMPP admin login, set `ADMIN_PASSWORD` in the Apache process environment as well.
