-- Optional idempotent demo seed data (works on both SQLite >= 3.24 and PostgreSQL)
-- Usage (SQLite):    sqlite3 prisma/tradelab.db < sql/03_seed_demo.sql
-- Usage (Postgres):  psql "$DATABASE_URL" -f sql/03_seed_demo.sql

INSERT INTO users (id, name, email, hashed_password, bio, college)
VALUES
    ('demo-user-arjun', 'Arjun K.', 'arjun.demo@tradelab.local', '', 'Focuses on large-cap IT and banking swing setups.', 'KSIT Bengaluru'),
    ('demo-user-neha', 'Neha R.', 'neha.demo@tradelab.local', '', 'Practises position sizing and pullback entries.', 'KSIT Bengaluru')
ON CONFLICT (id) DO NOTHING;

INSERT INTO portfolios (id, user_id, virtual_cash)
VALUES
    ('demo-port-arjun', 'demo-user-arjun', 6450.0),
    ('demo-port-neha', 'demo-user-neha', 7200.0)
ON CONFLICT (id) DO NOTHING;

INSERT INTO holdings (id, portfolio_id, ticker, quantity, avg_buy_price)
VALUES
    ('demo-hold-1', 'demo-port-arjun', 'TCS', 1.0, 3550.0),
    ('demo-hold-2', 'demo-port-neha', 'INFY', 2.0, 1400.0)
ON CONFLICT (id) DO NOTHING;

INSERT INTO trades (id, portfolio_id, ticker, action, quantity, price, total_value, rsi_at_trade, volume_trend, ai_analysis, mistake_flags)
VALUES
    (
        'demo-trade-1',
        'demo-port-arjun',
        'TCS',
        'BUY',
        1.0,
        3550.0,
        3550.0,
        52.4,
        'up',
        'Entered TCS at Rs. 3550.00 with neutral RSI (52.4) and rising volume. Set a 3-5% stop-loss level before adding size.',
        '[{"flag":"Market Volatility","severity":"info","lesson":"Standard market entry with balanced momentum.","fix":"Review stop-loss placement before your next trade."}]'
    ),
    (
        'demo-trade-2',
        'demo-port-neha',
        'INFY',
        'BUY',
        2.0,
        1400.0,
        2800.0,
        48.1,
        'up',
        'Entered INFY at Rs. 1400.00 near neutral momentum. Maintain risk discipline across sectors.',
        '[{"flag":"Market Volatility","severity":"info","lesson":"Standard market entry with balanced momentum.","fix":"Review stop-loss placement before your next trade."}]'
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO groups (id, name, invite_code, vote_mode, virtual_corpus, created_by)
VALUES
    ('demo-group-ksit', 'KSIT Market Lab', 'TL-DEMO01', 'majority', 20000.0, 'demo-user-arjun')
ON CONFLICT (id) DO NOTHING;

INSERT INTO group_members (id, group_id, user_id, units_held, contribution)
VALUES
    ('demo-gm-1', 'demo-group-ksit', 'demo-user-arjun', 100.0, 10000.0),
    ('demo-gm-2', 'demo-group-ksit', 'demo-user-neha', 100.0, 10000.0)
ON CONFLICT (id) DO NOTHING;
