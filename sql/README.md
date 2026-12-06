# TradeLab SQL Setup

TradeLab creates tables automatically on startup via SQLAlchemy (`server/models.py`), or you can initialize them manually using these scripts.

## Files

- `../schema.sql` — Canonical SQLite schema at the repository root.
- `01_schema_sqlite.sql` — Idempotent SQLite DDL (`users`, `portfolios`, `holdings`, `trades`, `groups`, `group_members`, `group_holdings`, `proposals`, `votes` + indexes).
- `02_schema_postgres.sql` — Equivalent PostgreSQL DDL for deployments using a PostgreSQL `DATABASE_URL`.
- `03_seed_demo.sql` — Optional demo cohort users, holdings, trade journal entries, and a sample `TL-DEMO01` campus group.

## Usage

### SQLite

```bash
sqlite3 prisma/tradelab.db < sql/01_schema_sqlite.sql
# Optional demo data:
sqlite3 prisma/tradelab.db < sql/03_seed_demo.sql
```

### PostgreSQL

```bash
psql "$DATABASE_URL" -f sql/02_schema_postgres.sql
# Optional demo data:
psql "$DATABASE_URL" -f sql/03_seed_demo.sql
```
