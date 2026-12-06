import { useState, useEffect, useMemo, useCallback } from 'react';
import { Stock } from '../types';

export interface StockSearchMatch {
  ticker: string;
  name: string;
}

export function useStocks(enabled: boolean = true) {
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState<boolean>(false);
  const [loadingStocks, setLoadingStocks] = useState<boolean>(enabled);
  const [remoteMatches, setRemoteMatches] = useState<StockSearchMatch[]>([]);
  const [searchingRemote, setSearchingRemote] = useState<boolean>(false);
  const [loadingQuoteTicker, setLoadingQuoteTicker] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setLoadingStocks(false);
      return;
    }

    let active = true;
    setLoadingStocks(true);

    fetch('/api/stocks')
      .then(async (r) => {
        const ct = r.headers.get('content-type') || '';
        if (!r.ok || !ct.includes('application/json')) {
          return [];
        }
        return r.json();
      })
      .then((data) => {
        if (active) setStocks(Array.isArray(data) ? data : []);
      })
      .catch((e) => {
        if (active) console.error('Failed to load stocks:', e);
      })
      .finally(() => {
        if (active) setLoadingStocks(false);
      });

    return () => {
      active = false;
    };
  }, [enabled]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (!enabled || q.length < 2) {
      setRemoteMatches([]);
      setSearchingRemote(false);
      return;
    }

    let active = true;
    setSearchingRemote(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/stocks/search?q=${encodeURIComponent(q)}`);
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || !ct.includes('application/json')) {
          if (active) setRemoteMatches([]);
          return;
        }
        const data: StockSearchMatch[] = await res.json();
        if (active && Array.isArray(data)) {
          setRemoteMatches(data);
        }
      } catch {
        if (active) setRemoteMatches([]);
      } finally {
        if (active) setSearchingRemote(false);
      }
    }, 280);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [enabled, searchQuery]);

  const filteredStocks = useMemo(() => {
    if (!searchQuery.trim()) return stocks;
    const query = searchQuery.toLowerCase();
    return stocks.filter(
      (s) =>
        s.ticker.toLowerCase().includes(query) ||
        s.name.toLowerCase().includes(query)
    );
  }, [stocks, searchQuery]);

  const extraMatches = useMemo(() => {
    const existing = new Set(stocks.map((s) => s.ticker.toUpperCase()));
    return remoteMatches.filter((m) => !existing.has(m.ticker.toUpperCase()));
  }, [stocks, remoteMatches]);

  const selectTickerBySymbol = useCallback(
    async (ticker: string) => {
      const normalized = ticker.trim().toUpperCase();
      const existing = stocks.find((s) => s.ticker.toUpperCase() === normalized);
      if (existing) {
        setSelectedStock(existing);
        return;
      }

      setLoadingQuoteTicker(normalized);
      try {
        const res = await fetch(`/api/stocks/quote/${encodeURIComponent(normalized)}`);
        if (!res.ok) return;
        const quote = await res.json();
        const loaded: Stock = {
          ticker: quote.ticker,
          name: quote.name || quote.ticker,
          price: Number(quote.price || 0),
          change: Number(quote.change_pct || 0),
          trend: Array.isArray(quote.trend) && quote.trend.length > 0 ? quote.trend : [Number(quote.price || 0)],
        };
        setStocks((prev) =>
          prev.some((s) => s.ticker.toUpperCase() === loaded.ticker.toUpperCase())
            ? prev
            : [...prev, loaded]
        );
        setSelectedStock(loaded);
      } finally {
        setLoadingQuoteTicker(null);
      }
    },
    [stocks]
  );

  return {
    stocks,
    selectedStock,
    setSelectedStock,
    searchQuery,
    setSearchQuery,
    isMobileSearchOpen,
    setIsMobileSearchOpen,
    filteredStocks,
    loadingStocks,
    extraMatches,
    searchingRemote,
    loadingQuoteTicker,
    selectTickerBySymbol,
  };
}
