# Vercel Hobby deployment

Deploy this repository as a **Vite** project from the repository root. The site is built to `dist` and the JavaScript files in `api/` are Vercel Serverless Functions; no Express server or `npm start` is required.

- Framework preset: **Vite**
- Build command: `npm run build`
- Output directory: `dist`
- Install command: `npm ci`
- Root directory: repository root (the directory containing `package.json` and `api/`)

`vercel.json` contains the public Supabase URL and publishable key. Add `SUPABASE_SERVICE_ROLE_KEY` as a **server-only** environment variable in the Vercel project settings. Never expose it in `VITE_*`, source code, or a public repository. Redeploy after changing environment variables.

After deployment, `/api/me` should return JSON (`401` while signed out). If it returns an HTML page or `Not Found`, make sure the entire `api/` directory is present in the deployed repository and that the project root and framework settings above are correct.

The application authenticates through Supabase and checks each member's enabled sections in its API routes. Before using real private business data, enable and verify database Row Level Security in Supabase; API permissions alone do not block direct access through the public Supabase key.
