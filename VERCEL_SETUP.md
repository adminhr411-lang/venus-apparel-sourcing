# Vercel Hobby deployment

Deploy this repository as a **Vite** project from the repository root. The site is built to `dist` and the JavaScript files in `api/` are Vercel Serverless Functions; no Express server or `npm start` is required.

- Framework preset: **Vite**
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm ci`
- Root directory: repository root (the directory containing `package.json` and `api/`)

`vercel.json` contains the public Supabase URL and publishable key. Add `SUPABASE_SERVICE_ROLE_KEY` as a **server-only** environment variable in the Vercel project settings. Never expose it in `VITE_*`, source code, or a public repository. Redeploy after changing environment variables.

After deployment, `/api/me` should return JSON (`401` while signed out). If it returns an HTML page or `Not Found`, make sure the entire `api/` directory is present in the deployed repository and that the project root and framework settings above are correct.

## Go-live checks

1. Run `npm ci && npm run build` before deploying.
2. Deploy to Vercel and run `npm run smoke` to check the live homepage, API routes, and logo. To test a different deployment, set `APP_URL` to that deployment's address when running the command.
3. Sign in with the supreme account. Confirm that the connection badge says **Connected**, the dashboard loads, and the Admin Panel lists users and pending requests.
4. Test creating and editing one non-sensitive entry, confirm that the correct User ID appears, and remove that test entry with the supreme account.
5. Test a signup request: it must not grant workspace access until approved. Rejecting it must remove the request.

Transient API failures on read-only requests are retried once; writes are never retried automatically to avoid duplicate entries. If a check fails, inspect the Vercel function logs and Supabase status before using real business data.

## Security blocker before real use

The application authenticates through Supabase and checks each member's enabled sections in its API routes, **but that does not protect direct database requests using the public Supabase key**. The latest audit found that anonymous visitors can read business tables. This must be fixed before entering real private business data.

In the Supabase Dashboard, enable **Row Level Security** on every public business table: `sources`, `factories`, `orders`, `transactions`, `order_details`, `order_schedule`, `order_items`, `source_refs`, `source_ref_phones`, `workspace_users`, `workspace_user_codes`, `workspace_permissions`, `entry_creators`, `activity_logs`, and `signup_requests`. Keep direct anonymous access denied; the Vercel API uses its server-only service role after checking the logged-in user's role and section permissions.

Run `npm run security-check` afterward. It fails if anonymous requests can still read any of the key tables. Do not treat a passing check as a full security audit—also review policies and test approved/disabled users through the app.
