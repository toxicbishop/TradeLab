# TradeLab Documentation

[![CI](https://github.com/toxicbishop/TradeLab/actions/workflows/ci.yml/badge.svg)](https://github.com/toxicbishop/TradeLab/actions/workflows/ci.yml)
[![CodeQL](https://github.com/toxicbishop/TradeLab/actions/workflows/codeql.yml/badge.svg)](https://github.com/toxicbishop/TradeLab/actions/workflows/codeql.yml)
[![Docker](https://github.com/toxicbishop/TradeLab/actions/workflows/docker.yml/badge.svg)](https://github.com/toxicbishop/TradeLab/actions/workflows/docker.yml)
![License: GPL-3.0-or-later](https://img.shields.io/badge/License-GPL--3.0--or--later-blue.svg)
![Node 22](https://img.shields.io/badge/Node-22-339933?logo=node.js&logoColor=white)
![pnpm 12](https://img.shields.io/badge/pnpm-12.4.1-F69220?logo=pnpm&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript 6](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8.2-646CFF?logo=vite&logoColor=white)
![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?logo=fastapi&logoColor=white)
![SQLite / PostgreSQL](https://img.shields.io/badge/Database-SQLite%20%7C%20PostgreSQL-4479A1?logo=sqlite&logoColor=white)

Welcome to the developer documentation for **TradeLab** — an NSE paper-trading desk, post-trade review journal, and collaborative campus trading platform for students.

## Documentation Index

| Guide | What it covers |
| --- | --- |
| [Local Setup & Environment](setup.md) | Prerequisites, Firebase setup, `.env` variables, SQLite/PostgreSQL setup, running `dev` servers, and troubleshooting |
| [Architecture & Data Model](architecture.md) | System diagram, `HttpOnly` cookie auth sequence, 9-table ER diagram, Trade Autopsy rules, and frontend structure |
| [Backend API Reference](api.md) | All FastAPI endpoints (`/auth`, `/stocks`, `/portfolio`, `/users`, `/leaderboard`, `/groups`, `/ai`) |
| [Testing & Deployment](deployment.md) | Running `vitest` & `pytest`, GitHub Actions CI, unified Docker image, and `docker-compose` |

## High-Level System Flow

```mermaid
flowchart LR
    Browser["Browser (React 19 + Vite)"]
    Auth["Firebase Auth (Google / Phone OTP)"]
    Firestore["Cloud Firestore (Price Alerts)"]
    Proxy["Vite /api Proxy (dev) or server/combined.py (prod)"]
    API["FastAPI Backend (server/main.py)"]
    DB[("SQLite / PostgreSQL")]
    YF["Yahoo Finance (yfinance)"]
    Gemini["Google Gemini API"]

    Browser -->|"Sign in / ID Token"| Auth
    Browser <-->|"Real-time alerts"| Firestore
    Browser -->|"HttpOnly cookie + /api/*"| Proxy
    Proxy --> API
    API <-->|"Users, Portfolios, Trades, Groups"| DB
    API -->|"NSE quotes & 3mo history"| YF
    API -->|"Post-trade review"| Gemini
```

## Core Capabilities

* **Risk-free NSE paper trading:** Every account starts with `₹10,000` virtual cash to trade Indian equities (`.NS` / `.BO`) at live delayed Yahoo Finance quotes.
* **Automated Trade Journal & Autopsy:** Every buy/sell computes 14-period RSI and 3-vs-10-session volume trends (`server/analyzer.py`), flagging patterns such as *The FOMO Peak*, *The Falling Knife*, *Overbought Entry*, and *Missing Stop-Loss* paired with Gemini or rule-based feedback.
* **Campus Groups & Voting:** Students create or join groups via `TL-` invite codes, pool virtual corpus, propose trades with a written thesis, and execute orders once majority or unanimous votes pass.
* **Cohort Rankings & Price Alerts:** Live `/leaderboard` standings filtered globally or by college, plus Firestore-backed price threshold alerts evaluated against live quotes.
