# Malaab — Pickup Games (React + Vite + Tailwind CSS)

**Course:** CSC443 Web Programming · Fall 2026 · Section 31
**Institution:** Lebanese American University · Department of Computer Science and Mathematics
**Topic:** 07 — Pickup Games
**Brief reference code:** `CSC443-F26 · T07 · rev A` (from the footer of `topic-07-pickup-games/index.html`; the eight surface pages use `CSC443-F26 · T07 · S01…S08 · rev A`, and the roster reference is `… · C01 · rev A`)

**Team name:** 2KFC

## Team

| Full name | Student ID | Role |
| --- | --- | --- |
| Christian Nehman | 202403544 | Surfaces 05–06 (create / organising) |
| Kevin Assi | 202302666 | Surfaces 01–02 (home / browse) |
| Keven Abi Frem | 202402903 | Surfaces 07–08 (playing / auth) |
| Francois Seif | 202302904 | Surfaces 03–04 (game detail / venue) |

## Live links

| Part | URL |
| --- | --- |
| **Front end** (this repo) | <https://malaab-web-dev-project-2-kfc.vercel.app/> |
| **API** (back-end repo) | <https://malaab-api.onrender.com> — use `/api/health` or `/api/games`; there is no page at `/` |
| **Front-end repo** | <https://github.com/Kevboslayz/Malaab-Web-Dev-Project-2KFC> |
| **API repo** | <https://github.com/Kevboslayz/Malaab-Web-Dev-Project-2KFC-API> |

Both halves are deployed on free plans. The supplied `topic-07-pickup-games/`
design pack is excluded from deployment by `.vercelignore`.

## What the project is

Phase 1 built the eight interfaces and the house rule in the browser. Phase 2
keeps the same front end and puts a real server underneath it: accounts that
exist in MongoDB, data that survives a reload, and rules a user cannot bypass
from developer tools. The API is the authority; the interface still gives fast
feedback. The team plan is in [`PHASE2-PLAN.md`](./PHASE2-PLAN.md).

## Member → files (Phase 2)

| Member | Back end (`malaab-api`) | Front end (this repo) |
| --- | --- | --- |
| Kevin Assi | `src/app.js`, `src/server.js`, `src/config/`, `src/middleware/`, `src/utils/`, `src/models/Venue.js`, `src/models/Game.js`, `src/routes/venues.js`, `src/routes/games.js`, `src/data/`, `src/scripts/seed.js`, `render.yaml` | `src/api/public.ts`, `src/hooks/usePublicGames.ts`, `src/components/ApiGameCard.tsx`, `src/components/AsyncState.tsx`, `src/pages/Home.tsx`, `src/pages/Browse.tsx` |
| Keven Abi Frem | `src/models/User.js`, auth routes/middleware | `src/pages/Auth.tsx`, `src/pages/Playing.tsx`, `src/context/AuthContext.tsx`, `src/api/client.ts` |
| Christian Nehman | `src/routes/gameWrites.js`, ownership middleware | `src/pages/CreateGame.tsx`, `src/pages/Organising.tsx` |
| Francois Seif | `src/models/Signup.js`, `src/routes/signups.js`, house rule | `src/pages/GameDetail.tsx`, `src/pages/Venue.tsx`, `src/components/ApiRoster.tsx` |

Every member commits their own work from their own GitHub account.

### Surface → route → file (Phase 1 surfaces, now API-backed)

| Member | Surface | Route | Source file(s) |
| --- | --- | --- | --- |
| Kevin Assi | 01 Home | `/` | `src/pages/Home.tsx` |
| Kevin Assi | 02 Browse | `/games` | `src/pages/Browse.tsx`, `src/components/FilterBar.tsx` |
| Francois Seif | 03 Game detail | `/games/:id` | `src/pages/GameDetail.tsx`, `src/components/ApiRoster.tsx` |
| Francois Seif | 04 Venue | `/venues/:id` | `src/pages/Venue.tsx` |
| Christian Nehman | 05 Start a game | `/create` | `src/pages/CreateGame.tsx`, `src/components/Field.tsx` |
| Christian Nehman | 06 Organising | `/my-games/organising` | `src/pages/Organising.tsx` |
| Keven Abi Frem | 07 Playing | `/my-games/playing` | `src/pages/Playing.tsx` |
| Keven Abi Frem | 08 Sign in / sign up | `/signin`, `/signup` | `src/pages/Auth.tsx` |

