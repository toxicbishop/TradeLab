# Architecture & Data Model

## Authentication & Session Flow

TradeLab uses Firebase Authentication for identity on the client and exchanges the short-lived Firebase ID token for a backend-signed `HttpOnly` cookie (`tradelab_session`).

```mermaid
sequenceDiagram
    actor Student
    participant Client as React App (useAuth / apiFetch)
    participant Firebase as Firebase Auth
    participant API as FastAPI (server/auth.py)

    Student->>Client: Sign in (Google or Phone OTP)
    Client->>Firebase: Authenticate user
    Firebase-->>Client: Firebase ID Token (RS256 JWT)
    Client->>API: POST /api/auth/session { idToken }
    API->>API: Verify RS256 signature via cached Google X.509 certs
    API-->>Client: Set-Cookie: tradelab_session=... (HttpOnly, SameSite=Lax)
    Client->>API: GET /api/portfolio/{uid} (credentials: include)
    API->>API: Verify HMAC-SHA256 session cookie
    API-->>Client: 200 OK + live portfolio valuation
```

If a session cookie expires or the server restarts without a fixed `SESSION_SECRET`, `apiFetch` in `src/lib/api.ts` intercepts a `401`, refreshes the cookie once via `POST /api/auth/session`, and replays the request transparently.

## Database Entity-Relationship Model

All 9 relational tables live in `server/models.py` (mirrored by `schema.sql` and `sql/`):

```mermaid
erDiagram
    USERS ||--o| PORTFOLIOS : owns
    PORTFOLIOS ||--o{ HOLDINGS : contains
    PORTFOLIOS ||--o{ TRADES : records
    USERS ||--o{ GROUP_MEMBERS : joins
    GROUPS ||--o{ GROUP_MEMBERS : has
    GROUPS ||--o{ GROUP_HOLDINGS : holds
    GROUPS ||--o{ PROPOSALS : tracks
    USERS ||--o{ PROPOSALS : submits
    PROPOSALS ||--o{ VOTES : receives
    USERS ||--o{ VOTES : casts

    USERS {
        string id PK
        string name
        string email UK
        string college
        string bio
    }
    PORTFOLIOS {
        string id PK
        string user_id FK
        float virtual_cash
    }
    HOLDINGS {
        string id PK
        string portfolio_id FK
        string ticker
        float quantity
        float avg_buy_price
    }
    TRADES {
        string id PK
        string portfolio_id FK
        string ticker
        string action
        float quantity
        float price
        float rsi_at_trade
        string volume_trend
        string ai_analysis
        string mistake_flags
    }
    GROUPS {
        string id PK
        string name
        string invite_code UK
        string vote_mode
        float virtual_corpus
        string created_by FK
    }
    GROUP_MEMBERS {
        string id PK
        string group_id FK
        string user_id FK
        float units_held
        float contribution
    }
    GROUP_HOLDINGS {
        string id PK
        string group_id FK
        string ticker
        float quantity
        float avg_buy_price
    }
    PROPOSALS {
        string id PK
        string group_id FK
        string proposed_by FK
        string ticker
        string action
        float quantity
        string status
    }
    VOTES {
        string id PK
        string proposal_id FK
        string voter_id FK
        string vote
    }
```

## Trade Autopsy Logic (`server/analyzer.py`)

When `POST /api/portfolio/trade` executes, the backend computes 14-period RSI and 3-session vs 10-session volume trend from 3 months of NSE history, then runs `TradeAnalyzer.analyze_loss()`:

| Flag | Condition | Severity |
| --- | --- | --- |
| `The FOMO Peak` | `rsi > 75` and `volume_trend == "down"` | `critical` |
| `The Falling Knife` | `current_price < entry_price` and `volume_trend == "up"` | `critical` |
| `Overbought Entry` | `rsi > 65` | `warning` |
| `Missing Stop-Loss` | `current_price < entry_price * 0.95` | `warning` |
| `Market Volatility` | Fallback when no mistake pattern fires | `info` |

## Frontend Layout & Code Structure

```text
src/
├── App.tsx                  # Auth gate, lazy routes, search bar, order & alert overlays
├── firebase.ts              # Guarded Firebase initialization (Google, Phone, Firestore)
├── index.css                # Ink-slate dark / paper-warm light tokens + Newsreader/IBM Plex
├── lib/
│   ├── api.ts               # apiFetch with HttpOnly cookies + 401 refresh
│   └── analyzer.ts          # Client-side mirror of TradeAnalyzer rules
├── hooks/
│   ├── useAuth.ts           # Firebase auth state + /api/auth/session cookie exchange
│   ├── usePortfolio.ts      # User sync, portfolio summary, trade execution, reset
│   ├── usePriceAlerts.ts    # Firestore snapshot + live price threshold evaluation
│   ├── useStocks.ts         # Default watchlist, debounced /api/stocks/search, quote loader
│   └── useTheme.ts          # Dark / light theme persistence
└── components/
    ├── Portfolio.tsx        # KPI ledger strip, Recharts valuation chart, weights, holdings
    ├── TradeHistory.tsx     # Journal with Ledger Autopsy Strip
    ├── StockCard.tsx        # NSE watchlist card + 10-session sparkline
    ├── TradePanel.tsx       # Slide-over buy/sell order ticket with holding checks
    ├── Groups.tsx           # Group creation, invite join, trade proposals, voting
    ├── Leaderboard.tsx      # Global & campus cohort standings
    ├── LearningCenter.tsx   # Interactive curriculum modules (persisted in localStorage)
    ├── PriceAlerts.tsx      # Threshold alert modal
    ├── Settings.tsx         # Profile, college tag, auth status, portfolio reset
    └── NotFound.tsx         # Custom 404 route
```

Every route and modal (`Portfolio`, `TradeHistory`, `LearningCenter`, `Groups`, `Leaderboard`, `Settings`, `StockCard`, `TradePanel`, `PriceAlerts`, `NotFound`) is code-split via `React.lazy` and `Suspense`.
