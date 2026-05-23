# MDPC Ladder League

A weekly ladder league management portal for a private club — handles player rosters, weekly scores, rankings, game sheet generation, and admin tools.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/ladder run dev` — run the frontend (port 19455)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — session signing secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + shadcn/ui + TanStack Query
- API: Express 5 + express-session + bcryptjs
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — single source of truth for all API contracts
- `lib/db/src/schema/` — DB schema (users, players, weekly_scores, game_sessions, game_session_players)
- `artifacts/api-server/src/routes/` — Express route handlers (auth, players, scores, rankings, games)
- `artifacts/api-server/src/lib/seed.ts` — seeds the MDPC-Ladder-Admin account on startup
- `artifacts/ladder/src/` — React frontend (pages, components, auth context)

## Architecture decisions

- Sessions use PostgreSQL via `connect-pg-simple` — sessions survive server restarts
- Scores stored as 10 explicit columns (week1..week10) per player for simplicity; sliding window logic lives in the POST /scores/submit route
- Rankings are stored as `rank` + `previousRank` on the players table; the publish endpoint recalculates and writes both, capped at 20% movement
- Game group formation: fills groups of 5 first, then handles remainders; groups of 4 go to 15 pts, 5 go to 11 pts
- BYE assignment in 5-player groups: each player sits out one match against their rank-mirror opponent

## Product

- **Login**: Username/password auth. Pre-seeded admin: `MDPC-Ladder-Admin` / `MDPC4me!`
- **Players tab**: Alphabetical roster with email editing and deletion; add new players
- **Rankings tab**: Rank-ordered list with average score, previous rank, and up/down movement arrows sized by magnitude; Publish Rankings button recalculates and emails
- **Games tab**: Check who's playing this week, generate groups of 4 or 5, print individual or all game sheets
- **Scores tab**: Enter that week's scores per player; Submit adds to first empty week slot; if full, week 1 drops and scores slide
- **Admin tab**: Editable grid of all 10 weeks of scores for all players

## User preferences

- Login: `MDPC-Ladder-Admin` / `MDPC4me!`
- No emojis in the UI

## Gotchas

- After any OpenAPI spec change, re-run codegen before using updated types
- The session table (`session`) is auto-created by `connect-pg-simple` on first server start
- Rankings movement is capped at 20% of total players per publish cycle (server-enforced)
- 5-player game groups show "BYE" where a player doesn't compete; 4-player groups have no BYEs