Shared infrastructure: `src/App.tsx`, `src/components/Layout.tsx`,
`src/components/GameCard.tsx`, `src/components/ApiGameCard.tsx`,
`src/components/ui.ts`, `src/components/ConfirmDialog.tsx`, `src/App.tsx`,
`src/api/public.ts`, `src/api/client.ts`, `vercel.json`, `src/data/status.ts`,
`src/components/StatusScreen.tsx`.

## How to run the whole thing locally

You need Node.js 22 LTS (20.19+ works), npm 10+, Git and a MongoDB Atlas
connection (a local MongoDB also works).

### 1. API — terminal 1

```powershell
git clone https://github.com/Kevboslayz/Malaab-Web-Dev-Project-2KFC-API.git
cd Malaab-Web-Dev-Project-2KFC-API
npm install
Copy-Item .env.example .env       # fill in the values
npm run seed                      # venues, games, 19 users, 54 signups
npm run dev                       # http://127.0.0.1:4000/api/health
```

### 2. Front end — terminal 2

```powershell
git clone https://github.com/Kevboslayz/Malaab-Web-Dev-Project-2KFC.git
cd Malaab-Web-Dev-Project-2KFC
npm install
Copy-Item .env.example .env.local
# in .env.local: VITE_API_URL=http://127.0.0.1:4000
npx vite --host 127.0.0.1 --port 5173
```

Open <http://127.0.0.1:5173/>. `npm run build` type-checks and builds the
production bundle; `npx vite preview` serves it.

### Environment variables (names only — never commit values)

| Name | Where | Purpose |
| --- | --- | --- |
| `PORT` | API `.env` / Render | Listening port (Render supplies its own) |
| `MONGODB_URI` | API `.env` / Render | MongoDB Atlas SRV URI, or local `mongodb://127.0.0.1:27017/malaab` |
| `CLIENT_ORIGIN` | API `.env` / Render | Exact browser origins allowed by CORS, comma-separated |
| `JWT_SECRET` | API `.env` / Render | Signs JWTs; changing it signs everyone out |
| `SEED_PASSWORD` | API `.env` (optional) | Password for seeded users, default `malaab2026` |
| `VITE_API_URL` | front-end `.env.local` / Vercel **Config** variable | API origin baked into the browser build |

`.env`, `.env.*` and `.env.local` are gitignored and excluded from Vercel
uploads.

## Full API documentation

All paths are relative to <https://malaab-api.onrender.com>. Every error is JSON:
`{ "status": 403, "message": "…", "details": { "field": "message" } }`.
Codes: 400 validation, 401 unauthenticated, 403 not allowed, 404 not found,
409 conflict, 413 body too large, 429 rate limited, 500 unexpected. No stack
traces. Protected routes use `Authorization: Bearer <jwt>`; "owner" means the
route loads the record and compares its owner with `req.user._id`.

### Public reads

| Method | Path | Token | Request | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | `/api/health` | no | — | `200 { status, service, uptimeSeconds, time }` | — |
| GET | `/api/venues` | no | `?sport=`, `?area=` | `200 [Venue]` | — |
| GET | `/api/venues/:id` | no | — | `200 Venue` | 404 |
| GET | `/api/games` | no | `?q=`, `?sport=`, `?level=`, `?when=tonight\|next7\|weekend`, `?venueId=` | `200 [GameCard]` with `venue`, `organiser`, `confirmed`, `waiting`, `spotsLeft` | — |
| GET | `/api/games/:id` | no | — | `200` game + `confirmedRoster[]` + `waitlist[]` with derived positions | 404 |
| GET | `/api/games/:id/signups` | no | — | `200 { confirmed[], waiting[], spotsLeft }` | 404 |

### Accounts

| Method | Path | Token | Request body | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | no | `{ name, email, password, preferredSports, phone? }`; `@lau.edu`, password 8–72 | `201 { token, user }` | 400 fields, 409 email used |
| POST | `/api/auth/login` | no | `{ email, password }` | `200 { token, user }` | 400, 401, 429 after 10 tries / 15 min |
| GET | `/api/me` | yes | — | `200 user` | 401 |
| PATCH | `/api/me` | yes | `{ name?, phone?, preferredSports? }` | `200 user` | 400, 401 |
| DELETE | `/api/me` | yes | — | `204` | 401, 409 if still organising or in a game |
| GET | `/api/me/signups` | yes | — | `200` my signups with `queuePosition` | 401 |

