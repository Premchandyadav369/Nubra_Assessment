import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, Edit2, Plus, Trash2 } from 'lucide-react';
import { useMarketSnapshot } from '@/hooks/useMarketData';
import { useTradingStore } from '@/stores/useTradingStore';
import type { Instrument } from '@/types/trading';
import { SimulatedBadge } from '@/components/common/StatusBadge';

export function WatchlistsPage() {
  const {
    account,
    selectedWatchlistId,
    selectWatchlist,
    createWatchlist,
    renameWatchlist,
    deleteWatchlist,
    addSymbolToWatchlist,
    removeSymbolFromWatchlist,
    moveSymbolInWatchlist,
  } = useTradingStore();

  const { data: snapshot = [] } = useMarketSnapshot();
  const [newListName, setNewListName] = useState('');
  const [renameText, setRenameText] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [selectedSymbolToAdd, setSelectedSymbolToAdd] = useState('RELIANCE');
  const [feedback, setFeedback] = useState<string | null>(null);

  const instrumentMap = useMemo(() => {
    const map: Record<string, Instrument> = {};
    for (const s of snapshot) map[s.symbol] = s;
    return map;
  }, [snapshot]);

  const equities = useMemo(() => snapshot.filter((i) => !i.isIndex), [snapshot]);
  const active =
    account.watchlists.find((w) => w.id === selectedWatchlistId) ?? account.watchlists[0];

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    createWatchlist(newListName);
    setNewListName('');
    setFeedback(null);
  };

  const handleAddSymbol = () => {
    if (!active) return;
    const added = addSymbolToWatchlist(active.id, selectedSymbolToAdd);
    if (!added) {
      setFeedback(`${selectedSymbolToAdd} is already in "${active.name}" (duplicates prevented).`);
    } else {
      setFeedback(null);
    }
  };

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !renameText.trim()) return;
    renameWatchlist(active.id, renameText);
    setEditingName(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">Watchlists</h1>
            <SimulatedBadge label="PERSISTED PER USER" />
          </div>
          <p className="text-xs text-muted mt-0.5">
            Organize stocks you are monitoring. Duplicates within the same watchlist are automatically blocked.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Watchlist Tabs & Creation */}
        <div className="lg:col-span-4 space-y-4">
          <div className="surface-card p-4 space-y-3">
            <h2 className="text-sm font-semibold">Your Watchlists</h2>
            <ul className="space-y-1.5">
              {account.watchlists.map((wl) => (
                <li key={wl.id}>
                  <button
                    type="button"
                    onClick={() => {
                      selectWatchlist(wl.id);
                      setEditingName(false);
                      setFeedback(null);
                    }}
                    className={`w-full flex items-center justify-between rounded border px-3 py-2 text-xs font-medium ${
                      wl.id === active?.id
                        ? 'border-blue-500 bg-blue-500/10 text-[var(--text-primary)]'
                        : 'border-subtle text-muted hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span className="truncate">{wl.name}</span>
                    <span className="tabular-nums text-[11px]">{wl.symbols.length}</span>
                  </button>
                </li>
              ))}
            </ul>

            <form onSubmit={handleCreate} className="pt-2 border-t border-subtle flex gap-2">
              <input
                type="text"
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder="New watchlist name..."
                aria-label="New watchlist name"
                className="flex-1 rounded border border-subtle bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Create
              </button>
            </form>
          </div>
        </div>

        {/* Right: Active Watchlist Instruments */}
        <div className="lg:col-span-8 surface-card p-4 space-y-4">
          {active && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle pb-3">
                {editingName ? (
                  <form onSubmit={handleSaveRename} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={renameText}
                      onChange={(e) => setRenameText(e.target.value)}
                      className="rounded border border-subtle bg-[var(--bg-elevated)] px-2.5 py-1 text-sm"
                    />
                    <button
                      type="submit"
                      className="rounded bg-blue-600 px-3 py-1 text-xs font-semibold text-white"
                    >
                      Save
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-semibold">{active.name}</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setRenameText(active.name);
                        setEditingName(true);
                      }}
                      aria-label="Rename watchlist"
                      className="text-muted hover:text-[var(--text-primary)] p-1"
                    >
                      <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedSymbolToAdd}
                    onChange={(e) => setSelectedSymbolToAdd(e.target.value)}
                    aria-label="Select stock to add"
                    className="rounded border border-subtle bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs"
                  >
                    {equities.map((eq) => (
                      <option key={eq.symbol} value={eq.symbol}>
                        {eq.symbol} — {eq.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddSymbol}
                    className="rounded bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    Add Stock
                  </button>
                  {account.watchlists.length > 1 && (
                    <button
                      type="button"
                      onClick={() => deleteWatchlist(active.id)}
                      className="inline-flex items-center gap-1 rounded border border-rose-500/30 px-2.5 py-1.5 text-xs text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  )}
                </div>
              </div>

              {feedback && (
                <div className="rounded border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
                  {feedback}
                </div>
              )}

              {active.symbols.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted">
                  This watchlist has no stocks yet. Select a stock above and click Add Stock.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border-subtle)] text-xs">
                  {active.symbols.map((sym, index) => {
                    const st = instrumentMap[sym];
                    const chg = st ? st.price - st.prevClose : 0;
                    const pct = st ? (chg / st.prevClose) * 100 : 0;
                    const up = chg >= 0;

                    return (
                      <li key={sym} className="py-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <Link
                            to={`/stocks/${sym}`}
                            className="text-sm font-semibold hover:text-blue-500"
                          >
                            {sym}
                          </Link>
                          <div className="text-[11px] text-muted">{st?.name ?? sym}</div>
                        </div>

                        <div className="flex items-center gap-4 tabular-nums">
                          {st && (
                            <div className="text-right">
                              <div className="font-semibold">₹{st.price.toFixed(2)}</div>
                              <div className={up ? 'text-emerald-500' : 'text-rose-500'}>
                                {up ? '+' : ''}
                                {pct.toFixed(2)}%
                              </div>
                            </div>
                          )}

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={index === 0}
                              onClick={() => moveSymbolInWatchlist(active.id, sym, 'up')}
                              aria-label={`Move ${sym} up`}
                              className="rounded border border-subtle p-1 text-muted disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={index === active.symbols.length - 1}
                              onClick={() => moveSymbolInWatchlist(active.id, sym, 'down')}
                              aria-label={`Move ${sym} down`}
                              className="rounded border border-subtle p-1 text-muted disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSymbolFromWatchlist(active.id, sym)}
                              aria-label={`Remove ${sym} from watchlist`}
                              className="rounded border border-subtle p-1 text-rose-400 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <Link
                              to={`/stocks/${sym}`}
                              className="rounded bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-500"
                            >
                              Trade
                            </Link>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
