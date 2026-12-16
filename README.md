# Techive Contests: frontend (React + Vite)

```bash
cp .env.example .env     # VITE_API_URL=http://localhost:8000/api
npm install
npm run dev
npm run build            # output in dist/
```
Deploy `dist/` on Vercel/Netlify as a static site under the contest subdomain. Add a rewrite of all paths to `/index.html` (SPA).

Pages: contests list, signup/login, contest page (register, team, pay), setup check (screen + camera + mic), contest room, leaderboard (`?tv=1` projector mode).

Proctoring needs Chrome or Edge on a laptop/desktop. Phones use the lite track (no prizes).