### Game writes

| Method | Path | Token | Request body | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/games` | yes | `{ venueId, level, startsAt, durationMinutes?, playersNeeded, costPerPlayer, notes? }` | `201`; organiser from token, sport from venue, organiser confirmed | 400, 401, 404 |
| PATCH | `/api/games/:id` | yes, owner | any editable field | `200` | 400, 401, 403, 404, 409 |
| DELETE | `/api/games/:id` | yes, owner | — | `204` (soft cancel) | 401, 403, 404, 409 |

### Signups / house rule

| Method | Path | Token | Success | Errors |
| --- | --- | --- | --- | --- |
| POST | `/api/signups/games/:id` | yes | `201` confirmed or waitlisted | 400, 401, 404, 409 duplicate |
| POST | `/api/games/:id/signups` | yes | same (client alias) | same |
| DELETE | `/api/signups/games/:id/me` | yes | `200 { cancelled, promoted }` | 401, 404 |
| DELETE | `/api/signups/games/:id/:userId` | yes, organiser | `200 { cancelled, promoted }` | 401, 403, 404 |
| DELETE | `/api/signups/:id` | yes, owner or organiser | `200 { cancelled, promoted }` | 401, 403, 404 |

Cancelling a confirmed signup promotes the earliest waitlisted player
(`signedUpAt`) in the same request. Confirmed never exceeds `playersNeeded`;
queue positions are derived, not stored.

## Database schema and relationships

All collections use string `_id`s matching Phase 1 ids so URLs keep working.

```
users ──1───< games.organiserId      venues ──1───< games.venueId
  │                  │                              │
  └──1───< signups.playerId ─────── games._id ───────┘
```

| Collection | Fields | Notes |
| --- | --- | --- |
| `users` | `_id`, `name`, `email` (unique, `@lau.edu`), `phone`, `preferredSports []`, `passwordHash` (`select: false`), timestamps | bcrypt hash only; never returned |
| `venues` | `_id`, `name`, `area`, `sport`, `maxPlayers`, `surface`, `floodlights`, `pricePerHour`, `format`, `amenities []`, `hours`, `pitches` | Reference data, read-only in the app |
| `games` | `_id`, `venueId` → venues, `organiserId` → users, `sport`, `level`, `startsAt`, `durationMinutes`, `playersNeeded`, `costPerPlayer`, `notes`, `status`, timestamps | open / cancelled / played |
| `signups` | `_id`, `gameId` → games, `playerId` → users, `status`, `signedUpAt`, timestamps | confirmed / waitlisted / cancelled; no stored position |

`spotsLeft` and queue positions are computed in
`malaab-api/src/utils/rosterStats.js` and `src/routes/signups.js` from `signups`.

## Error and status screens

Codes 400/401/403/404/500/503 have their own screens in `src/data/status.ts`,
`src/components/StatusScreen.tsx` and `src/pages/StatusPage.tsx`. Open
`/error/400` … `/error/503`; unknown URLs show 404. The app-wide
`ErrorBoundary` maps thrown errors to the matching screen, falling back to 500.
Designed data-state cards remain on Browse, Playing, Game detail and Venue.

## Security

- **Dependencies:** `npm audit` reports 0 vulnerabilities in both repos.
- **Secrets:** no credentials in git or git history; `.env*` gitignored and
  excluded from Vercel uploads; dashboard variables hold all values.
- **Client:** React escapes rendered values; no `dangerouslySetInnerHTML`,
  `eval`, user-controlled inline styles or external script/font requests.
- **Open redirect:** `safeNext()` in `Auth.tsx` rejects `//host`, `/\host` and
  control characters.
- **Browser-verified:** XSS payload in notes renders inert; redirect payloads
  land on `/`; no external requests; no console errors.
- **Headers/CSP:** `vercel.json` sets `nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy` and a CSP whose `connect-src` permits
  the deployed API origin. The API uses `helmet()`, CORS whitelist, JSON 413,
  rate limits and a single JSON error handler.
- **Auth:** bcrypt hashes, JWT with 7-day expiry, `requireAuth`, server-side 403
  ownership checks, 10-attempt login limiter. Email ownership is not verified
  (not required by the brief); credentials themselves are authenticated.
