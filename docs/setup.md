# Local Setup & Environment Guide

[![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Node 22](https://img.shields.io/badge/Node-22-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![pnpm 12.4.1](https://img.shields.io/badge/pnpm-12.4.1-F69220?logo=pnpm&logoColor=white)](https://pnpm.io/)

Follow these steps to build and run TradeLab locally from a clean clone.

## 1. Prerequisites

* **Node.js `22.x`** and **pnpm `12.4.1`** (`corepack enable` activates the version pinned in `package.json`)
* **Python `3.12.x`** with `venv` / `pip`
* **Git**
* A **Firebase** project (Authentication + Cloud Firestore enabled)
* *(Optional)* A **Google AI Studio** key for Gemini trade explanations (falls back cleanly to rule-based analysis when omitted)

## 2. Clone & Install Dependencies

```bash
git clone https://github.com/toxicbishop/TradeLab.git
cd TradeLab

# Frontend dependencies
pnpm install --frozen-lockfile

# Python backend virtual environment
python -m venv .venv
```

Install Python packages inside `.venv`:

```powershell
# Windows (PowerShell / Git Bash)
.\.venv\Scripts\pip.exe install -r server\requirements.txt -r server\requirements-dev.txt
```

```bash
# macOS / Linux
.venv/bin/pip install -r server/requirements.txt -r server/requirements-dev.txt
```

## 3. Configure Environment Variables

Copy `.env.example` to `.env` at the repository root and fill in your values:

| Variable | Required | Used By | Notes |
| --- | --- | --- | --- |
| `DATABASE_URL` | No | Backend | Defaults to `file:./prisma/tradelab.db` (SQLite); supports `postgresql://...` |
| `GEMINI_API_KEY` | No | Backend | Preferred server-side Gemini key (`NEXT_PUBLIC_GEMINI_API_KEY` is also accepted by FastAPI) |
| `SESSION_SECRET` | Recommended | Backend | HMAC-SHA256 secret for signing the `tradelab_session` `HttpOnly` cookie |
| `FIREBASE_API_KEY` | Fallback | Backend | Fallback Identity Toolkit lookup key if `FIREBASE_PROJECT_ID` is unset |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Yes | Frontend + Backend | Also used by `server/auth.py` to verify Firebase RS256 JWTs locally |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Yes | Frontend | Firebase Web SDK API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Yes | Frontend | `<project-id>.firebaseapp.com` |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Yes | Frontend | `<project-id>.firebasestorage.app` |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Yes | Frontend | Firebase project number |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Yes | Frontend | Firebase Web App ID |
| `NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID` | Optional | Frontend | Google Analytics measurement ID |

> [!TIP]
> You can pull the Firebase Web SDK config directly via the Firebase CLI:
> `firebase login && firebase apps:sdkconfig web --project <your-project-id>`

### Recommended Firebase Setup

1. **Authentication providers:** Enable **Google** and/or **Phone** sign-in in Firebase Console, and add `localhost` to Authorized Domains.
2. **Firestore rules:** Price alerts are stored at `users/{userId}/priceAlerts/{alertId}`. Restrict access to the signed-in owner:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/priceAlerts/{alertId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

## 4. Initialize the Database (Optional)

FastAPI calls `models.Base.metadata.create_all(bind=database.engine)` automatically on startup. If you want to pre-create tables manually or load sample cohort data, use the scripts in [sql/](../sql/README.md):

```bash
# SQLite
sqlite3 prisma/tradelab.db < sql/01_schema_sqlite.sql
sqlite3 prisma/tradelab.db < sql/03_seed_demo.sql   # optional demo data

# PostgreSQL
psql "$DATABASE_URL" -f sql/02_schema_postgres.sql
psql "$DATABASE_URL" -f sql/03_seed_demo.sql       # optional demo data
```

## 5. Run the Development Servers

Start both the FastAPI backend (`127.0.0.1:8000`) and Vite frontend (`localhost:3175`) together:

```bash
pnpm run dev
# Or on Windows Git Bash (avoids cmd.exe "Terminate batch job (Y/N)?" prompts on Ctrl+C):
node scripts/dev.mjs
```

Vite proxies all `/api/*` requests to `http://127.0.0.1:8000` (configured in `vite.config.mts`).

## Troubleshooting

* **`ECONNREFUSED 127.0.0.1:8000`:** Ensure you started the full-stack runner (`node scripts/dev.mjs` or `pnpm run dev`) rather than `pnpm run dev:web` alone, and confirm `.venv` has `server/requirements.txt` installed.
* **`401 Authentication required` after server restart:** If `SESSION_SECRET` is not set in `.env`, the backend generates a random per-process secret on startup; the frontend (`apiFetch`) will automatically refresh the cookie on the next request while Firebase auth is active, or set a fixed `SESSION_SECRET` in `.env`.
* **`Firebase credentials are not set in .env` banner:** Populate the `NEXT_PUBLIC_FIREBASE_*` keys and restart Vite so `import.meta.env` picks them up.
