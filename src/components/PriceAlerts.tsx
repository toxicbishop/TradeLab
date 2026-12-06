import React, { useState, useEffect } from 'react';
import { Bell, Trash2, Plus, X, ArrowUp, ArrowDown } from 'lucide-react';
import { PriceAlert, Stock } from '../types';
import { cn, formatCurrency } from '../utils';
import { motion } from 'motion/react';

interface PriceAlertsProps {
  alerts: PriceAlert[];
  stocks: Stock[];
  initialTicker?: string | null;
  onAddAlert: (ticker: string, targetPrice: number, condition: 'ABOVE' | 'BELOW') => void;
  onDeleteAlert: (alertId: string) => void;
  onClose: () => void;
}

const PriceAlerts: React.FC<PriceAlertsProps> = ({
  alerts,
  stocks,
  initialTicker,
  onAddAlert,
  onDeleteAlert,
  onClose,
}) => {
  const [showAdd, setShowAdd] = useState(Boolean(initialTicker));
  const [ticker, setTicker] = useState(initialTicker || stocks[0]?.ticker || '');
  const [targetPrice, setTargetPrice] = useState('');
  const [condition, setCondition] = useState<'ABOVE' | 'BELOW'>('ABOVE');

  useEffect(() => {
    if (initialTicker) {
      setTicker(initialTicker);
      setShowAdd(true);
    } else if (!ticker && stocks[0]?.ticker) {
      setTicker(stocks[0].ticker);
    }
  }, [initialTicker, stocks, ticker]);

  const parsedPrice = parseFloat(targetPrice);
  const canSubmit = Boolean(ticker) && Number.isFinite(parsedPrice) && parsedPrice > 0;

  const handleAdd = () => {
    if (!canSubmit) return;
    onAddAlert(ticker, parsedPrice, condition);
    setShowAdd(false);
    setTargetPrice('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Price alerts"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.98, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.98, y: 8 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-md bg-surface border border-border rounded-xl overflow-hidden shadow-xl"
      >
        <div className="p-5 border-b border-border flex justify-between items-center bg-surface-raised">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-brand-primary" strokeWidth={1.5} />
            <h2 className="text-base font-medium text-main">Price alerts</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close price alerts"
            className="w-8 h-8 flex items-center justify-center hover:bg-surface-hover rounded-lg transition-colors duration-150"
          >
            <X className="w-4 h-4 text-muted" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-5 max-h-[60vh] overflow-y-auto space-y-3">
          {alerts.length === 0 && !showAdd && (
            <div className="py-10 text-center">
              <p className="text-secondary text-sm">
                No price alerts configured. Add a threshold to receive a desk alert when live quotes cross it.
              </p>
            </div>
          )}

          {alerts.map((alert) => (
            <div
              key={alert.id}
              className="p-3.5 bg-surface-raised border border-border rounded-lg flex justify-between items-center"
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    'w-9 h-9 rounded-lg flex items-center justify-center border border-border',
                    alert.condition === 'ABOVE'
                      ? 'bg-positive/10 text-positive'
                      : 'bg-negative/10 text-negative'
                  )}
                >
                  {alert.condition === 'ABOVE' ? (
                    <ArrowUp className="w-4 h-4" strokeWidth={1.5} />
                  ) : (
                    <ArrowDown className="w-4 h-4" strokeWidth={1.5} />
                  )}
                </div>
                <div>
                  <h4 className="font-mono text-sm font-medium text-main">{alert.ticker}</h4>
                  <p className="text-xs font-mono tabular-nums text-muted mt-0.5">
                    {alert.condition === 'ABOVE' ? 'At or above' : 'At or below'}{' '}
                    {formatCurrency(alert.targetPrice)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeleteAlert(alert.id)}
                aria-label={`Delete alert for ${alert.ticker}`}
                className="w-8 h-8 flex items-center justify-center text-muted hover:text-negative rounded-lg hover:bg-surface transition-colors duration-150"
              >
                <Trash2 className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
          ))}

          {showAdd && (
            <div className="p-4 bg-surface-raised border border-border rounded-lg space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-secondary">Equity</label>
                  <select
                    value={ticker}
                    onChange={(e) => setTicker(e.target.value)}
                    className="w-full h-9 bg-surface border border-border rounded-lg px-3 text-sm font-mono text-main focus:outline-none"
                  >
                    {stocks.map((s) => (
                      <option key={s.ticker} value={s.ticker}>
                        {s.ticker}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-secondary">Condition</label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value as 'ABOVE' | 'BELOW')}
                    className="w-full h-9 bg-surface border border-border rounded-lg px-3 text-sm text-main focus:outline-none"
                  >
                    <option value="ABOVE">Above</option>
                    <option value="BELOW">Below</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-secondary">
                  Target price (₹)
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-9 bg-surface border border-border rounded-lg px-3 text-sm font-mono tabular-nums text-main focus:outline-none"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="btn-secondary flex-1 h-9"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleAdd}
                  disabled={!canSubmit}
                  className="btn-primary flex-1 h-9"
                >
                  Save alert
                </button>
              </div>
            </div>
          )}
        </div>

        {!showAdd && (
          <div className="p-4 bg-surface-raised border-t border-border">
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              disabled={stocks.length === 0}
              className="btn-primary w-full"
            >
              <Plus className="w-4 h-4" strokeWidth={1.5} />
              <span>Add price alert</span>
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default PriceAlerts;
