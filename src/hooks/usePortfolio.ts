import { useState, useCallback, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { getAuthHeaders } from '../lib/api';
import { UserProfile, Holding, Trade, Stock } from '../types';

interface PortfolioSummary {
  virtual_cash: number;
  total_invested: number;
  total_current_value: number;
  total_pnl: number;
  total_pnl_pct: number;
}

const EMPTY_SUMMARY: PortfolioSummary = {
  virtual_cash: 0,
  total_invested: 0,
  total_current_value: 0,
  total_pnl: 0,
  total_pnl_pct: 0,
};

export function usePortfolio(user: User | null) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [summary, setSummary] = useState<PortfolioSummary>(EMPTY_SUMMARY);
  const syncedUidRef = useRef<string | null>(null);

  const fetchPortfolioData = useCallback(async (uid: string) => {
    try {
      const headers = await getAuthHeaders();

      // Ensure the user exists in SQLite so Settings updates and Group actions never 404.
      let userMeta: { name?: string; bio?: string; college?: string; profile_photo?: string } = {};
      if (syncedUidRef.current !== uid) {
        const syncRes = await fetch(`/api/users/${uid}`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            email: user?.email || `${uid}@tradelab.local`,
            name: user?.displayName || 'Trader',
          }),
        });
        if (syncRes.ok) {
          syncedUidRef.current = uid;
          userMeta = await syncRes.json();
        }
      } else {
        const userRes = await fetch(`/api/users/${uid}`, { headers });
        if (userRes.ok) {
          userMeta = await userRes.json();
        }
      }

      const [resSummary, resHistory] = await Promise.all([
        fetch(`/api/portfolio/${uid}`, { headers }),
        fetch(`/api/portfolio/history/${uid}`, { headers }),
      ]);

      if (resSummary.ok) {
        const data = await resSummary.json();
        setProfile({
          uid,
          name: userMeta.name || user?.displayName || 'Trader',
          email: user?.email || '',
          photoURL: userMeta.profile_photo || user?.photoURL || undefined,
          bio: userMeta.bio || '',
          college: userMeta.college || '',
          profile_photo: userMeta.profile_photo || undefined,
          virtual_cash: data.virtual_cash,
          createdAt: Date.now(),
        });
        setHoldings(data.holdings || []);
        setSummary({
          virtual_cash: data.virtual_cash,
          total_invested: data.total_invested,
          total_current_value: data.total_current_value,
          total_pnl: data.total_pnl,
          total_pnl_pct: data.total_pnl_pct,
        });
      }

      if (resHistory.ok) {
        const history = await resHistory.json();
        setTrades(Array.isArray(history) ? history : []);
      }
    } catch (e) {
      console.error('Failed to sync portfolio data:', e);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      fetchPortfolioData(user.uid);
    } else {
      syncedUidRef.current = null;
      setProfile(null);
      setHoldings([]);
      setTrades([]);
      setSummary(EMPTY_SUMMARY);
    }
  }, [user, fetchPortfolioData]);

  const handleTrade = async (
    action: 'BUY' | 'SELL',
    amount: number,
    selectedStock: Stock | null
  ) => {
    if (!user || !selectedStock || !profile) {
      throw new Error('Select a stock and sign in before placing an order.');
    }

    const quantity = amount / selectedStock.price;
    const headers = await getAuthHeaders();
    const res = await fetch('/api/portfolio/trade', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        ticker: selectedStock.ticker,
        quantity,
        action,
      }),
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({}));
      throw new Error(error.detail || error.error || 'Trade could not be executed');
    }

    await fetchPortfolioData(user.uid);
  };

  const handleUpdateProfile = async (data: {
    name?: string;
    bio?: string;
    college?: string;
    profile_photo?: string;
  }) => {
    if (!user) return;
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/users/${user.uid}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Failed to update profile');
    }
    await fetchPortfolioData(user.uid);
  };

  const handleResetPortfolio = async (
    onSuccess?: (notification: { ticker: string; price: number; condition: string }) => void
  ) => {
    if (!user) return;
    const headers = await getAuthHeaders();
    const res = await fetch('/api/portfolio/reset', {
      method: 'POST',
      headers,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.detail || 'Reset failed');
    }
    const data = await res.json();
    await fetchPortfolioData(user.uid);
    onSuccess?.({ ticker: 'Portfolio', price: data.virtual_cash, condition: 'RESET' });
  };

  return {
    profile,
    holdings,
    trades,
    summary,
    fetchPortfolioData,
    handleTrade,
    handleUpdateProfile,
    handleResetPortfolio,
  };
}
