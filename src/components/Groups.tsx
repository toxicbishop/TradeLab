import React, { useState, useEffect, useCallback } from 'react';
import { Users, Plus, UserPlus, Check, X, Copy } from 'lucide-react';
import { getAuthHeaders } from '../lib/api';
import { Stock } from '../types';
import { cn, formatCurrency } from '../utils';

interface GroupSummary {
  id: string;
  name: string;
  invite_code: string;
  vote_mode: 'majority' | 'unanimous';
  virtual_corpus: number;
  created_by: string;
  created_at: string;
  _count: { members: number };
}

interface GroupMember {
  user_id: string;
  name: string;
  contribution: number;
  units_held: number;
  joined_at: string;
}

interface GroupHolding {
  ticker: string;
  quantity: number;
  avg_buy_price: number;
  current_price: number;
  pnl: number;
  pnl_pct: number;
}

interface GroupProposal {
  id: string;
  group_id: string;
  proposed_by: string;
  proposed_by_name: string;
  ticker: string;
  action: 'BUY' | 'SELL';
  quantity: number;
  price_at_proposal: number;
  rationale?: string | null;
  status: 'open' | 'executed' | 'rejected' | 'expired';
  yes_count: number;
  no_count: number;
  required_yes: number;
  user_vote?: string | null;
  expires_at: string;
  created_at: string;
}

interface GroupDetail {
  id: string;
  name: string;
  invite_code: string;
  vote_mode: 'majority' | 'unanimous';
  virtual_corpus: number;
  created_by: string;
  created_at: string;
  members: GroupMember[];
  holdings: GroupHolding[];
  proposals: GroupProposal[];
}

interface GroupsProps {
  userId?: string;
  stocks: Stock[];
}

