from fastapi import FastAPI, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
import yfinance as yf
import requests
import json
import os
import random
import string
import time
from datetime import datetime, timedelta
import google.generativeai as genai
from dotenv import load_dotenv

try:
    # Supports `uvicorn server.main:app` when launched from the repository root.
    from . import models, schemas, database, analyzer
    from .auth import (
        SESSION_COOKIE_NAME,
        SESSION_TTL_SECONDS,
        create_session_token,
        get_current_user,
        verify_firebase_id_token,
    )
except ImportError:
    # Supports `uvicorn main:app --reload` when launched inside server/.
    import models, schemas, database, analyzer
    from auth import (
        SESSION_COOKIE_NAME,
        SESSION_TTL_SECONDS,
        create_session_token,
        get_current_user,
        verify_firebase_id_token,
    )

load_dotenv(os.path.join(database.BASE_DIR, ".env"))

app = FastAPI()

models.Base.metadata.create_all(bind=database.engine)

api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("NEXT_PUBLIC_GEMINI_API_KEY", "")
if api_key:
    genai.configure(api_key=api_key)

_CACHE_TTL_SECONDS = 45.0
_STOCK_CARD_CACHE: dict[str, tuple[float, dict]] = {}
_PRICE_CACHE: dict[str, tuple[float, float]] = {}


def _compute_volume_trend(hist) -> str:
    if hist is None or hist.empty or "Volume" not in hist or len(hist) < 4:
        return "neutral"
    volumes = hist["Volume"].tolist()
    recent_vol = sum(volumes[-3:]) / 3.0
    window = volumes[-10:] if len(volumes) >= 10 else volumes
    baseline_vol = sum(window) / len(window)
    if baseline_vol <= 0:
        return "neutral"
    return "up" if recent_vol > baseline_vol else "down"


def _get_live_price(ticker: str, fallback: float = 0.0) -> float:
    ticker_ns = ticker.upper()
    if not (ticker_ns.endswith(".NS") or ticker_ns.endswith(".BO")):
        ticker_ns += ".NS"

    now = time.monotonic()
    cached = _PRICE_CACHE.get(ticker_ns)
    if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    try:
        info = yf.Ticker(ticker_ns).info
        price = float(info.get("regularMarketPrice") or info.get("currentPrice") or fallback or 0.0)
        if price > 0:
            _PRICE_CACHE[ticker_ns] = (now, price)
            return price
    except Exception:
        pass
    return fallback


def _build_trade_analysis(
    ticker: str,
    action: str,
    price: float,
    quantity: float,
    total_value: float,
    rsi: float,
    volume_trend: str,
    autopsy: dict,
) -> str:
    if api_key and api_key != "dummy_key":
        try:
            model = genai.GenerativeModel("gemini-1.5-flash")
            prompt = (
                f"You are an equity mentor inside TradeLab. In 2 concise sentences (under 55 words), "
                f"review this student paper trade: {action} {quantity:.4f} shares of {ticker} at ₹{price:.2f} "
                f"(total ₹{total_value:.2f}), RSI {rsi:.1f}, volume trend {volume_trend}. "
                f"Be specific and practical with no exclamation marks."
            )
            response = model.generate_content(prompt)
            text = (response.text or "").strip()
            if text:
                return text
        except Exception:
            pass

    if autopsy.get("flag") and autopsy["flag"] != "Market Volatility":
        return f"{autopsy['lesson']} {autopsy['fix']}"

    if action == "BUY":
        return (
            f"Entered {ticker} at ₹{price:.2f} with RSI at {rsi:.1f} and {volume_trend} volume. "
            f"Set a 3-5% stop-loss level and note what would invalidate your thesis."
        )
    return (
        f"Closed {quantity:.4f} shares of {ticker} at ₹{price:.2f} (RSI {rsi:.1f}). "
        f"Compare the exit against your entry plan and position size."
    )


# ─────────────────────────────────────────────────────────────────────────────
# Auth Session  (HttpOnly cookie exchange)
# ─────────────────────────────────────────────────────────────────────────────

@app.post("/auth/session")
def create_auth_session(
    req: schemas.SessionLoginRequest,
    request: Request,
    response: Response,
):
    user = verify_firebase_id_token(req.idToken)
    session_token = create_session_token(user)
    is_https = (
        request.url.scheme == "https"
        or request.headers.get("x-forwarded-proto", "").lower() == "https"
    )
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=session_token,
        max_age=SESSION_TTL_SECONDS,
        httponly=True,
        samesite="lax",
        secure=is_https,
        path="/",
    )
    return user


