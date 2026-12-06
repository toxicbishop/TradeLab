import { useState, useEffect, useMemo } from 'react';
import { Stock } from '../types';

export function useStocks(enabled: boolean = true) {
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [selectedStock, setSelectedStock] = useState<Stock | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState<boolean>(false);
  const [loadingStocks, setLoadingStocks] = useState<boolean>(enabled);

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

  const filteredStocks = useMemo(() => {
    if (!searchQuery.trim()) return stocks;
    const query = searchQuery.toLowerCase();
    return stocks.filter(
      (s) =>
        s.ticker.toLowerCase().includes(query) ||
        s.name.toLowerCase().includes(query)
    );
  }, [stocks, searchQuery]);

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
  };
}
