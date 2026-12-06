-- TradeLab PostgreSQL Schema (aligned with server/models.py)
-- Usage: psql "$DATABASE_URL" -f sql/02_schema_postgres.sql

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(128) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    hashed_password VARCHAR(255) NOT NULL DEFAULT '',
    profile_photo TEXT,
    bio TEXT,
    college VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS portfolios (
    id VARCHAR(128) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    virtual_cash DOUBLE PRECISION NOT NULL DEFAULT 10000.0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS holdings (
    id VARCHAR(128) PRIMARY KEY,
    portfolio_id VARCHAR(128) NOT NULL REFERENCES portfolios (id) ON DELETE CASCADE,
    ticker VARCHAR(32) NOT NULL,
    quantity DOUBLE PRECISION NOT NULL CHECK (quantity >= 0),
    avg_buy_price DOUBLE PRECISION NOT NULL CHECK (avg_buy_price >= 0),
    last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (portfolio_id, ticker)
);

CREATE TABLE IF NOT EXISTS trades (
    id VARCHAR(128) PRIMARY KEY,
    portfolio_id VARCHAR(128) NOT NULL REFERENCES portfolios (id) ON DELETE CASCADE,
    ticker VARCHAR(32) NOT NULL,
    action VARCHAR(4) NOT NULL CHECK (action IN ('BUY', 'SELL')),
    quantity DOUBLE PRECISION NOT NULL CHECK (quantity > 0),
    price DOUBLE PRECISION NOT NULL CHECK (price > 0),
    total_value DOUBLE PRECISION NOT NULL CHECK (total_value >= 0),
    rsi_at_trade DOUBLE PRECISION,
    volume_trend VARCHAR(32),
    ai_analysis TEXT,
    mistake_flags TEXT,
    executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS groups (
    id VARCHAR(128) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    invite_code VARCHAR(32) NOT NULL UNIQUE,
    vote_mode VARCHAR(16) NOT NULL DEFAULT 'majority' CHECK (vote_mode IN ('majority', 'unanimous')),
    virtual_corpus DOUBLE PRECISION NOT NULL DEFAULT 30000.0,
    created_by VARCHAR(128) NOT NULL REFERENCES users (id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS group_members (
    id VARCHAR(128) PRIMARY KEY,
    group_id VARCHAR(128) NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
    user_id VARCHAR(128) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    units_held DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    contribution DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS group_holdings (
    id VARCHAR(128) PRIMARY KEY,
    group_id VARCHAR(128) NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
    ticker VARCHAR(32) NOT NULL,
    quantity DOUBLE PRECISION NOT NULL CHECK (quantity >= 0),
    avg_buy_price DOUBLE PRECISION NOT NULL CHECK (avg_buy_price >= 0),
    last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (group_id, ticker)
);

CREATE TABLE IF NOT EXISTS proposals (
    id VARCHAR(128) PRIMARY KEY,
    group_id VARCHAR(128) NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
    proposed_by VARCHAR(128) NOT NULL REFERENCES users (id),
    ticker VARCHAR(32) NOT NULL,
    action VARCHAR(4) NOT NULL CHECK (action IN ('BUY', 'SELL')),
    quantity DOUBLE PRECISION NOT NULL CHECK (quantity > 0),
    price_at_proposal DOUBLE PRECISION NOT NULL CHECK (price_at_proposal > 0),
    rationale TEXT,
    status VARCHAR(16) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'executed', 'rejected', 'expired')),
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS votes (
    id VARCHAR(128) PRIMARY KEY,
    proposal_id VARCHAR(128) NOT NULL REFERENCES proposals (id) ON DELETE CASCADE,
    voter_id VARCHAR(128) NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    vote VARCHAR(24) NOT NULL CHECK (vote IN ('yes', 'no', 'abstain', 'disagree_but_allow')),
    voted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (proposal_id, voter_id)
);

CREATE INDEX IF NOT EXISTS idx_holdings_portfolio_id ON holdings (portfolio_id);
CREATE INDEX IF NOT EXISTS idx_trades_portfolio_executed ON trades (portfolio_id, executed_at DESC);
CREATE INDEX IF NOT EXISTS idx_group_members_user_id ON group_members (user_id);
CREATE INDEX IF NOT EXISTS idx_proposals_group_created ON proposals (group_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_votes_proposal_id ON votes (proposal_id);
