-- TradeLab SQLite Schema (aligned with server/models.py)
-- Usage: sqlite3 prisma/tradelab.db < sql/01_schema_sqlite.sql

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    hashed_password TEXT NOT NULL DEFAULT '',
    profile_photo TEXT,
    bio TEXT,
    college TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS portfolios (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE,
    virtual_cash REAL NOT NULL DEFAULT 10000.0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS holdings (
    id TEXT PRIMARY KEY,
    portfolio_id TEXT NOT NULL,
    ticker TEXT NOT NULL,
    quantity REAL NOT NULL CHECK (quantity >= 0),
    avg_buy_price REAL NOT NULL CHECK (avg_buy_price >= 0),
    last_updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (portfolio_id) REFERENCES portfolios (id) ON DELETE CASCADE,
    UNIQUE (portfolio_id, ticker)
);

CREATE TABLE IF NOT EXISTS trades (
    id TEXT PRIMARY KEY,
    portfolio_id TEXT NOT NULL,
    ticker TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('BUY', 'SELL')),
    quantity REAL NOT NULL CHECK (quantity > 0),
    price REAL NOT NULL CHECK (price > 0),
    total_value REAL NOT NULL CHECK (total_value >= 0),
    rsi_at_trade REAL,
    volume_trend TEXT,
    ai_analysis TEXT,
    mistake_flags TEXT,
    executed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (portfolio_id) REFERENCES portfolios (id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    invite_code TEXT NOT NULL UNIQUE,
    vote_mode TEXT NOT NULL DEFAULT 'majority' CHECK (vote_mode IN ('majority', 'unanimous')),
    virtual_corpus REAL NOT NULL DEFAULT 30000.0,
    created_by TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS group_members (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    units_held REAL NOT NULL DEFAULT 0.0,
    contribution REAL NOT NULL DEFAULT 0.0,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES groups (id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS group_holdings (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    ticker TEXT NOT NULL,
    quantity REAL NOT NULL CHECK (quantity >= 0),
    avg_buy_price REAL NOT NULL CHECK (avg_buy_price >= 0),
    last_updated DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES groups (id) ON DELETE CASCADE,
    UNIQUE (group_id, ticker)
);

CREATE TABLE IF NOT EXISTS proposals (
    id TEXT PRIMARY KEY,
    group_id TEXT NOT NULL,
    proposed_by TEXT NOT NULL,
    ticker TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('BUY', 'SELL')),
    quantity REAL NOT NULL CHECK (quantity > 0),
    price_at_proposal REAL NOT NULL CHECK (price_at_proposal > 0),
    rationale TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'executed', 'rejected', 'expired')),
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES groups (id) ON DELETE CASCADE,
    FOREIGN KEY (proposed_by) REFERENCES users (id)
);

CREATE TABLE IF NOT EXISTS votes (
    id TEXT PRIMARY KEY,
    proposal_id TEXT NOT NULL,
    voter_id TEXT NOT NULL,
    vote TEXT NOT NULL CHECK (vote IN ('yes', 'no', 'abstain', 'disagree_but_allow')),
    voted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (proposal_id) REFERENCES proposals (id) ON DELETE CASCADE,
    FOREIGN KEY (voter_id) REFERENCES users (id) ON DELETE CASCADE,
    UNIQUE (proposal_id, voter_id)
);

CREATE INDEX IF NOT EXISTS idx_holdings_portfolio_id ON holdings (portfolio_id);
CREATE INDEX IF NOT EXISTS idx_trades_portfolio_executed ON trades (portfolio_id, executed_at DESC);
CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON group_members (user_id);
CREATE INDEX IF NOT EXISTS idx_proposals_group_created ON proposals (group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_votes_proposal_id ON votes (proposal_id);
