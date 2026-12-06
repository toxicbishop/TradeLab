import React from 'react';
import { TrendingUp, TrendingDown, Bell } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import { Stock } from '../types';
import { cn, formatCurrency } from '../utils';

interface StockCardProps {
  stock: Stock;
  onClick: (stock: Stock) => void;
  onAlertClick?: (stock: Stock) => void;
}

const StockCard: React.FC<StockCardProps> = ({ stock, onClick, onAlertClick }) => {
  const isPositive = stock.change >= 0;
  const chartData = stock.trend.map((val) => ({ value: val }));

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onClick(stock)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick(stock);
        }
      }}
      className="app-panel card-hover p-5 cursor-pointer group relative text-left"
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onAlertClick?.(stock);
        }}
        aria-label={`Set price alert for ${stock.ticker}`}
        title={`Set price alert for ${stock.ticker}`}
        className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-lg border border-transparent hover:border-border hover:bg-surface text-muted hover:text-main transition-colors duration-150 opacity-80 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 z-10"
      >
        <Bell className="w-4 h-4" strokeWidth={1.5} />
      </button>

      <div className="flex justify-between items-start gap-4 mb-4 pr-8">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-mono text-base font-medium text-main">{stock.ticker}</h3>
            <span className="text-[11px] font-mono text-muted">NSE</span>
          </div>
          <p className="text-xs text-secondary mt-0.5 truncate">{stock.name}</p>
        </div>

        <div className="text-right font-mono tabular-nums shrink-0">
          <p className="text-base font-medium text-main">{formatCurrency(stock.price)}</p>
          <div
            className={cn(
              'inline-flex items-center justify-end gap-1 text-xs mt-0.5',
              isPositive ? 'text-positive' : 'text-negative'
            )}
          >
            {isPositive ? (
              <TrendingUp className="w-3.5 h-3.5" strokeWidth={1.5} />
            ) : (
              <TrendingDown className="w-3.5 h-3.5" strokeWidth={1.5} />
            )}
            <span>
              {isPositive ? '+' : ''}
              {stock.change.toFixed(2)}%
            </span>
          </div>
        </div>
      </div>

      <div className="h-14 w-full border-t border-border pt-3">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData}>
            <Line
              type="monotone"
              dataKey="value"
              stroke={isPositive ? 'var(--color-positive)' : 'var(--color-negative)'}
              strokeWidth={1.5}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default StockCard;
