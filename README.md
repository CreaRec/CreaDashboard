# CreaDashboard

Home dashboard for utility expenses, reminders, and notes.

## Stack

- **Frontend:** React + Webpack + TypeScript + Tailwind CSS + Recharts
- **Backend:** Node.js + Express + TypeScript + Prisma + Temporal

## Getting started

```bash
npm install
npm run dev
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:3001
- Temporal UI (dev): http://localhost:8080

Local Postgres/Temporal: `npm run db:up` (uses [`docker-compose.yml`](docker-compose.yml)).

## Testing

```bash
npm test
```

## Temporal utility syncs

Utility integrations (Smart Meter Texas, Champion Energy, WaterSmart, Atmos Energy,
water restrictions) run as Temporal schedules in the worker and write to Postgres.

- A real sync failure is recorded in the DB (`status=error`) and the workflow ends
  as **Failed** so Temporal UI/metrics show it. Schedules keep running
  (`pauseOnFailure: false`, overlap `SKIP`).
- Activity retries: up to 3 attempts with exponential backoff. Auth/parse errors
  (`SmtAuthError`, `WaterSmartAuthError`, `AtmosAuthError`, `AtmosParseError`,
  `ChampionAuthError`) are non-retryable.
- **SMT ODR is optional:** after monthly/interval usage is saved, an ODR timeout
  or failure is logged as `partial` and does **not** fail the workflow.
- Namespace history retention defaults to **14 days**. On worker startup the
  worker creates/updates `TEMPORAL_NAMESPACE` with
  `TEMPORAL_RETENTION_DAYS` (idempotent).
- Grafana persistent-failure probe: `GET /api/utilities/sync-health` (same
  `/api` path via nginx). `failing=1` only when
  `consecutiveFailures >= SYNC_FAILING_MIN_CONSECUTIVE` (default 3) **and**
  `hoursSinceSuccess` is past the per-source threshold (or never succeeded).
  SMT `partial` counts as success.

| Env var | Default | Purpose |
|---------|---------|---------|
| `SYNC_FAILING_MIN_CONSECUTIVE` | `3` | Min consecutive `error` runs before `failing` can be 1 |
| `SYNC_HEALTH_THRESHOLD_HOURS_SMT` | `6` | SMT hours-since-success threshold |
| `SYNC_HEALTH_THRESHOLD_HOURS_WATER` | `24` | WaterSmart threshold |
| `SYNC_HEALTH_THRESHOLD_HOURS_CHAMPION` | `48` | Champion threshold |
| `SYNC_HEALTH_THRESHOLD_HOURS_ATMOS` | `48` | Atmos threshold |
| `SYNC_HEALTH_THRESHOLD_HOURS_RESTRICTIONS` | `48` | Restrictions threshold |

### Smart Meter Texas

Hourly Temporal sync pulls monthly + interval usage as the primary result. On-demand
reads (ODR) are optional: a timeout or failure is logged as `partial` and does not
fail the sync after usage data is saved. The schedule overlap policy remains `SKIP`.

| Env var | Default | Purpose |
|---------|---------|---------|
| `SMT_USERNAME` / `SMT_PASSWORD` | — | Portal credentials (required to enable SMT) |
| `SMT_ESIID` | — | Optional meter ESIID override |
| `SMT_SYNC_INTERVAL_MINUTES` | `60` | Temporal schedule interval |
| `SMT_ODR_MIN_INTERVAL_HOURS` | `4` | Skip ODR when last successful read is newer |
| `SMT_ODR_MAX_WAIT_MS` | `180000` | Total ODR status-poll budget (~3 minutes) |
| `SMT_ODR_POLL_INTERVAL_MS` | `15000` | Delay between ODR status polls |
| `SMT_INTERVAL_LOOKBACK_DAYS` | `5` | Rolling local-day window for 15-min intervals |
| `ELECTRICITY_RATE_PER_KWH` | — | Estimated cost when Champion bills are absent |
| `TEMPORAL_RETENTION_DAYS` | `14` | Workflow history retention for the Temporal namespace |

## Project structure

```
CreaDashboard/
├── frontend/              # React dashboard UI
├── backend/               # Express API + Temporal worker
├── deploy/nginx/          # nginx config for the web container
├── docs/                  # Docker / server notes
├── scripts/               # local dev helpers
├── Dockerfile.backend     # API + worker + migrate image
├── Dockerfile.web         # nginx + frontend image
├── docker-compose.yml     # local infra only
└── docker-compose.prod.yml  # full production stack
```

## Deployment (Debian server, LAN-only)

Production is fully Dockerized: API, Temporal worker, migrate, web (nginx),
Postgres, Temporal server, and Temporal UI. Releases go through GHCR; GitHub
Actions runs `docker compose pull && up -d` on the server.

| Service | URL |
|---------|-----|
| Dashboard | http://192.168.1.135:3080 |
| Temporal UI | http://192.168.1.135:8080 |

See [docs/docker.md](docs/docker.md) for bootstrap, `.env`, cutover from systemd,
and day-to-day commands.

### GitHub Actions CI/CD

**On every push and pull request:** `npm ci`, `npm test`, and smoke-build both
Docker images (no push).

**On push to `main` only:** publish both images to GHCR (`main` + `sha-<short>`),
join Tailscale (`tag:ci`), SCP `docker-compose.prod.yml`, update `IMAGE_TAG`, then `pull && up -d`.

Required GitHub Secrets:

| Secret | Purpose |
|--------|---------|
| `DEPLOY_SSH_KEY` | Private deploy key |
| `DEPLOY_HOST` | Tailscale IP or MagicDNS hostname (for example `100.118.169.52`) |
| `DEPLOY_USER` | SSH user |
| `TS_OAUTH_CLIENT_ID` | Tailscale OAuth client ID (Trust credentials) for ephemeral CI nodes |
| `TS_OAUTH_SECRET` | Tailscale OAuth client secret (Trust credentials) |

Actions never overwrites the server `.env` except `IMAGE_TAG`. Prisma migrations
run via the one-shot `migrate` compose service (`prisma migrate deploy`).
