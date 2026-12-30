# Deploy

## 1. API on Render
1. New > Web Service > connect this repository.
2. Language: **Docker**. Root Directory: `backend`.
3. Health Check Path: `/health`.
4. Deploy and copy the URL (for example `https://briefready-api.onrender.com`).

## 2. Frontend on Vercel
1. Add New > Project > this repository.
2. Root Directory: `frontend` (Vite is detected automatically).
3. Environment variable: `VITE_API_BASE_URL` = the Render URL, no trailing slash.
4. Deploy and copy the URL.

## 3. Allow the frontend to call the API
In Render > Environment add `Cors__AllowedOrigins__0` = the Vercel URL, no trailing slash. Redeploy.

## 4. Check
Open the Vercel URL and run the demo in `DEMO.md`. A free Render service sleeps when idle,
so open `<API URL>/health` a few minutes before presenting.