const Groups: React.FC<GroupsProps> = ({ userId, stocks }) => {
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [detail, setDetail] = useState<GroupDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Create & Join toggles
  const [panelMode, setPanelMode] = useState<'none' | 'create' | 'join'>('none');
  const [newGroupName, setNewGroupName] = useState('');
  const [initialContribution, setInitialContribution] = useState('10000');
  const [voteMode, setVoteMode] = useState<'majority' | 'unanimous'>('majority');
  const [inviteCode, setInviteCode] = useState('');
  const [joinContribution, setJoinContribution] = useState('10000');

  // Proposal form
  const [showProposalForm, setShowProposalForm] = useState(false);
  const [propTicker, setPropTicker] = useState(stocks[0]?.ticker || 'RELIANCE');
  const [propAction, setPropAction] = useState<'BUY' | 'SELL'>('BUY');
  const [propQuantity, setPropQuantity] = useState('1');
  const [propRationale, setPropRationale] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadGroups = useCallback(async () => {
    if (!userId) return;
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/groups?user_id=${encodeURIComponent(userId)}`, { headers });
      if (res.ok) {
        const data: GroupSummary[] = await res.json();
        setGroups(data);
        setSelectedGroupId((prev) =>
          prev && data.some((g) => g.id === prev) ? prev : data[0]?.id || null
        );
      }
    } catch {
      setErrorMsg('Could not load campus groups');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const loadDetail = useCallback(async (groupId: string) => {
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/groups/${encodeURIComponent(groupId)}`, { headers });
      if (res.ok) {
        setDetail(await res.json());
      }
    } catch {
      setErrorMsg('Could not load group ledger');
    }
  }, []);

  useEffect(() => {
    loadGroups();
  }, [loadGroups]);

  useEffect(() => {
    if (selectedGroupId) {
      loadDetail(selectedGroupId);
    } else {
      setDetail(null);
    }
  }, [selectedGroupId, loadDetail]);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !newGroupName.trim()) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/groups', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: newGroupName.trim(),
          initial_contribution: parseFloat(initialContribution) || 10000,
          vote_mode: voteMode,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Could not create group');
      }
      const created: GroupSummary = await res.json();
      setNewGroupName('');
      setPanelMode('none');
      await loadGroups();
      setSelectedGroupId(created.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create group');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoinGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/groups/join', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          invite_code: inviteCode.trim().toUpperCase(),
          contribution: parseFloat(joinContribution) || 10000,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Invalid invite code');
      }
      const joined: GroupSummary = await res.json();
      setInviteCode('');
      setPanelMode('none');
      await loadGroups();
      setSelectedGroupId(joined.id);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not join group');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGroupId) return;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(`/api/groups/${encodeURIComponent(selectedGroupId)}/proposals`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ticker: propTicker.trim().toUpperCase(),
          action: propAction,
          quantity: parseFloat(propQuantity) || 0,
          rationale: propRationale.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Could not submit proposal');
      }
      setPropRationale('');
      setShowProposalForm(false);
      await loadDetail(selectedGroupId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit proposal');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCastVote = async (proposalId: string, vote: 'yes' | 'no' | 'abstain') => {
    if (!selectedGroupId) return;
    setErrorMsg(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/groups/vote', {
        method: 'POST',
        headers,
        body: JSON.stringify({ proposal_id: proposalId, vote }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || 'Vote could not be recorded');
      }
      await loadDetail(selectedGroupId);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Vote failed');
    }
  };

  const handleCopyInvite = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="lab-page">
      <header className="lab-page-header">
        <div>
          <p className="metric-label">Collaboration</p>
          <h1 className="lab-page-title mt-1">Campus groups</h1>
          <p className="lab-page-subtitle">
            Pool virtual capital with classmates and vote on every NSE trade proposal
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPanelMode(panelMode === 'join' ? 'none' : 'join')}
            className="btn-secondary"
          >
            <UserPlus className="w-4 h-4 text-muted" strokeWidth={1.5} />
            <span>Join by code</span>
          </button>
          <button
            type="button"
            onClick={() => setPanelMode(panelMode === 'create' ? 'none' : 'create')}
            className="btn-primary"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
            <span>New group</span>
          </button>
        </div>
      </header>

      {errorMsg && (
        <div className="mb-6 p-3.5 rounded-lg bg-negative/10 border border-negative/25 text-negative text-xs">
          {errorMsg}
        </div>
      )}

      {panelMode === 'create' && (
        <form onSubmit={handleCreateGroup} className="lab-surface p-6 mb-6 space-y-4 max-w-xl">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-medium text-main">Create a campus trading desk</h2>
            <button
              type="button"
              onClick={() => setPanelMode('none')}
              className="text-xs text-muted hover:text-main"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Group name
              </label>
              <input
                type="text"
                required
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="e.g. KSIT Quant Club"
                className="w-full h-10 input-base px-3 text-sm focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Starting contribution (₹)
              </label>
              <input
                type="number"
                min="100"
                step="any"
                required
                value={initialContribution}
                onChange={(e) => setInitialContribution(e.target.value)}
                className="w-full h-10 input-base px-3 text-sm font-mono tabular-nums focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Approval rule
              </label>
              <select
                value={voteMode}
                onChange={(e) => setVoteMode(e.target.value as 'majority' | 'unanimous')}
                className="w-full h-10 input-base px-3 text-sm focus:outline-none"
              >
                <option value="majority">Majority vote</option>
                <option value="unanimous">Unanimous vote</option>
              </select>
            </div>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Creating' : 'Create group'}
          </button>
        </form>
      )}

      {panelMode === 'join' && (
        <form onSubmit={handleJoinGroup} className="lab-surface p-6 mb-6 space-y-4 max-w-xl">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-medium text-main">Join an existing group</h2>
            <button
              type="button"
              onClick={() => setPanelMode('none')}
              className="text-xs text-muted hover:text-main"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Invite code
              </label>
              <input
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="TL-XXXXXX"
                className="w-full h-10 input-base px-3 text-sm font-mono uppercase focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-secondary mb-1.5">
                Virtual contribution (₹)
              </label>
              <input
                type="number"
                min="100"
                step="any"
                required
                value={joinContribution}
                onChange={(e) => setJoinContribution(e.target.value)}
                className="w-full h-10 input-base px-3 text-sm font-mono tabular-nums focus:outline-none"
              />
            </div>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary">
            {submitting ? 'Joining' : 'Join group'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="lab-surface p-8 text-sm text-muted">Loading groups</div>
      ) : groups.length === 0 ? (
        <div className="lab-surface p-8 max-w-xl">
          <div className="w-10 h-10 bg-surface-raised border border-border rounded-lg flex items-center justify-center mb-4">
            <Users className="w-4 h-4 text-muted" strokeWidth={1.5} />
          </div>
          <h2 className="text-lg font-medium text-main">No groups joined yet</h2>
          <p className="text-secondary text-sm mt-2 leading-relaxed">
            Create a new campus trading group to receive a shareable invite code, or enter a classmate&apos;s `TL-` code to contribute virtual capital and vote on orders.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-6">
          <aside className="lab-surface overflow-hidden self-start" aria-label="Your groups">
            <div className="lab-surface-header bg-surface-raised">
              <span className="text-sm font-medium text-main">Your groups</span>
              <span className="text-xs font-mono text-muted tabular-nums">{groups.length}</span>
            </div>
            <div className="p-2 space-y-1">
              {groups.map((g) => {
                const active = g.id === selectedGroupId;
                return (
                  <button
                    type="button"
                    key={g.id}
                    onClick={() => setSelectedGroupId(g.id)}
                    className={cn(
                      'w-full text-left px-3 py-2.5 rounded-lg border transition-colors duration-150',
                      active
                        ? 'bg-surface-raised border-border text-main'
                        : 'border-transparent text-secondary hover:bg-surface-raised hover:text-main'
                    )}
                  >
                    <p className="text-sm font-medium truncate">{g.name}</p>
                    <div className="flex items-center justify-between text-xs font-mono text-muted mt-1 tabular-nums">
                      <span>{g.invite_code}</span>
                      <span>{g._count.members} members</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {detail && (
            <div className="space-y-6">
              <section className="lab-surface p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-border">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className="font-display text-2xl font-medium text-main">
                        {detail.name}
                      </h2>
                      <span className="px-2 py-0.5 rounded-md border border-border bg-surface-raised font-mono text-xs text-secondary">
                        {detail.vote_mode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyInvite(detail.invite_code)}
                      className="inline-flex items-center gap-1.5 text-xs font-mono text-muted hover:text-main mt-2 transition-colors duration-150"
                    >
                      <span>Invite: {detail.invite_code}</span>
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                      {copiedCode && <span className="text-positive">Copied</span>}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowProposalForm(!showProposalForm)}
                    className="btn-primary"
                  >
                    <Plus className="w-4 h-4" strokeWidth={1.5} />
                    <span>Propose order</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-5">
                  <div>
                    <p className="metric-label">Available corpus</p>
                    <p className="lab-number text-2xl text-main mt-1.5">
                      {formatCurrency(detail.virtual_corpus)}
                    </p>
                  </div>
                  <div>
                    <p className="metric-label">Members</p>
                    <p className="lab-number text-2xl text-main mt-1.5">
                      {detail.members.length}
                    </p>
                  </div>
                  <div>
                    <p className="metric-label">Active holdings</p>
                    <p className="lab-number text-2xl text-main mt-1.5">
                      {detail.holdings.length}
                    </p>
                  </div>
                </div>
              </section>

              {showProposalForm && (
                <form onSubmit={handleCreateProposal} className="lab-surface p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-medium text-main">New trade proposal</h3>
                    <button
                      type="button"
                      onClick={() => setShowProposalForm(false)}
                      className="text-xs text-muted hover:text-main"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-secondary mb-1.5">
                        NSE ticker
                      </label>
                      <input
                        type="text"
                        required
                        list="group-nse-tickers"
                        value={propTicker}
                        onChange={(e) => setPropTicker(e.target.value)}
                        placeholder="RELIANCE"
                        className="w-full h-10 input-base px-3 text-sm font-mono uppercase focus:outline-none"
                      />
                      <datalist id="group-nse-tickers">
                        {stocks.map((s) => (
                          <option key={s.ticker} value={s.ticker} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-secondary mb-1.5">
                        Side
                      </label>
                      <select
                        value={propAction}
                        onChange={(e) => setPropAction(e.target.value as 'BUY' | 'SELL')}
                        className="w-full h-10 input-base px-3 text-sm focus:outline-none"
                      >
                        <option value="BUY">Buy</option>
                        <option value="SELL">Sell</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-secondary mb-1.5">
                        Shares
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        required
                        value={propQuantity}
                        onChange={(e) => setPropQuantity(e.target.value)}
                        className="w-full h-10 input-base px-3 text-sm font-mono tabular-nums focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-secondary mb-1.5">
                      Trade thesis
                    </label>
                    <input
                      type="text"
                      value={propRationale}
                      onChange={(e) => setPropRationale(e.target.value)}
                      placeholder="Why should the group take this position?"
                      className="w-full h-10 input-base px-3 text-sm focus:outline-none"
                    />
                  </div>
                  <button type="submit" disabled={submitting} className="btn-primary">
                    {submitting ? 'Submitting' : 'Submit for vote'}
                  </button>
                </form>
              )}

              <section className="lab-surface overflow-hidden">
                <div className="lab-surface-header bg-surface-raised">
                  <h3 className="text-base font-medium text-main">Trade proposals</h3>
                  <span className="text-xs font-mono text-muted tabular-nums">
                    {detail.proposals.length} logged
                  </span>
                </div>

                {detail.proposals.length === 0 ? (
                  <div className="p-6 text-sm text-secondary">
                    No trade proposals yet. Click &quot;Propose order&quot; to open the first vote.
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {detail.proposals.map((prop) => (
                      <div key={prop.id} className="p-5 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <span
                              className={cn(
                                'px-2 py-0.5 rounded-md font-mono text-xs border',
                                prop.action === 'BUY'
                                  ? 'bg-positive/10 text-positive border-positive/25'
                                  : 'bg-negative/10 text-negative border-negative/25'
                              )}
                            >
                              {prop.action}
                            </span>
                            <div>
                              <span className="font-mono text-sm font-medium text-main">
                                {prop.quantity} × {prop.ticker}
                              </span>
                              <span className="ml-2 text-xs font-mono text-muted tabular-nums">
                                @ {formatCurrency(prop.price_at_proposal)}
                              </span>
                              <p className="text-xs text-muted mt-0.5">
                                Proposed by {prop.proposed_by_name}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                            <span className="text-secondary">
                              {prop.yes_count}/{prop.required_yes} yes · {prop.no_count} no
                            </span>
                            <span
                              className={cn(
                                'px-2 py-0.5 rounded-md border',
                                prop.status === 'executed'
                                  ? 'border-positive/25 text-positive bg-positive/10'
                                  : prop.status === 'rejected'
                                    ? 'border-negative/25 text-negative bg-negative/10'
                                    : 'border-border text-main bg-surface-raised'
                              )}
                            >
                              {prop.status}
                            </span>
                          </div>
                        </div>

                        {prop.rationale && (
                          <p className="text-xs sm:text-sm text-secondary">{prop.rationale}</p>
                        )}

                        {prop.status === 'open' && !prop.user_vote && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleCastVote(prop.id, 'yes')}
                              className="h-8 px-3 rounded-lg border border-positive/30 bg-positive/10 text-positive text-xs font-medium inline-flex items-center gap-1.5 hover:bg-positive/15 transition-colors duration-150"
                            >
                              <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCastVote(prop.id, 'no')}
                              className="h-8 px-3 rounded-lg border border-negative/30 bg-negative/10 text-negative text-xs font-medium inline-flex items-center gap-1.5 hover:bg-negative/15 transition-colors duration-150"
                            >
                              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                              Reject
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCastVote(prop.id, 'abstain')}
                              className="btn-secondary h-8 px-3 text-xs"
                            >
                              Abstain
                            </button>
                          </div>
                        )}

                        {prop.user_vote && (
                          <p className="text-xs font-mono text-muted">
                            Your vote: {prop.user_vote}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {detail.holdings.length > 0 && (
                <section className="lab-surface overflow-hidden">
                  <div className="lab-surface-header bg-surface-raised">
                    <h3 className="text-base font-medium text-main">Group holdings</h3>
                    <span className="text-xs font-mono text-muted tabular-nums">
                      {detail.holdings.length} active
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="text-xs text-muted border-b border-border">
                          <th className="px-5 py-3 font-medium">Ticker</th>
                          <th className="px-5 py-3 font-medium text-right">Shares</th>
                          <th className="px-5 py-3 font-medium text-right">Avg cost</th>
                          <th className="px-5 py-3 font-medium text-right">Live price</th>
                          <th className="px-5 py-3 font-medium text-right">P&amp;L</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {detail.holdings.map((h) => (
                          <tr key={h.ticker}>
                            <td className="px-5 py-3 font-mono text-sm text-main">{h.ticker}</td>
                            <td className="px-5 py-3 font-mono text-sm tabular-nums text-secondary text-right">
                              {h.quantity.toFixed(4)}
                            </td>
                            <td className="px-5 py-3 font-mono text-sm tabular-nums text-secondary text-right">
                              {formatCurrency(h.avg_buy_price)}
                            </td>
                            <td className="px-5 py-3 font-mono text-sm tabular-nums text-main text-right">
                              {formatCurrency(h.current_price)}
                            </td>
                            <td
                              className={cn(
                                'px-5 py-3 font-mono text-xs tabular-nums text-right',
                                h.pnl >= 0 ? 'text-positive' : 'text-negative'
                              )}
                            >
                              {h.pnl >= 0 ? '+' : ''}
                              {formatCurrency(h.pnl)} ({h.pnl_pct.toFixed(2)}%)
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Groups;
