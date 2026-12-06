# Backend API Reference

In local development, Vite proxies `/api/*` → `http://127.0.0.1:8000/*`. In the unified Docker container (`server/combined.py`), FastAPI is mounted directly at `/api`.

Protected endpoints accept either the `HttpOnly` `tradelab_session` cookie (preferred) or `Authorization: Bearer <firebase_id_token>`.

## Authentication

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/session` | Body `{ idToken }` | Verifies Firebase ID token locally and sets `HttpOnly` cookie `tradelab_session` |
| `POST` | `/auth/logout` | None | Clears `tradelab_session` cookie |

## Market Data (`yfinance`, 45s TTL Cache)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/stocks` | Public | Returns the 6 default NSE watchlist equities with price, `%` change, and 10-day trend |
| `GET` | `/stocks/search?q=` | Public | Searches Yahoo Finance for up to 8 NSE equity matches (`ticker`, `name`) |
| `GET` | `/stocks/quote/{ticker}` | Public | Returns live quote, 14-day RSI, volume trend, 52-week high/low, and 10-day trend |
| `GET` | `/stocks/leaderboard-stocks` | Public | Returns trending stock summary data |

## Portfolio & Users

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/portfolio/{user_id}` | Required (`uid == user_id`) | Auto-creates portfolio if missing; returns cash, holdings with live P&L, and totals |
| `GET` | `/portfolio/history/{user_id}` | Required (`uid == user_id`) | Returns up to 50 recent trades with `ai_analysis`, `rsi_at_trade`, `volume_trend`, and `mistakeFlags` |
| `POST` | `/portfolio/trade` | Required | Body `{ ticker, quantity, action: "BUY" \| "SELL" }`; validates funds/shares, records trade & autopsy |
| `POST` | `/portfolio/reset` | Required | Deletes holdings and trades and restores `virtual_cash` to `₹10,000` |
| `GET` | `/users/{user_id}` | Required (`uid == user_id`) | Fetches user profile (`name`, `bio`, `college`, `profile_photo`) |
| `POST` | `/users/{user_id}` | Required (`uid == user_id`) | Upserts user record from Firebase identity `{ email, name }` |
| `PATCH` | `/users/{user_id}` | Required (`uid == user_id`) | Updates optional `name`, `bio`, `college`, `profile_photo` |
| `GET` | `/leaderboard` | Public | Returns top 25 portfolios ranked by live cash + holdings equity |

## Campus Groups & Voting

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/groups?user_id=` | Required (`uid == user_id`) | Lists groups the user belongs to with member counts |
| `POST` | `/groups` | Required | Creates a group with a `TL-XXXXXX` invite code and adds creator as initial member |
| `POST` | `/groups/join` | Required | Body `{ invite_code, contribution }`; joins group and increments `virtual_corpus` |
| `GET` | `/groups/{group_id}` | Required (member) | Returns group details, members, live-valued holdings, and proposals with vote tallies |
| `POST` | `/groups/{group_id}/proposals` | Required (member) | Body `{ ticker, action, quantity, rationale? }`; opens a 48-hour vote |
| `POST` | `/groups/vote` | Required (member) | Body `{ proposal_id, vote: "yes" \| "no" \| "abstain" \| "disagree_but_allow" }`; executes trade when threshold passes |

## AI Trade Analysis

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/ai/analyze-trade` | Public | Returns `{ analysis, flags }` using Gemini when configured or rule-based fallback |
| `POST` | `/ai/autopsy` | Public | Returns `{ rule_based, ai_explanation, score }` for entry/current price, RSI, and volume trend |
