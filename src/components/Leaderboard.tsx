import React, { useState, useEffect } from 'react';
import { Trophy } from 'lucide-react';
import { formatCurrency } from '../utils';

interface LeaderboardEntry {
  rank: number;
  user_id: string;
  name: string;
  college: string;
  value: number;
  return_pct: number;
}

interface LeaderboardProps {
  currentUserId?: string;
  currentUserCollege?: string;
}

const Leaderboard: React.FC<LeaderboardProps> = ({
  currentUserId,
  currentUserCollege,
}) => {
  const [scope, setScope] = useState<'Global' | 'Campus'>('Global');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/leaderboard')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (active && Array.isArray(data)) {
          setEntries(data);
        }
      })
      .catch(() => {
        // Keep empty list on network error
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleEntries =
    scope === 'Campus' && currentUserCollege
      ? entries
          .filter(
            (e) => e.college.toLowerCase() === currentUserCollege.trim().toLowerCase()
          )
          .map((e, idx) => ({ ...e, rank: idx + 1 }))
      : entries;

  const currentStanding = visibleEntries.find((e) => e.user_id === currentUserId);

  return (
    <div className="lab-page">
      <header className="lab-page-header">
        <div>
          <p className="metric-label">Rankings</p>
          <h1 className="lab-page-title mt-1">Cohort leaderboard</h1>
          <p className="lab-page-subtitle">
            Standings reflect live paper-trading portfolio value vs ₹10,000 starting cash
          </p>
        </div>

        <div
          className="flex gap-1 bg-surface-raised border border-border rounded-lg p-1"
          role="tablist"
          aria-label="Ranking scope"
        >
          {(['Global', 'Campus'] as const).map((item) => (
            <button
              type="button"
              key={item}
              role="tab"
              aria-selected={scope === item}
              className="lab-tab"
              onClick={() => setScope(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-[1.5fr_.7fr] gap-6">
        <div className="lab-surface overflow-hidden">
          <div className="lab-surface-header bg-surface-raised">
            <div>
              <h2 className="text-base font-medium text-main">
                {scope === 'Campus' && currentUserCollege
                  ? `${currentUserCollege} cohort`
                  : `${scope} standings`}
              </h2>
              <p className="text-xs text-muted mt-0.5">Ranked by total portfolio equity</p>
            </div>
            <Trophy className="w-4 h-4 text-muted" strokeWidth={1.5} />
          </div>

          <div className="hidden md:grid grid-cols-[56px_minmax(0,1.3fr)_minmax(0,1fr)_auto] gap-4 px-5 py-3 text-xs font-medium text-muted border-b border-border">
            <span>Rank</span>
            <span>Trader</span>
            <span className="text-right">Portfolio value</span>
            <span className="text-right w-24">Total return</span>
          </div>

          {loading ? (
            <div className="p-6 text-sm text-muted">Loading standings</div>
          ) : scope === 'Campus' && !currentUserCollege ? (
            <div className="p-6 text-sm text-secondary">
              Add your college name in Settings to filter standings to your campus cohort.
            </div>
          ) : visibleEntries.length === 0 ? (
            <div className="p-6 text-sm text-secondary">
              No active traders recorded yet in this view.
            </div>
          ) : (
            visibleEntries.map((entry) => {
              const isSelf = entry.user_id === currentUserId;
              const positive = entry.return_pct >= 0;
              return (
                <div
                  className={`lab-row ${isSelf ? 'bg-surface-raised' : ''}`}
                  key={entry.user_id}
                >
                  <span
                    className={`font-mono text-sm tabular-nums ${
                      entry.rank <= 3 ? 'text-brand-primary font-medium' : 'text-muted'
                    }`}
                  >
                    #{entry.rank}
                  </span>
                  <div className="min-w-0">
                    <span className="block text-sm font-medium text-main truncate">
                      {entry.name}
                      {isSelf && (
                        <span className="ml-2 text-xs font-mono text-brand-primary">You</span>
                      )}
                    </span>
                    <span className="block text-xs text-muted truncate mt-0.5">
                      {entry.college}
                    </span>
                  </div>
                  <span className="lab-hide-mobile text-sm font-mono tabular-nums text-main text-right">
                    {formatCurrency(entry.value)}
                  </span>
                  <span
                    className={`text-sm font-mono tabular-nums text-right w-24 ${
                      positive ? 'text-positive' : 'text-negative'
                    }`}
                  >
                    {positive ? '+' : ''}
                    {entry.return_pct.toFixed(2)}%
                  </span>
                </div>
              );
            })
          )}
        </div>

        <aside className="lab-surface p-6 flex flex-col self-start">
          <p className="metric-label">Your standing</p>
          <p className="lab-number text-4xl text-main mt-3">
            {currentStanding ? `#${currentStanding.rank}` : '—'}
          </p>
          <p className="text-sm text-secondary mt-2">
            {currentStanding
              ? `Out of ${visibleEntries.length} ${
                  visibleEntries.length === 1 ? 'trader' : 'traders'
                } in ${scope.toLowerCase()} view`
              : 'Execute a trade or sync your portfolio to appear in the standings'}
          </p>

          {currentStanding && (
            <div className="mt-6 pt-5 border-t border-border space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-muted">Current equity</span>
                <span className="font-mono tabular-nums text-main">
                  {formatCurrency(currentStanding.value)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Return vs ₹10,000</span>
                <span
                  className={`font-mono tabular-nums ${
                    currentStanding.return_pct >= 0 ? 'text-positive' : 'text-negative'
                  }`}
                >
                  {currentStanding.return_pct >= 0 ? '+' : ''}
                  {currentStanding.return_pct.toFixed(2)}%
                </span>
              </div>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
};

export default Leaderboard;
