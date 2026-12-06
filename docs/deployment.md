# Testing & Deployment

## Verification Commands

Run all frontend and backend checks locally before pushing:

```powershell
# Frontend lint, TypeScript check, Vitest unit tests, and Vite production build
pnpm run lint
pnpm exec tsc --noEmit
pnpm test
pnpm run build

# Backend syntax check and Pytest suite (using isolated in-memory SQLite + mocked quotes/auth)
.\.venv\Scripts\python.exe -m py_compile server/main.py server/combined.py server/analyzer.py server/auth.py server/models.py server/schemas.py server/database.py
.\.venv\Scripts\pytest.exe -v
```

*(On macOS/Linux replace `.\.venv\Scripts\...` with `.venv/bin/...`.)*

## CI & Automation Workflows (`.github/workflows/`)

| Workflow | Trigger | What it runs |
| --- | --- | --- |
| `ci.yml` | Push & PR on `main`/`master` | `frontend` job (`lint`, `tsc --noEmit`, `pnpm test`, `build`) + `backend` job (`py_compile`, `pytest`) |
| `docker.yml` | Push, PR & `v*.*.*` tags | Builds unified root `Dockerfile` and pushes `ghcr.io/<owner>/<repo>` on non-PR events |
| `codeql.yml` | Push, PR & weekly cron | CodeQL static analysis for `javascript-typescript` and `actions` |
| `dependency-review.yml` | Pull requests | Flags newly introduced vulnerable dependencies |

## Unified Docker Deployment

TradeLab packages both the compiled Vite frontend (`dist/`) and FastAPI (`server/combined.py`) into a single container on port `3175`:

```mermaid
flowchart LR
    S1["Stage 1: node:22-alpine (pnpm run build -> dist/)"] --> S2["Stage 2: python:3.12-slim (FastAPI + dist/ on :3175)"]
    S2 --> Vol["Volume /app/prisma (SQLite persistence)"]
```

Run locally with Docker Compose:

```bash
docker compose up --build
```

`docker-compose.yml` loads `.env` via `env_file`, exposes `http://localhost:3175`, and mounts `tradelab_data:/app/prisma` so SQLite data persists across container restarts.

### Production Hardening Checklist

* Set a strong persistent `SESSION_SECRET` in your deployment environment so `tradelab_session` cookies survive container restarts and multi-worker scaling.
* Set `DATABASE_URL` to a managed PostgreSQL instance for multi-user production traffic (initialize with `sql/02_schema_postgres.sql`).
* Update the domain in `public/robots.txt` and `public/sitemap.xml` if hosting under a custom domain instead of `student-stock-market-analysis.web.app`.
* Ensure `vercel.json` or your reverse proxy forwards `/api/*` to the FastAPI backend if deploying the static `dist/` build separately from the container.