- **CSRF:** no cookies are used; the token is sent in an Authorization header.

## Significant problems and how they were solved

1. **Vercel deep links 404** — needed canonical rewrite `/(.*)` → `/index.html`;
   `cleanUrls: true` stripped `.html` from the destination, so it was removed.
2. **`VITE_API_URL` not injected** — it was named `VITEAPIURL` and private; Vite
   only exposes `VITE_`-prefixed Config variables at build time. Renamed and
   rebuilt without cache.
3. **CSP blocked cross-origin calls** — `connect-src 'self'` refused Render;
   the API origin was added.
4. **CORS origin mismatch** — `localhost` and `127.0.0.1` differ; both added to
   `CLIENT_ORIGIN`.
5. **Signup auth bypass** — early routes trusted a raw bearer id / body id;
   replaced with `requireAuth` and `req.user._id`.
6. **Stored queue position** — now derived from `signedUpAt` so promotion works.
7. **Client/API route mismatch** — added aliases under `/api/games/:id/signups`
   and `DELETE /api/signups/:id`.
8. **Populated organiser check** — `organiserId` becomes an object after
   `populate`; the client reads `organiserId._id`.
9. **Stale seed dates** — `npm run seed` before a demonstration.
10. **Merge conflict in `routes/index.js`** — merged `main` into the feature
    branch and kept every `router.use` mount; all tests passed.
11. **Render cold starts** — sleep after ~15 min; hit `/api/health` before demo.
12. **Plain-text passwords** — only Phase 1 mock constants remain in the
    browser fallback; the API stores bcrypt hashes only.

## Verification performed

- `npm run build` and `npm audit` clean; API `npm test` **17/17 pass**.
- **26 live browser checks** passed on the deployed site: Home, Browse, Venue,
  game detail (signed-out/member/owner), queue join/leave, confirmed join/drop,
  Playing, all six status screens, 404, 390px layout, no console errors.
- **House rule on the live API:** a temporary game with two spots gave first
  player `confirmed`, second `waitlisted`; cancelling the confirmed signup
  promoted the waiter to `confirmed`; temporary game deleted.
- A fresh account (`live.tester@lau.edu`) was created through the live sign-up
  form, used to join a game, survived a reload, and signed back in successfully.

## Screenshots

Captured from the running app in headless Chrome; mobile shots are at **390px**.

| Surface | Screenshot |
| --- | --- |
| 01 Home | [![Home](docs/screenshots/01-home.png "Home")](docs/screenshots/01-home.png) |
| 02 Browse | [![Browse](docs/screenshots/02-browse.png "Browse")](docs/screenshots/02-browse.png) |
| 03 Game detail — signed out | [![Game detail, signed out](docs/screenshots/03-game-signed-out.png "Game detail, signed out")](docs/screenshots/03-game-signed-out.png) |
| 03 Game detail — organiser | [![Game detail, organiser](docs/screenshots/03-game-organiser.png "Game detail, organiser")](docs/screenshots/03-game-organiser.png) |
| 04 Venue | [![Venue](docs/screenshots/04-venue.png "Venue")](docs/screenshots/04-venue.png) |
| 05 Start a game | [![Create game](docs/screenshots/05-create.png "Create game")](docs/screenshots/05-create.png) |
| 06 Organising | [![Organising](docs/screenshots/06-organising.png "Organising")](docs/screenshots/06-organising.png) |
| 07 Playing | [![Playing](docs/screenshots/07-playing.png "Playing")](docs/screenshots/07-playing.png) |
| 08 Sign in | [![Sign in](docs/screenshots/08-signin.png "Sign in")](docs/screenshots/08-signin.png) |
| 390px — Home | [![Home at 390px](docs/screenshots/mobile-home.png "Home at 390px")](docs/screenshots/mobile-home.png) |
| 390px — Game detail | [![Game detail at 390px](docs/screenshots/mobile-game.png "Game detail at 390px")](docs/screenshots/mobile-game.png) |
| Error — 404 | [![404 screen](docs/screenshots/error-404.png "404 screen")](docs/screenshots/error-404.png) |
| Error — 403 | [![403 screen](docs/screenshots/error-403.png "403 screen")](docs/screenshots/error-403.png) |
