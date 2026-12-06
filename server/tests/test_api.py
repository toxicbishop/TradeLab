import json
import pandas as pd
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from server import analyzer, auth, database, main, models
from server.auth import get_current_user
from server.combined import app as combined_app


@pytest.fixture()
def client(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    models.Base.metadata.create_all(bind=engine)

    active_user = {"uid": "user-1", "email": "user1@example.com", "name": "Pranav"}

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    def override_get_current_user():
        return dict(active_user)

    class FakeTicker:
        def __init__(self, symbol: str):
            self.symbol = symbol
            self.info = {
                "shortName": symbol.replace(".NS", ""),
                "regularMarketPrice": 1000.0,
                "regularMarketChange": 15.0,
                "regularMarketChangePercent": 1.5,
                "regularMarketVolume": 500000,
                "fiftyTwoWeekHigh": 1200.0,
                "fiftyTwoWeekLow": 800.0,
            }

        def history(self, period: str = "3mo"):
            closes = [900.0 + i * 5.0 for i in range(20)]
            volumes = [100000] * 17 + [250000, 260000, 270000]
            return pd.DataFrame({"Close": closes, "Volume": volumes})

    main._PRICE_CACHE.clear()
    main._STOCK_CARD_CACHE.clear()
    monkeypatch.setattr(main.yf, "Ticker", FakeTicker)

    main.app.dependency_overrides[database.get_db] = override_get_db
    main.app.dependency_overrides[get_current_user] = override_get_current_user

    with TestClient(main.app) as tc:
        tc.active_user = active_user  # type: ignore[attr-defined]
        yield tc

    main.app.dependency_overrides.clear()


def test_compute_rsi_edge_cases():
    assert analyzer.compute_rsi([100.0, 101.0]) == 50.0
    uptrend = [100.0 + i for i in range(20)]
    assert analyzer.compute_rsi(uptrend) == 100.0
    downtrend = [200.0 - i for i in range(20)]
    assert analyzer.compute_rsi(downtrend) == 0.0


def test_trade_analyzer_rules():
    fomo = analyzer.TradeAnalyzer(100.0, 100.0, 80.0, "down").analyze_loss()
    assert fomo["flag"] == "The FOMO Peak"
    assert fomo["severity"] == "critical"

    knife = analyzer.TradeAnalyzer(100.0, 90.0, 45.0, "up").analyze_loss()
    assert knife["flag"] == "The Falling Knife"

    score = analyzer.TradeAnalyzer(100.0, 90.0, 80.0, "up").get_trade_quality_score()
    assert score == 15


def test_portfolio_trade_and_reset_flow(client):
    # Sync user first
    sync_res = client.post(
        "/users/user-1",
        json={"email": "user1@example.com", "name": "Pranav"},
    )
    assert sync_res.status_code == 200

    # Buy 2 shares @ 1000 = 2000 from default 10,000 cash
    buy_res = client.post(
        "/portfolio/trade",
        json={"ticker": "RELIANCE", "quantity": 2, "action": "BUY"},
    )
    assert buy_res.status_code == 200

    summary = client.get("/portfolio/user-1").json()
    assert summary["virtual_cash"] == 8000.0
    assert len(summary["holdings"]) == 1
    assert summary["holdings"][0]["ticker"] == "RELIANCE"

    history = client.get("/portfolio/history/user-1").json()
    assert len(history) == 1
    assert history[0]["ai_analysis"]
    assert history[0]["volume_trend"] == "up"
    assert isinstance(history[0]["mistakeFlags"], list)

    # Selling more than held returns 400
    bad_sell = client.post(
        "/portfolio/trade",
        json={"ticker": "RELIANCE", "quantity": 5, "action": "SELL"},
    )
    assert bad_sell.status_code == 400

    # Reset restores 10,000 and clears holdings/trades
    reset_res = client.post("/portfolio/reset")
    assert reset_res.status_code == 200
    assert reset_res.json()["virtual_cash"] == 10000.0
    assert client.get("/portfolio/history/user-1").json() == []


def test_groups_create_join_propose_and_vote(client):
    client.post("/users/user-1", json={"email": "u1@example.com", "name": "User One"})

    create_res = client.post(
        "/groups",
        json={"name": "Campus Desk", "initial_contribution": 10000, "vote_mode": "majority"},
    )
    assert create_res.status_code == 200
    group = create_res.json()
    group_id = group["id"]
    invite_code = group["invite_code"]

    # Switch active user to user-2 and join
    client.active_user.update({"uid": "user-2", "email": "u2@example.com", "name": "User Two"})
    client.post("/users/user-2", json={"email": "u2@example.com", "name": "User Two"})
    join_res = client.post("/groups/join", json={"invite_code": invite_code, "contribution": 10000})
    assert join_res.status_code == 200
    assert join_res.json()["virtual_corpus"] == 20000.0

    # Propose BUY 2 shares @ 1000
    prop_res = client.post(
        f"/groups/{group_id}/proposals",
        json={"ticker": "TCS", "action": "BUY", "quantity": 2, "rationale": "Strong margins"},
    )
    assert prop_res.status_code == 200
    prop_id = prop_res.json()["id"]

    # Majority of 2 members = (2 // 2) + 1 = 2 yes votes
    v1 = client.post("/groups/vote", json={"proposal_id": prop_id, "vote": "yes"})
    assert v1.status_code == 200
    assert v1.json()["status"] == "open"

    client.active_user.update({"uid": "user-1", "email": "u1@example.com", "name": "User One"})
    v2 = client.post("/groups/vote", json={"proposal_id": prop_id, "vote": "yes"})
    assert v2.status_code == 200
    assert v2.json()["status"] == "executed"

    detail = client.get(f"/groups/{group_id}").json()
    assert detail["virtual_corpus"] == 18000.0
    assert len(detail["holdings"]) == 1
    assert detail["holdings"][0]["ticker"] == "TCS"


def test_leaderboard_and_combined_routes(client):
    client.post("/users/user-1", json={"email": "u1@example.com", "name": "User One"})
    client.patch("/users/user-1", json={"college": "KSIT"})
    client.get("/portfolio/user-1")

    lb = client.get("/leaderboard").json()
    assert len(lb) == 1
    assert lb[0]["college"] == "KSIT"
    assert lb[0]["value"] == 10000.0

    with TestClient(combined_app) as cc:
        r_api = cc.get("/api/stocks/leaderboard-stocks")
        assert r_api.status_code == 200
        assert len(json.loads(r_api.text)) == 5


def test_http_only_cookie_session_flow(monkeypatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    models.Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    monkeypatch.setattr(
        main,
        "verify_firebase_id_token",
        lambda token: {"uid": "cookie-user", "email": "c@example.com", "name": "Cookie User"}
        if token == "valid-firebase-jwt"
        else (_ for _ in ()).throw(main.HTTPException(status_code=401, detail="Invalid")),
    )
    main.app.dependency_overrides[database.get_db] = override_get_db
    main.app.dependency_overrides.pop(get_current_user, None)

    try:
        with TestClient(main.app) as tc:
            # Unauthenticated request fails
            assert tc.get("/portfolio/cookie-user").status_code == 401

            # Exchange Firebase ID token for HttpOnly cookie
            login_res = tc.post("/auth/session", json={"idToken": "valid-firebase-jwt"})
            assert login_res.status_code == 200
            set_cookie = login_res.headers.get("set-cookie", "")
            assert f"{auth.SESSION_COOKIE_NAME}=" in set_cookie
            assert "httponly" in set_cookie.lower()

            # Cookie authenticates subsequent requests without Bearer header
            port_res = tc.get("/portfolio/cookie-user")
            assert port_res.status_code == 200
            assert port_res.json()["user_id"] == "cookie-user"

            # Tampered cookie is rejected
            assert auth.verify_session_token("tampered.token") is None

            # Logout clears cookie
            logout_res = tc.post("/auth/logout")
            assert logout_res.status_code == 200
            assert tc.get("/portfolio/cookie-user").status_code == 401
    finally:
        main.app.dependency_overrides.clear()