@app.post("/auth/logout")
def clear_auth_session(response: Response):
    response.delete_cookie(key=SESSION_COOKIE_NAME, path="/", samesite="lax")
    return {"message": "Logged out"}


# ─────────────────────────────────────────────────────────────────────────────
# Stocks  (public — no auth required)
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/stocks", response_model=List[schemas.StockListResponse])
def get_stocks():
    tickers = ['RELIANCE.NS', 'TCS.NS', 'INFY.NS', 'BAJFINANCE.NS', 'HDFCBANK.NS', 'TATAMOTORS.NS']
    results = []
    now = time.monotonic()

    for ticker in tickers:
        cached = _STOCK_CARD_CACHE.get(ticker)
        if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
            results.append(cached[1])
            continue
        try:
            stock = yf.Ticker(ticker)
            info = stock.info
            hist = stock.history(period="1mo")
            if hist.empty:
                continue

            trend = hist['Close'].tail(10).tolist()
            price = float(info.get("regularMarketPrice", info.get("currentPrice", 0.0)) or 0.0)
            item = {
                "ticker": ticker.replace(".NS", ""),
                "name": info.get("shortName", ticker),
                "price": price,
                "change": float(info.get("regularMarketChangePercent", 0.0) or 0.0),
                "trend": trend
            }
            _STOCK_CARD_CACHE[ticker] = (now, item)
            if price > 0:
                _PRICE_CACHE[ticker] = (now, price)
            results.append(item)
        except Exception as e:
            print(f"Failed to fetch {ticker}: {e}")
    return results

@app.get("/stocks/leaderboard-stocks")
def get_leaderboard_stocks():
    return [
        {"ticker": "RELIANCE", "trades": 142, "change_pct": 1.2},
        {"ticker": "TCS", "trades": 118, "change_pct": -0.5},
        {"ticker": "INFY", "trades": 97, "change_pct": 0.8},
        {"ticker": "BAJFINANCE", "trades": 84, "change_pct": 2.1},
        {"ticker": "HDFCBANK", "trades": 76, "change_pct": -0.3},
    ]

@app.get("/stocks/search")
def search_stocks(q: str):
    if not q or not q.strip():
        raise HTTPException(status_code=400, detail="Query parameter 'q' is required")
    try:
        url = "https://query2.finance.yahoo.com/v1/finance/search"
        headers = {'User-Agent': 'Mozilla/5.0'}
        response = requests.get(url, params={"q": q.strip()}, headers=headers, timeout=5)
        data = response.json()
        quotes = data.get("quotes", [])

        results = []
        seen = set()
        for quote in quotes:
            symbol = quote.get("symbol", "")
            if quote.get("exchange") == "NSI" or symbol.endswith(".NS"):
                clean_ticker = symbol.replace(".NS", "")
                if clean_ticker and clean_ticker not in seen:
                    seen.add(clean_ticker)
                    results.append({
                        "ticker": clean_ticker,
                        "name": quote.get("shortname", quote.get("longname", clean_ticker)),
                    })
        return results[:8]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/stocks/quote/{ticker}", response_model=schemas.StockQuote)
