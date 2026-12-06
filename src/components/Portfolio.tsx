import React from 'react';
import { Link } from 'react-router';
import { Holding } from '../types';
import { formatCurrency } from '../utils';
import { TrendingUp, TrendingDown, ArrowRight, BookOpen, Target } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';

interface PortfolioProps {
  holdings: Holding[];
  virtualBalance: number;
  totalPnl: number;
  totalPnlPct: number;
  totalCurrentValue: number;
  onSelectHolding?: (ticker: string) => void;
}

const Portfolio: React.FC<PortfolioProps> = ({
  holdings,
  virtualBalance,
  totalPnl,
  totalPnlPct,
  totalCurrentValue,
  onSelectHolding,
}) => {
  const portfolioValue = totalCurrentValue + virtualBalance;
  const isPositive = totalPnl >= 0;

  const sortedHoldings = [...holdings].sort(
    (a, b) => b.quantity * b.current_price - a.quantity * a.current_price
  );

  const chartData = sortedHoldings.map((h) => ({
    ticker: h.ticker,
    value: Math.round(h.quantity * h.current_price * 100) / 100,
    pnlPct: h.pnl_pct,
  }));

  const allocationRows = [
    {
      label: 'Cash',
      sublabel: 'Available',
      value: virtualBalance,
      pct: portfolioValue > 0 ? (virtualBalance / portfolioValue) * 100 : 100,
      isCash: true,
    },
    ...sortedHoldings.map((h) => {
      const value = h.quantity * h.current_price;
      return {
        label: h.ticker,
        sublabel: `${h.quantity.toFixed(4)} sh`,
        value,
        pct: portfolioValue > 0 ? (value / portfolioValue) * 100 : 0,
        isCash: false,
      };
    }),
  ];

  return (
    <div className="space-y-6">
      <header className="lab-page-header">
        <div>
          <p className="metric-label">Portfolio</p>
          <h1 className="lab-page-title mt-1">Your practice portfolio</h1>
          <p className="lab-page-subtitle">
            Build market judgement with every virtual position and post-trade review
          </p>
        </div>
        <p className="text-xs font-mono text-muted hidden sm:block">NSE · Delayed quotes</p>
      </header>

      <section className="app-panel overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr_1fr] divide-y lg:divide-y-0 lg:divide-x divide-border">
          <div className="p-6">
            <p className="metric-label">Total portfolio value</p>
            <p className="lab-number text-3xl sm:text-4xl text-main mt-3">
              {formatCurrency(portfolioValue)}
            </p>
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-mono tabular-nums mt-3 ${
                isPositive ? 'text-positive' : 'text-negative'
              }`}
            >
              {isPositive ? (
                <TrendingUp className="w-4 h-4" strokeWidth={1.5} />
              ) : (
                <TrendingDown className="w-4 h-4" strokeWidth={1.5} />
              )}
              <span>
                {isPositive ? '+' : ''}
                {formatCurrency(totalPnl)} ({isPositive ? '+' : ''}
                {totalPnlPct.toFixed(2)}%)
              </span>
              <span className="text-muted font-sans">vs cost basis</span>
            </div>
          </div>

          <div className="p-6 flex flex-col justify-center">
            <p className="metric-label">Available cash</p>
            <p className="lab-number text-2xl text-main mt-3">
              {formatCurrency(virtualBalance)}
            </p>
            <p className="text-xs text-muted mt-2">Ready for your next order</p>
          </div>

          <div className="p-6 flex flex-col justify-center">
            <p className="metric-label">Open positions</p>
            <p className="lab-number text-2xl text-main mt-3">
              {holdings.length} {holdings.length === 1 ? 'equity' : 'equities'}
            </p>
            <p className="text-xs text-muted mt-2">
              {totalCurrentValue > 0
                ? `${formatCurrency(totalCurrentValue)} invested`
                : 'No capital deployed yet'}
            </p>
          </div>
        </div>
      </section>

      {holdings.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-[1.45fr_.85fr] gap-6">
          <div className="app-panel p-6">
            <div className="flex items-baseline justify-between gap-4 mb-6">
              <div>
                <h2 className="text-base font-medium text-main">Holdings valuation</h2>
                <p className="text-xs text-muted mt-0.5">
                  Largest position highlighted in cobalt
                </p>
              </div>
              <span className="text-xs font-mono text-muted tabular-nums">
                {formatCurrency(totalCurrentValue)}
              </span>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid
                    stroke="var(--color-border)"
                    vertical={false}
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="ticker"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: 'var(--color-muted)', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={64}
                    tickFormatter={(v) => `₹${Math.round(Number(v))}`}
                    tick={{ fill: 'var(--color-muted)', fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--color-surface-raised)' }}
                    contentStyle={{
                      backgroundColor: 'var(--color-surface)',
                      borderColor: 'var(--color-border)',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: 'var(--color-main)',
                    }}
                    formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Market value']}
                  />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={52}>
                    {chartData.map((entry, idx) => (
                      <Cell
                        key={entry.ticker}
                        fill={idx === 0 ? 'var(--color-brand-primary)' : 'var(--color-muted)'}
                        fillOpacity={idx === 0 ? 1 : 0.42}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="app-panel flex flex-col">
            <div className="lab-surface-header">
              <div>
                <h2 className="text-base font-medium text-main">Capital weights</h2>
                <p className="text-xs text-muted mt-0.5">Share of total portfolio</p>
              </div>
              <span className="text-xs font-mono text-muted tabular-nums">100%</span>
            </div>
            <div className="p-5 space-y-4 flex-1">
              {allocationRows.map((row, idx) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-medium text-main truncate">
                        {row.label}
                      </span>
                      <span className="text-muted font-mono text-[11px]">{row.sublabel}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                      <span className="text-secondary">{formatCurrency(row.value)}</span>
                      <span className="text-main w-12 text-right">{row.pct.toFixed(1)}%</span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-surface-raised rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(2, Math.min(100, row.pct))}%`,
                        backgroundColor:
                          idx === 1 && !row.isCash
                            ? 'var(--color-brand-primary)'
                            : row.isCash
                              ? 'var(--color-secondary)'
                              : 'var(--color-muted)',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="app-panel overflow-hidden">
        <div className="lab-surface-header bg-surface-raised">
          <div>
            <h2 className="text-base font-medium text-main">Current holdings</h2>
            <p className="text-xs text-muted mt-0.5">
              {holdings.length > 0
                ? 'Click a position to place a follow-up buy or sell order'
                : 'Open your first paper position from the NSE watchlist'}
            </p>
          </div>
          <span className="text-xs font-mono text-muted tabular-nums">
            {holdings.length} active
          </span>
        </div>

        {holdings.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-[1.2fr_.8fr]">
            <div className="p-6 sm:p-8 flex flex-col justify-center">
              <div className="w-9 h-9 rounded-lg bg-surface-raised border border-border text-main flex items-center justify-center mb-4">
                <Target className="w-4 h-4" strokeWidth={1.5} />
              </div>
              <h3 className="text-lg font-medium text-main">Place your first practice order</h3>
              <p className="text-sm text-secondary leading-relaxed max-w-md mt-2">
                Pick a stock from the NSE watchlist, size the order from your ₹10,000 balance, and review the automated RSI and volume autopsy in your journal.
              </p>
              <div className="flex flex-wrap gap-3 mt-6">
                <Link to="/trade" className="btn-primary">
                  Open market
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </Link>
                <Link to="/learn" className="btn-secondary">
                  <BookOpen className="w-4 h-4 text-muted" strokeWidth={1.5} />
                  Read the primer
                </Link>
              </div>
            </div>
            <div className="p-6 sm:p-8 bg-surface-raised border-t md:border-t-0 md:border-l border-border flex flex-col justify-center">
              <p className="metric-label">Starter benchmark</p>
              <p className="text-base font-medium text-main mt-2">
                Build a 3-sector practice portfolio
              </p>
              <p className="text-sm text-secondary mt-2 leading-relaxed">
                Avoid putting more than a third of virtual capital into a single ticker so a single earnings surprise does not skew your entire ledger.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="text-xs text-muted border-b border-border">
                    <th className="px-6 py-3 font-medium">Ticker</th>
                    <th className="px-6 py-3 font-medium text-right">Shares</th>
                    <th className="px-6 py-3 font-medium text-right">Avg cost</th>
                    <th className="px-6 py-3 font-medium text-right">Live price</th>
                    <th className="px-6 py-3 font-medium text-right">Market value</th>
                    <th className="px-6 py-3 font-medium text-right">Unrealised P&amp;L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {sortedHoldings.map((holding) => {
                    const rowPositive = holding.pnl >= 0;
                    return (
                      <tr
                        key={holding.ticker}
                        onClick={() => onSelectHolding?.(holding.ticker)}
                        className="hover:bg-surface-raised transition-colors duration-150 cursor-pointer"
                      >
                        <td className="px-6 py-3.5">
                          <span className="font-mono text-sm font-medium text-main">
                            {holding.ticker}
                          </span>
                          <span className="ml-2 text-[11px] font-mono text-muted">NSE</span>
                        </td>
                        <td className="px-6 py-3.5 text-sm font-mono tabular-nums text-secondary text-right">
                          {holding.quantity.toFixed(4)}
                        </td>
                        <td className="px-6 py-3.5 text-sm font-mono tabular-nums text-secondary text-right">
                          {formatCurrency(holding.avg_buy_price)}
                        </td>
                        <td className="px-6 py-3.5 text-sm font-mono tabular-nums text-main text-right">
                          {formatCurrency(holding.current_price)}
                        </td>
                        <td className="px-6 py-3.5 text-sm font-mono tabular-nums font-medium text-main text-right">
                          {formatCurrency(holding.quantity * holding.current_price)}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div
                            className={`text-xs font-mono tabular-nums ${
                              rowPositive ? 'text-positive' : 'text-negative'
                            }`}
                          >
                            {rowPositive ? '+' : ''}
                            {formatCurrency(holding.pnl)} ({rowPositive ? '+' : ''}
                            {holding.pnl_pct.toFixed(2)}%)
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="sm:hidden divide-y divide-border">
              {sortedHoldings.map((holding) => {
                const rowPositive = holding.pnl >= 0;
                return (
                  <button
                    type="button"
                    key={holding.ticker}
                    onClick={() => onSelectHolding?.(holding.ticker)}
                    className="w-full text-left p-4 space-y-3 hover:bg-surface-raised transition-colors duration-150"
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-mono font-medium text-main text-sm">
                          {holding.ticker}
                        </span>
                        <p className="text-xs font-mono text-muted mt-0.5 tabular-nums">
                          {holding.quantity.toFixed(4)} shares
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="text-sm font-medium text-main">
                          {formatCurrency(holding.quantity * holding.current_price)}
                        </p>
                        <p
                          className={`text-xs mt-0.5 ${
                            rowPositive ? 'text-positive' : 'text-negative'
                          }`}
                        >
                          {rowPositive ? '+' : ''}
                          {holding.pnl_pct.toFixed(2)}%
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <p className="text-muted">Avg cost</p>
                        <p className="text-secondary font-mono tabular-nums mt-0.5">
                          {formatCurrency(holding.avg_buy_price)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-muted">Live price</p>
                        <p className="text-secondary font-mono tabular-nums mt-0.5">
                          {formatCurrency(holding.current_price)}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export default Portfolio;
