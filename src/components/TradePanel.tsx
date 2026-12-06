import React, { useState, useEffect } from 'react';
import { X, ArrowRight, Info } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Holding, Stock, UserProfile } from '../types';
import { cn, formatCurrency } from '../utils';

interface TradePanelProps {
  stock: Stock | null;
  user: UserProfile | null;
  holdings?: Holding[];
  onClose: () => void;
  onTrade: (action: 'BUY' | 'SELL', amount: number) => Promise<void>;
}

const TradePanel: React.FC<TradePanelProps> = ({
  stock,
  user,
  holdings = [],
  onClose,
  onTrade,
}) => {
  const [action, setAction] = useState<'BUY' | 'SELL'>('BUY');
  const [amount, setAmount] = useState<string>('1000');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setErrorMsg(null);
    setAction('BUY');
    setAmount('1000');
  }, [stock?.ticker]);

  if (!stock) return null;

  const numericAmount = parseFloat(amount) || 0;
  const estimatedShares = stock.price > 0 ? numericAmount / stock.price : 0;
  const currentHolding = holdings.find((h) => h.ticker === stock.ticker);
  const heldShares = currentHolding?.quantity || 0;
  const maxSellValue = heldShares * stock.price;
  const availableCash = user?.virtual_cash || 0;

  const quickAmounts = [500, 1000, 5000];

  const insufficientCash = action === 'BUY' && numericAmount > availableCash;
  const insufficientShares = action === 'SELL' && numericAmount > maxSellValue + 0.01;
  const isDisabled =
    isProcessing || numericAmount <= 0 || insufficientCash || insufficientShares;

  const handleExecute = async () => {
    if (isDisabled) return;
    setErrorMsg(null);
    setIsProcessing(true);
    try {
      await onTrade(action, numericAmount);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Order could not be executed';
      setErrorMsg(msg);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]">
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="fixed right-0 top-0 w-full sm:w-[448px] min-h-dvh bg-surface border-l border-border p-6 sm:p-8 flex flex-col overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Order ticket for ${stock.ticker}`}
        >
          <div className="flex justify-between items-center pb-6 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-surface-raised border border-border flex items-center justify-center font-mono text-sm font-medium text-main">
                {stock.ticker.slice(0, 2)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-mono text-lg font-medium text-main">{stock.ticker}</h2>
                  <span className="text-[11px] font-mono text-muted">NSE</span>
                </div>
                <p className="text-xs font-mono tabular-nums text-secondary mt-0.5">
                  {formatCurrency(stock.price)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close order ticket"
              className="w-9 h-9 flex items-center justify-center hover:bg-surface-raised rounded-lg transition-colors duration-150"
            >
              <X className="w-4 h-4 text-muted" strokeWidth={1.5} />
            </button>
          </div>

          <div
            className="grid grid-cols-2 p-1 bg-surface-raised rounded-lg mt-6 border border-border"
            role="tablist"
            aria-label="Order side"
          >
            <button
              type="button"
              role="tab"
              aria-selected={action === 'BUY'}
              onClick={() => {
                setAction('BUY');
                setErrorMsg(null);
              }}
              className={cn(
                'h-9 rounded-md text-sm font-medium transition-colors duration-150',
                action === 'BUY' ? 'bg-surface text-positive' : 'text-muted hover:text-main'
              )}
            >
              Buy
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={action === 'SELL'}
              onClick={() => {
                setAction('SELL');
                setErrorMsg(null);
              }}
              className={cn(
                'h-9 rounded-md text-sm font-medium transition-colors duration-150',
                action === 'SELL' ? 'bg-surface text-negative' : 'text-muted hover:text-main'
              )}
            >
              Sell
            </button>
          </div>

          <div className="flex-1 mt-8">
            <div className="relative pb-6 border-b border-border">
              <label className="block text-xs text-muted mb-2">Order amount (₹)</label>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-2xl text-muted">₹</span>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setErrorMsg(null);
                  }}
                  className="w-full bg-transparent border-none font-mono tabular-nums text-4xl font-medium focus:outline-none placeholder:text-muted/40 text-main"
                  placeholder="0"
                />
              </div>

              <div className="flex flex-wrap gap-2 mt-4">
                {quickAmounts.map((amt) => (
                  <button
                    type="button"
                    key={amt}
                    onClick={() => {
                      setAmount(amt.toString());
                      setErrorMsg(null);
                    }}
                    className="h-8 px-3 rounded-lg border border-border bg-surface-raised hover:bg-surface-hover transition-colors duration-150 text-xs font-mono tabular-nums text-secondary hover:text-main"
                  >
                    ₹{amt.toLocaleString('en-IN')}
                  </button>
                ))}
                {action === 'SELL' && heldShares > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setAmount(maxSellValue.toFixed(2));
                      setErrorMsg(null);
                    }}
                    className="h-8 px-3 rounded-lg border border-border bg-surface-raised hover:bg-surface-hover transition-colors duration-150 text-xs font-mono text-secondary hover:text-main"
                  >
                    All held
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-3 bg-surface-raised p-4 rounded-lg border border-border mt-6 text-xs">
              <div className="flex justify-between items-center">
                <span className="text-secondary">Estimated shares</span>
                <span className="font-mono tabular-nums font-medium text-main">
                  {estimatedShares.toFixed(4)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-secondary">Available cash</span>
                <span className="font-mono tabular-nums font-medium text-main">
                  {formatCurrency(availableCash)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-secondary">Current position</span>
                <span className="font-mono tabular-nums font-medium text-main">
                  {heldShares.toFixed(4)} sh ({formatCurrency(maxSellValue)})
                </span>
              </div>
            </div>

            {(insufficientCash || insufficientShares || errorMsg) && (
              <div className="mt-4 p-3 rounded-lg bg-negative/10 border border-negative/25 text-negative text-xs">
                {errorMsg ||
                  (insufficientCash
                    ? `Order exceeds available virtual cash (${formatCurrency(availableCash)}).`
                    : `You currently hold ${heldShares.toFixed(4)} shares (${formatCurrency(maxSellValue)}).`)}
              </div>
            )}
          </div>

          <div className="mt-auto pt-6 space-y-4">
            <div className="flex items-start gap-2.5 p-3.5 bg-surface-raised rounded-lg border border-border">
              <Info className="w-4 h-4 text-muted shrink-0 mt-0.5" strokeWidth={1.5} />
              <p className="text-xs text-secondary leading-relaxed">
                Simulated order at the current NSE quote. Your journal records RSI, volume trend, and a post-trade review automatically.
              </p>
            </div>

            <button
              type="button"
              onClick={handleExecute}
              disabled={isDisabled}
              className="btn-primary w-full"
            >
              {isProcessing ? (
                <span className="w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
              ) : (
                <>
                  <span>{action === 'BUY' ? 'Place buy order' : 'Place sell order'}</span>
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </>
              )}
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default TradePanel;