def get_quote(ticker: str):
    ns_ticker = ticker.upper()
    if not (ns_ticker.endswith(".NS") or ns_ticker.endswith(".BO")):
        ns_ticker += ".NS"
    
    try:
        stock = yf.Ticker(ns_ticker)
        info = stock.info
        hist = stock.history(period="3mo")
        
        if hist.empty or len(hist) < 14:
            raise HTTPException(status_code=404, detail=f"Insufficient data for {ticker}")
        
        closes = hist['Close'].tolist()
        volumes = hist['Volume'].tolist()
        
        rsi = analyzer.compute_rsi(closes)
        
        recent_vol = sum(volumes[-3:]) / 3.0
        baseline_vol = sum(volumes[-10:]) / 10.0
        volume_trend = "up" if recent_vol > baseline_vol else "down"
        
        return {
            "ticker": ticker.upper(),
            "name": info.get("shortName", ticker.upper()),
            "price": info.get("regularMarketPrice", info.get("currentPrice", 0.0)),
            "change": info.get("regularMarketChange", 0.0),
            "change_pct": info.get("regularMarketChangePercent", 0.0),
            "volume": info.get("regularMarketVolume", info.get("volume", 0)),
            "rsi": rsi,
            "volumeTrend": volume_trend,
            "high_52w": info.get("fiftyTwoWeekHigh", 0.0),
            "low_52w": info.get("fiftyTwoWeekLow", 0.0),
            "trend": closes[-10:],
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─────────────────────────────────────────────────────────────────────────────
# Portfolio  (auth-protected)
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/portfolio/{user_id}", response_model=schemas.PortfolioSummaryResponse)
def get_portfolio_summary(
    user_id: str,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["uid"] != user_id:
        raise HTTPException(status_code=403, detail="Access denied: you can only view your own portfolio.")

    portfolio = db.query(models.Portfolio).filter(models.Portfolio.user_id == user_id).first()
    
    if not portfolio:
        portfolio = models.Portfolio(user_id=user_id, virtual_cash=10000.0)
        db.add(portfolio)
        db.commit()
        db.refresh(portfolio)
        return {
            "user_id": user_id,
            "virtual_cash": 10000.0,
            "holdings": [],
            "total_invested": 0.0,
            "total_current_value": 0.0,
            "total_pnl": 0.0,
            "total_pnl_pct": 0.0
        }
    
    holdings_out = []
    total_invested = 0.0
    total_current_val = 0.0
    
    for h in portfolio.holdings:
        cur_price = _get_live_price(h.ticker, fallback=h.avg_buy_price)
        
        invested = h.quantity * h.avg_buy_price
        current_val = h.quantity * cur_price
        pnl = current_val - invested
        pnl_pct = (pnl / invested) * 100 if invested else 0.0
        
        total_invested += invested
        total_current_val += current_val
        
        holdings_out.append({
            "ticker": h.ticker,
            "quantity": h.quantity,
            "avg_buy_price": h.avg_buy_price,
            "current_price": round(cur_price, 2),
            "pnl": round(pnl, 2),
            "pnl_pct": round(pnl_pct, 2)
        })
        
    total_pnl = total_current_val - total_invested
    total_pnl_pct = (total_pnl / total_invested) * 100 if total_invested else 0.0
    
    return {
        "user_id": user_id,
        "virtual_cash": round(portfolio.virtual_cash, 2),
        "holdings": holdings_out,
        "total_invested": round(total_invested, 2),
        "total_current_value": round(total_current_val, 2),
        "total_pnl": round(total_pnl, 2),
        "total_pnl_pct": round(total_pnl_pct, 2)
    }

@app.get("/portfolio/history/{user_id}")
def get_portfolio_history(
    user_id: str,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["uid"] != user_id:
        raise HTTPException(status_code=403, detail="Access denied: you can only view your own trade history.")

    portfolio = db.query(models.Portfolio).filter(models.Portfolio.user_id == user_id).first()
    if not portfolio:
        return []
        
    trades = db.query(models.Trade).filter(models.Trade.portfolio_id == portfolio.id).order_by(models.Trade.executed_at.desc()).limit(50).all()
    
    results = []
    for t in trades:
        parsed_flags = []
        if t.mistake_flags:
            try:
                parsed_flags = json.loads(t.mistake_flags)
            except Exception:
                parsed_flags = []
        results.append({
            "id": t.id,
            "portfolio_id": t.portfolio_id,
            "ticker": t.ticker,
            "action": t.action,
            "quantity": t.quantity,
            "price": t.price,
            "total_value": t.total_value,
            "rsi_at_trade": t.rsi_at_trade,
            "volume_trend": t.volume_trend,
            "ai_analysis": t.ai_analysis,
            "mistake_flags": t.mistake_flags,
            "mistakeFlags": parsed_flags,
            "executed_at": t.executed_at.isoformat()
        })
    return results

@app.post("/portfolio/trade")
def execute_trade(
    trade: schemas.TradeRequest,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    # user_id is derived exclusively from the verified token — never from the request body.
    user_id = current_user["uid"]

    portfolio = db.query(models.Portfolio).filter(models.Portfolio.user_id == user_id).first()
    if not portfolio:
        portfolio = models.Portfolio(user_id=user_id, virtual_cash=10000.0)
        db.add(portfolio)
        db.commit()
        db.refresh(portfolio)
        
    ticker_ns = f"{trade.ticker}.NS" if not (trade.ticker.endswith(".NS") or trade.ticker.endswith(".BO")) else trade.ticker
    
    try:
        stock = yf.Ticker(ticker_ns)
        info = stock.info
        price = float(info.get("regularMarketPrice", info.get("currentPrice", 0.0)) or 0.0)
        if price <= 0:
            raise HTTPException(status_code=400, detail=f"Live quote unavailable for {trade.ticker}")
        
        hist = stock.history(period="3mo")
        closes = hist['Close'].tolist() if not hist.empty else []
        rsi = analyzer.compute_rsi(closes)
        volume_trend = _compute_volume_trend(hist)
        
        total_value = price * trade.quantity
        
        if trade.action == "BUY":
            if portfolio.virtual_cash < total_value:
                raise HTTPException(status_code=400, detail=f"Insufficient cash. Need ₹{total_value:.2f}, have ₹{portfolio.virtual_cash:.2f}")
            
            portfolio.virtual_cash -= total_value
            
            holding = db.query(models.Holding).filter(models.Holding.portfolio_id == portfolio.id, models.Holding.ticker == trade.ticker).first()
            if holding:
                old_total = holding.quantity * holding.avg_buy_price
                new_total = trade.quantity * price
                holding.quantity += trade.quantity
                holding.avg_buy_price = (old_total + new_total) / holding.quantity
            else:
                holding = models.Holding(portfolio_id=portfolio.id, ticker=trade.ticker, quantity=trade.quantity, avg_buy_price=price)
                db.add(holding)
                
            trade_analyzer = analyzer.TradeAnalyzer(price, price, rsi, volume_trend)
            autopsy = trade_analyzer.analyze_loss()
            analysis_text = _build_trade_analysis(
                trade.ticker, "BUY", price, trade.quantity, total_value, rsi, volume_trend, autopsy
            )
            
            new_trade = models.Trade(
                portfolio_id=portfolio.id,
                ticker=trade.ticker,
                action="BUY",
                quantity=trade.quantity,
                price=price,
                total_value=total_value,
                rsi_at_trade=rsi,
                volume_trend=volume_trend,
                ai_analysis=analysis_text,
                mistake_flags=json.dumps([autopsy])
            )
            db.add(new_trade)
            db.commit()
            
        elif trade.action == "SELL":
            holding = db.query(models.Holding).filter(models.Holding.portfolio_id == portfolio.id, models.Holding.ticker == trade.ticker).first()
            if not holding or holding.quantity < trade.quantity:
                raise HTTPException(status_code=400, detail=f"You don't hold enough {trade.ticker} shares.")
                
            portfolio.virtual_cash += total_value
            
            if holding.quantity <= trade.quantity + 1e-6:
                db.delete(holding)
            else:
                holding.quantity -= trade.quantity
                
            trade_analyzer = analyzer.TradeAnalyzer(holding.avg_buy_price, price, rsi, volume_trend)
            autopsy = trade_analyzer.analyze_loss()
            analysis_text = _build_trade_analysis(
                trade.ticker, "SELL", price, trade.quantity, total_value, rsi, volume_trend, autopsy
            )
            
            new_trade = models.Trade(
                portfolio_id=portfolio.id,
                ticker=trade.ticker,
                action="SELL",
                quantity=trade.quantity,
                price=price,
                total_value=total_value,
                rsi_at_trade=rsi,
                volume_trend=volume_trend,
                ai_analysis=analysis_text,
                mistake_flags=json.dumps([autopsy])
            )
            db.add(new_trade)
            db.commit()
            
        return {"message": "Trade executed successfully"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/portfolio/reset", response_model=schemas.PortfolioResetResponse)
def reset_portfolio(
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    """
    Resets the authenticated user's portfolio: virtual cash is restored to
    the default (₹10,000) and all holdings and trades are deleted.
    """
    user_id = current_user["uid"]

    portfolio = db.query(models.Portfolio).filter(models.Portfolio.user_id == user_id).first()
    if not portfolio:
        raise HTTPException(status_code=404, detail="Portfolio not found. Trade first to create one.")

    # Delete all holdings
    db.query(models.Holding).filter(models.Holding.portfolio_id == portfolio.id).delete()
    # Delete all trades
    db.query(models.Trade).filter(models.Trade.portfolio_id == portfolio.id).delete()
    # Reset cash to default starting balance
    portfolio.virtual_cash = 10000.0

    db.commit()
    db.refresh(portfolio)

    return schemas.PortfolioResetResponse(
        user_id=user_id,
        virtual_cash=portfolio.virtual_cash,
        message="Portfolio has been reset successfully.",
    )


# ─────────────────────────────────────────────────────────────────────────────
# Users  (auth-protected)
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/users/{user_id}")
def get_user(
    user_id: str,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["uid"] != user_id:
        raise HTTPException(status_code=403, detail="Access denied.")
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user

@app.post("/users/{user_id}")
def sync_user(
    user_id: str,
    req: schemas.UserSyncRequest,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["uid"] != user_id:
        raise HTTPException(status_code=403, detail="Access denied.")
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if user:
        user.name = req.name
    else:
        user = models.User(id=user_id, email=req.email, name=req.name, hashed_password="")
        db.add(user)
    db.commit()
    db.refresh(user)
    return user

@app.patch("/users/{user_id}")
def update_user(
    user_id: str,
    req: schemas.UserUpdateRequest,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["uid"] != user_id:
        raise HTTPException(status_code=403, detail="Access denied.")
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if req.name is not None: user.name = req.name
    if req.bio is not None: user.bio = req.bio
    if req.college is not None: user.college = req.college
    if req.profile_photo is not None: user.profile_photo = req.profile_photo
    
    db.commit()
    db.refresh(user)
    return user


@app.get("/leaderboard")
def get_leaderboard(db: Session = Depends(database.get_db)):
    portfolios = db.query(models.Portfolio).all()
    entries = []
    for p in portfolios:
        user = db.query(models.User).filter(models.User.id == p.user_id).first()
        holdings_val = 0.0
        for h in p.holdings:
            cur_price = _get_live_price(h.ticker, fallback=h.avg_buy_price)
            holdings_val += h.quantity * cur_price
        total_value = p.virtual_cash + holdings_val
        starting_cash = 10000.0
        return_pct = ((total_value - starting_cash) / starting_cash) * 100.0
        entries.append({
            "user_id": p.user_id,
            "name": user.name if user else "Trader",
            "college": user.college if user and user.college else "Campus lab",
            "value": round(total_value, 2),
            "return_pct": round(return_pct, 2),
        })

    entries.sort(key=lambda item: item["value"], reverse=True)
    for idx, entry in enumerate(entries, start=1):
        entry["rank"] = idx
    return entries[:25]


# ─────────────────────────────────────────────────────────────────────────────
# Groups  (auth-protected)
# ─────────────────────────────────────────────────────────────────────────────

@app.get("/groups")
def get_groups(
    user_id: str,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    if current_user["uid"] != user_id:
        raise HTTPException(status_code=403, detail="Access denied: you can only view your own groups.")
    groups = db.query(models.Group).join(models.GroupMember).filter(models.GroupMember.user_id == user_id).all()
    results = []
    for g in groups:
        members_count = db.query(models.GroupMember).filter(models.GroupMember.group_id == g.id).count()
        results.append({
            "id": g.id,
            "name": g.name,
            "invite_code": g.invite_code,
            "vote_mode": g.vote_mode,
            "virtual_corpus": g.virtual_corpus,
            "created_by": g.created_by,
            "created_at": g.created_at.isoformat(),
            "_count": {"members": members_count}
        })
    return results

@app.post("/groups")
def create_group(
    req: schemas.GroupCreateRequest,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    creator_id = current_user["uid"]
    invite_code = 'TL-' + ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
    
    group = models.Group(
        name=req.name,
        created_by=creator_id,
        invite_code=invite_code,
        virtual_corpus=req.initial_contribution,
        vote_mode=req.vote_mode or "majority"
    )
    db.add(group)
    db.commit()
    db.refresh(group)
    
    member = models.GroupMember(
        group_id=group.id,
        user_id=creator_id,
        contribution=req.initial_contribution,
        units_held=req.initial_contribution / 100.0
    )
    db.add(member)
    db.commit()
    db.refresh(group)

    return {
        "id": group.id,
        "name": group.name,
        "invite_code": group.invite_code,
        "vote_mode": group.vote_mode,
        "virtual_corpus": group.virtual_corpus,
        "created_by": group.created_by,
        "created_at": group.created_at.isoformat(),
        "_count": {"members": 1},
    }


@app.post("/groups/join")
def join_group(
    req: schemas.GroupJoinRequest,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    user_id = current_user["uid"]
    group = db.query(models.Group).filter(models.Group.invite_code == req.invite_code).first()
    if not group:
        raise HTTPException(status_code=404, detail="Invalid invite code")

    existing = (
        db.query(models.GroupMember)
        .filter(models.GroupMember.group_id == group.id, models.GroupMember.user_id == user_id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=400, detail="You are already a member of this group")

    member = models.GroupMember(
        group_id=group.id,
        user_id=user_id,
        contribution=req.contribution,
        units_held=req.contribution / 100.0,
    )
    group.virtual_corpus += req.contribution
    db.add(member)
    db.commit()

    members_count = db.query(models.GroupMember).filter(models.GroupMember.group_id == group.id).count()
    return {
        "id": group.id,
        "name": group.name,
        "invite_code": group.invite_code,
        "vote_mode": group.vote_mode,
        "virtual_corpus": round(group.virtual_corpus, 2),
        "created_by": group.created_by,
        "created_at": group.created_at.isoformat(),
        "_count": {"members": members_count},
    }


@app.get("/groups/{group_id}")
def get_group_detail(
    group_id: str,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    user_id = current_user["uid"]
    group = db.query(models.Group).filter(models.Group.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    membership = (
        db.query(models.GroupMember)
        .filter(models.GroupMember.group_id == group_id, models.GroupMember.user_id == user_id)
        .first()
    )
    if not membership:
        raise HTTPException(status_code=403, detail="Access denied: not a member of this group.")

    members_out = []
    for m in group.members:
        u = db.query(models.User).filter(models.User.id == m.user_id).first()
        members_out.append({
            "user_id": m.user_id,
            "name": u.name if u else "Trader",
            "contribution": round(m.contribution, 2),
            "units_held": round(m.units_held, 2),
            "joined_at": m.joined_at.isoformat(),
        })

    holdings_out = []
    for h in group.holdings:
        cur_price = _get_live_price(h.ticker, fallback=h.avg_buy_price)
        invested = h.quantity * h.avg_buy_price
        cur_val = h.quantity * cur_price
        pnl = cur_val - invested
        pnl_pct = (pnl / invested) * 100.0 if invested else 0.0
        holdings_out.append({
            "ticker": h.ticker,
            "quantity": h.quantity,
            "avg_buy_price": round(h.avg_buy_price, 2),
            "current_price": round(cur_price, 2),
            "pnl": round(pnl, 2),
            "pnl_pct": round(pnl_pct, 2),
        })

    total_members = len(group.members)
    required_yes = (total_members // 2) + 1 if group.vote_mode == "majority" else total_members

    proposals = (
        db.query(models.Proposal)
        .filter(models.Proposal.group_id == group_id)
        .order_by(models.Proposal.created_at.desc())
        .limit(20)
        .all()
    )
    proposals_out = []
    for p in proposals:
        proposer = db.query(models.User).filter(models.User.id == p.proposed_by).first()
        yes_count = sum(1 for v in p.votes if v.vote in ["yes", "disagree_but_allow"])
        no_count = sum(1 for v in p.votes if v.vote == "no")
        my_vote = next((v.vote for v in p.votes if v.voter_id == user_id), None)
        proposals_out.append({
            "id": p.id,
            "group_id": p.group_id,
            "proposed_by": p.proposed_by,
            "proposed_by_name": proposer.name if proposer else "Trader",
            "ticker": p.ticker,
            "action": p.action,
            "quantity": p.quantity,
            "price_at_proposal": round(p.price_at_proposal, 2),
            "rationale": p.rationale,
            "status": p.status,
            "yes_count": yes_count,
            "no_count": no_count,
            "required_yes": required_yes,
            "user_vote": my_vote,
            "expires_at": p.expires_at.isoformat(),
            "created_at": p.created_at.isoformat(),
        })

    return {
        "id": group.id,
        "name": group.name,
        "invite_code": group.invite_code,
        "vote_mode": group.vote_mode,
        "virtual_corpus": round(group.virtual_corpus, 2),
        "created_by": group.created_by,
        "created_at": group.created_at.isoformat(),
        "members": members_out,
        "holdings": holdings_out,
        "proposals": proposals_out,
    }


@app.post("/groups/{group_id}/proposals")
def create_proposal(
    group_id: str,
    req: schemas.ProposalCreateRequest,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    user_id = current_user["uid"]
    group = db.query(models.Group).filter(models.Group.id == group_id).first()
    if not group:
        raise HTTPException(status_code=404, detail="Group not found")

    membership = (
        db.query(models.GroupMember)
        .filter(models.GroupMember.group_id == group_id, models.GroupMember.user_id == user_id)
        .first()
    )
    if not membership:
        raise HTTPException(status_code=403, detail="Access denied: only group members can propose trades.")

    price = _get_live_price(req.ticker, fallback=0.0)
    if price <= 0:
        raise HTTPException(status_code=400, detail=f"Live quote unavailable for {req.ticker}")

    cost = price * req.quantity
    if req.action == "BUY" and group.virtual_corpus < cost:
        raise HTTPException(
            status_code=400,
            detail=f"Insufficient group corpus. Need ₹{cost:.2f}, have ₹{group.virtual_corpus:.2f}",
        )
    if req.action == "SELL":
        gholding = (
            db.query(models.GroupHolding)
            .filter(models.GroupHolding.group_id == group_id, models.GroupHolding.ticker == req.ticker)
            .first()
        )
        if not gholding or gholding.quantity < req.quantity:
            raise HTTPException(status_code=400, detail=f"Group does not hold enough {req.ticker} shares.")

    proposal = models.Proposal(
        group_id=group_id,
        proposed_by=user_id,
        ticker=req.ticker,
        action=req.action,
        quantity=req.quantity,
        price_at_proposal=price,
        rationale=(req.rationale or "").strip() or None,
        status="open",
        expires_at=datetime.utcnow() + timedelta(hours=48),
    )
    db.add(proposal)
    db.commit()
    db.refresh(proposal)

    return {
        "id": proposal.id,
        "ticker": proposal.ticker,
        "action": proposal.action,
        "quantity": proposal.quantity,
        "price_at_proposal": round(proposal.price_at_proposal, 2),
        "status": proposal.status,
    }


@app.post("/groups/vote")
def cast_vote(
    req: schemas.VoteRequest,
    db: Session = Depends(database.get_db),
    current_user: dict = Depends(get_current_user),
):
    voter_id = current_user["uid"]
    if req.voter_id and req.voter_id != voter_id:
        raise HTTPException(status_code=403, detail="Access denied: you may only cast your own vote.")

    proposal = db.query(models.Proposal).filter(models.Proposal.id == req.proposal_id).first()
    if not proposal:
        raise HTTPException(status_code=404, detail="Proposal not found")

    membership = (
        db.query(models.GroupMember)
        .filter(models.GroupMember.group_id == proposal.group_id, models.GroupMember.user_id == voter_id)
        .first()
    )
    if not membership:
        raise HTTPException(status_code=403, detail="Access denied: not a member of this group.")

    if proposal.status != "open":
        raise HTTPException(status_code=400, detail=f"Already {proposal.status}")

    existing_vote = (
        db.query(models.Vote)
        .filter(models.Vote.proposal_id == req.proposal_id, models.Vote.voter_id == voter_id)
        .first()
    )
    if existing_vote:
        raise HTTPException(status_code=400, detail="Already voted")

    vote = models.Vote(proposal_id=req.proposal_id, voter_id=voter_id, vote=req.vote)
    db.add(vote)
    db.commit()
    
    # Strategy
    all_votes = db.query(models.Vote).filter(models.Vote.proposal_id == req.proposal_id).all()
    yes_count = sum(1 for v in all_votes if v.vote in ["yes", "disagree_but_allow"])
    no_count = sum(1 for v in all_votes if v.vote == "no")
    total_members = db.query(models.GroupMember).filter(models.GroupMember.group_id == proposal.group_id).count()
    
    new_status = proposal.status
    if proposal.group.vote_mode == "majority":
        majority = (total_members // 2) + 1
        if yes_count >= majority:
            new_status = "executed"
        elif no_count >= majority:
            new_status = "rejected"
    else:
        if yes_count == total_members:
            new_status = "executed"
        elif no_count >= 1:
            new_status = "rejected"
            
    if new_status == "executed":
        # Group trade execution (simplified logic)
        try:
            group = proposal.group
            price = _get_live_price(proposal.ticker, fallback=proposal.price_at_proposal)
            cost = price * proposal.quantity
            
            if proposal.action == "BUY" and group.virtual_corpus >= cost:
                group.virtual_corpus -= cost
                gholding = db.query(models.GroupHolding).filter(models.GroupHolding.group_id == group.id, models.GroupHolding.ticker == proposal.ticker).first()
                if gholding:
                    gholding.avg_buy_price = ((gholding.quantity * gholding.avg_buy_price) + cost) / (gholding.quantity + proposal.quantity)
                    gholding.quantity += proposal.quantity
                else:
                    db.add(models.GroupHolding(group_id=group.id, ticker=proposal.ticker, quantity=proposal.quantity, avg_buy_price=price))
            elif proposal.action == "SELL":
                gholding = db.query(models.GroupHolding).filter(models.GroupHolding.group_id == group.id, models.GroupHolding.ticker == proposal.ticker).first()
                if gholding and gholding.quantity >= proposal.quantity:
                    group.virtual_corpus += cost
                    if gholding.quantity <= proposal.quantity + 1e-6:
                        db.delete(gholding)
                    else:
                        gholding.quantity -= proposal.quantity
        except Exception as e:
            print("Group trade execution failed", e)
            
    proposal.status = new_status
    db.commit()
    
    return {"status": new_status}


# ─────────────────────────────────────────────────────────────────────────────
# AI Analysis  (public — no auth required)
# ─────────────────────────────────────────────────────────────────────────────

@app.post("/ai/autopsy")
def generate_autopsy(req: schemas.AutopsyRequest):
    trade_analyzer = analyzer.TradeAnalyzer(req.entry_price, req.current_price, req.rsi, req.volume_trend)
    rule_based = trade_analyzer.analyze_loss()
    score = trade_analyzer.get_trade_quality_score()
    
    pnl = req.current_price - req.entry_price
    pnl_pct = (pnl / req.entry_price) * 100 if req.entry_price else 0
    
    ai_explanation = ""
    
    if api_key and api_key not in ("dummy_key", "AIzaSy..."):
        try:
            model = genai.GenerativeModel('gemini-1.5-flash')
            prompt = f"""You are an AI trading mentor inside TradeLab. Explain this trade in 3-4 simple sentences. 
            Stock: {req.ticker}, Action: {req.action}, Entry: ₹{req.entry_price}, Current: ₹{req.current_price}, P&L: {pnl_pct:.1f}%, Quantity: {req.quantity}, RSI: {req.rsi}, Volume: {req.volume_trend}.
            Keep it under 80 words. Refer to the student as "you". Focused on RSI and Volume logic."""
            
            response = model.generate_content(prompt)
            ai_explanation = response.text
        except Exception:
            ai_explanation = f"Your trade showed an RSI of {req.rsi:.0f} with {req.volume_trend} volume. {rule_based['lesson']} {rule_based['fix']}"
    else:
        status = 'overbought territory' if req.rsi > 70 else 'neutral range'
        ai_explanation = f"At the time of your trade, RSI was {req.rsi:.0f} — {status}. Volume was trending {req.volume_trend}. {rule_based['fix']}"
        
    return {
        "rule_based": rule_based,
        "ai_explanation": ai_explanation,
        "score": score
    }

@app.post("/ai/analyze-trade", response_model=schemas.TradeAnalysisResponse)
def analyze_trade(req: schemas.TradeAnalysisRequest):
    stock_name = req.name or req.ticker
    gemini_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("NEXT_PUBLIC_GEMINI_API_KEY", "")
    
    if gemini_key:
        try:
            model = genai.GenerativeModel('gemini-1.5-flash')
            prompt = f"""Analyze this paper trade for a student learning the stock market:
Stock: {req.ticker} ({stock_name})
Current Price: ₹{req.price}
Action: {req.action}
Quantity: {req.quantity}
Total Value: ₹{req.total_value}

Provide a brief, encouraging analysis (max 3 sentences) explaining why this might be a good or risky move for a beginner.
Also, identify any "mistake flags" (e.g., FOMO, lack of diversification, over-leveraging) if applicable.

Return response in valid JSON format:
{{
  "analysis": "Your 2-3 sentence analysis here.",
  "flags": "Comma separated flags or 'None'"
}}"""
            response = model.generate_content(prompt)
            raw_text = response.text.strip()
            # Clean markdown fences if any
            clean_text = raw_text.replace("```json", "").replace("```", "").strip()
            data = json.loads(clean_text)
            return schemas.TradeAnalysisResponse(
                analysis=data.get("analysis", "Trade executed successfully. Keep learning!"),
                flags=data.get("flags", "None")
            )
        except Exception as e:
            print(f"Gemini trade analysis failed: {e}")
            
    # Rule-based fallback
    flag = "None"
    if req.total_value > 50000:
        flag = "High Capital Allocation"
        analysis = f"Placing ₹{req.total_value:,.2f} on a single trade is aggressive for a student portfolio. Consider diversifying across sectors."
    elif req.action.upper() == "BUY":
        analysis = f"Entered {req.ticker} at ₹{req.price:.2f}. Maintain risk discipline and set a clear exit plan."
    else:
        analysis = f"Sold {req.ticker} at ₹{req.price:.2f}. Review your profit/loss against your initial trade plan."

    return schemas.TradeAnalysisResponse(analysis=analysis, flags=flag)
