import React from 'react';
import { Trade, TradeAutopsyFlag } from '../types';
import { formatCurrency } from '../utils';
import { FileText, AlertCircle, CheckCircle2 } from 'lucide-react';

interface TradeHistoryProps {
  trades: Trade[];
}

function parseAutopsyFlags(trade: Trade): TradeAutopsyFlag[] {
  if (Array.isArray(trade.mistakeFlags) && trade.mistakeFlags.length > 0) {
    return trade.mistakeFlags;
  }
  if (!trade.mistake_flags || trade.mistake_flags === 'None') return [];
  try {
    const parsed = JSON.parse(trade.mistake_flags);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [
      {
        flag: trade.mistake_flags,
        severity: 'warning',
        lesson: '',
        fix: '',
      },
    ];
  }
}

const TradeHistory: React.FC<TradeHistoryProps> = ({ trades }) => {
  return (
    <section className="lab-surface overflow-hidden">
      <div className="lab-surface-header bg-surface-raised">
        <div>
          <h2 className="text-base font-medium text-main">Trade journal</h2>
          <p className="text-xs text-muted mt-0.5">
            Execution ledger paired with RSI, volume, and post-trade autopsy
          </p>
        </div>
        <span className="text-xs font-mono text-muted tabular-nums">
          {trades.length} {trades.length === 1 ? 'order' : 'orders'}
        </span>
      </div>

      {trades.length === 0 ? (
        <div className="px-6 py-10 flex items-center gap-4">
          <div className="w-10 h-10 rounded-lg bg-surface-raised border border-border flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4 text-muted" strokeWidth={1.5} />
          </div>
          <div>
            <p className="text-sm font-medium text-main">No orders recorded yet</p>
            <p className="text-xs text-secondary mt-1">
              Each executed order appears here with its entry RSI, volume context, and risk flag.
            </p>
          </div>
        </div>
      ) : (
        <div className="divide-y divide-border">
          {trades.map((trade) => {
            const flags = parseAutopsyFlags(trade);
            const primaryAutopsy = flags[0];
            const hasWarning =
              primaryAutopsy &&
              primaryAutopsy.severity !== 'info' &&
              primaryAutopsy.flag !== 'Market Volatility';

            const summaryText =
              trade.ai_analysis ||
              (primaryAutopsy
                ? `${primaryAutopsy.lesson} ${primaryAutopsy.fix}`.trim()
                : 'Order logged without technical flags.');

            return (
              <article
                key={trade.id}
                className="p-5 sm:p-6 hover:bg-surface-raised/60 transition-colors duration-150"
              >
                <div className="flex flex-wrap justify-between items-start gap-4">
                  <div className="flex items-center gap-3">
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono text-xs font-medium border ${
                        trade.action === 'BUY'
                          ? 'bg-positive/10 text-positive border-positive/25'
                          : 'bg-negative/10 text-negative border-negative/25'
                      }`}
                    >
                      {trade.action}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-mono text-sm font-medium text-main">
                          {trade.ticker}
                        </h3>
                        <span className="text-[11px] font-mono text-muted">NSE</span>
                      </div>
                      <p className="text-xs font-mono text-muted mt-0.5">
                        {new Date(trade.executed_at).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>

                  <div className="text-right font-mono tabular-nums">
                    <p className="text-sm font-medium text-main">
                      {formatCurrency(trade.total_value)}
                    </p>
                    <p className="text-xs text-muted mt-0.5">
                      {trade.quantity.toFixed(4)} sh @ {formatCurrency(trade.price)}
                    </p>
                  </div>
                </div>

                {/* Ledger Autopsy Strip (Signature) */}
                <div className="mt-4 p-4 bg-surface-raised rounded-lg border border-border space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-muted">
                      <span>
                        RSI{' '}
                        <span className="text-main">
                          {typeof trade.rsi_at_trade === 'number'
                            ? trade.rsi_at_trade.toFixed(1)
                            : '—'}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Volume{' '}
                        <span className="text-main">
                          {trade.volume_trend && trade.volume_trend !== 'unknown'
                            ? trade.volume_trend
                            : 'neutral'}
                        </span>
                      </span>
                    </div>

                    {primaryAutopsy && (
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          hasWarning ? 'text-negative' : 'text-positive'
                        }`}
                      >
                        {hasWarning ? (
                          <AlertCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        )}
                        {primaryAutopsy.flag}
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-secondary leading-relaxed">
                    {summaryText}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default TradeHistory;
