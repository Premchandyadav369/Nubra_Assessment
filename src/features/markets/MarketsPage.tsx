import { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowUp, ArrowUpDown, Bookmark, BookmarkCheck, Search } from 'lucide-react';
import { useMarketSnapshot } from '@/hooks/useMarketData';
import { useTradingStore } from '@/stores/useTradingStore';
import type { InstrumentCategory } from '@/types/trading';
import { SimulatedBadge } from '@/components/common/StatusBadge';

type SortKey = 'symbol' | 'price' | 'changePct' | 'volume' | 'marketCapCr';

const CATEGORIES: { id: InstrumentCategory | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'All equities' },
  { id: 'LARGE_CAP', label: 'Large cap' },
  { id: 'IT', label: 'IT' },
  { id: 'BANKING', label: 'Banking' },
  { id: 'ENERGY', label: 'Energy' },
  { id: 'CONSUMER', label: 'Consumer' },
  { id: 'AUTO', label: 'Auto' },
  { id: 'PHARMA', label: 'Pharma' },
];

export function MarketsPage() {
  const { account, selectedWatchlistId, addSymbolToWatchlist, removeSymbolFromWatchlist, recordAnalyticsEvent } =
    useTradingStore();
  const { data: snapshot = [], isLoading } = useMarketSnapshot();

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<InstrumentCategory | 'ALL'>('ALL');
  const [quickFilter, setQuickFilter] = useState<'ALL' | 'GAINERS' | 'LOSERS' | 'ACTIVE'>('ALL');
  const [sortKey, setSortKey] = useState<SortKey>('marketCapCr');
  const [sortDir, setSortDir] = useState<'ascending' | 'descending'>('descending');

  const filterInputId = useId();
  const captionId = useId();
  const statusId = useId();

  useEffect(() => {
    recordAnalyticsEvent('INSTRUMENT_DISCOVERY');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeWatchlist =
    account.watchlists.find((w) => w.id === selectedWatchlistId) ?? account.watchlists[0];

  const indices = useMemo(() => snapshot.filter((i) => i.isIndex), [snapshot]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = snapshot.filter((i) => !i.isIndex);

    if (category !== 'ALL') {
      list = list.filter((i) => i.category === category);
    }
    if (q) {
      list = list.filter(
        (i) =>
          i.symbol.toLowerCase().includes(q) ||
          i.name.toLowerCase().includes(q) ||
          i.sector.toLowerCase().includes(q),
      );
    }
    if (quickFilter === 'GAINERS') {
      list = list.filter((i) => i.price >= i.prevClose);
    } else if (quickFilter === 'LOSERS') {
      list = list.filter((i) => i.price < i.prevClose);
    }

    const factor = sortDir === 'ascending' ? 1 : -1;
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

    return [...list].sort((a, b) => {
      if (quickFilter === 'ACTIVE' && sortKey === 'marketCapCr') {
        return b.volume - a.volume;
      }
      if (sortKey === 'symbol') return factor * collator.compare(a.symbol, b.symbol);
      if (sortKey === 'changePct') {
        const ac = (a.price - a.prevClose) / a.prevClose;
        const bc = (b.price - b.prevClose) / b.prevClose;
        return factor * (ac - bc);
      }
      return factor * (a[sortKey] - b[sortKey]);
    });
  }, [snapshot, category, query, quickFilter, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'ascending' ? 'descending' : 'ascending'));
    } else {
      setSortKey(key);
      setSortDir('ascending');
    }
  };

  const toggleWatchlist = (symbol: string) => {
    if (!activeWatchlist) return;
    if (activeWatchlist.symbols.includes(symbol)) {
      removeSymbolFromWatchlist(activeWatchlist.id, symbol);
    } else {
      addSymbolToWatchlist(activeWatchlist.id, symbol);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-medium tracking-tight">Markets &amp; discovery</h1>
            <SimulatedBadge label="Simulated NSE/BSE feed" />
          </div>
          <p className="text-xs text-muted mt-1">
            Search Indian equities, filter by sector, bookmark to watchlists, and inspect any stock before ordering
          </p>
        </div>
      </div>

      {/* Indices Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {indices.map((idx) => {
          const chg = idx.price - idx.prevClose;
          const pct = (chg / idx.prevClose) * 100;
          const up = chg >= 0;
          return (
            <div key={idx.id} className="surface-card p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium">{idx.symbol}</span>
                <span className="text-xs text-muted">{idx.exchange}</span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between tabular-nums">
                <span className="text-lg font-medium">
                  {idx.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
                <span className={`text-xs font-medium ${up ? 'text-pos' : 'text-neg'}`}>
                  {up ? '+' : ''}
                  {pct.toFixed(2)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Search & Filter Controls */}
      <div className="surface-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <search className="relative flex-1 min-w-[220px] max-w-md">
            <label htmlFor={filterInputId} className="visually-hidden">
              Filter stocks
            </label>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              id={filterInputId}
              name="marketFilter"
              type="search"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter stocks"
              className="w-full h-9 rounded-lg border border-subtle bg-[var(--bg-elevated)] pl-9 pr-3 text-xs"
            />
          </search>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ['ALL', 'All'],
                ['GAINERS', 'Gainers'],
                ['LOSERS', 'Losers'],
                ['ACTIVE', 'Volume leaders'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={quickFilter === id}
                onClick={() => setQuickFilter(id)}
                className={`btn-press rounded-lg border h-8 px-3 font-medium ${
                  quickFilter === id
                    ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'border-subtle text-muted hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={category === c.id}
              onClick={() => setCategory(c.id)}
              className={`btn-press rounded-md px-3 py-1.5 text-xs font-medium ${
                category === c.id
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-elevated)] text-muted hover:text-[var(--text-primary)]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sortable Semantic Table */}
      <div className="surface-card overflow-hidden">
        <div id={statusId} role="status" className="visually-hidden">
          Sorted by {sortKey}, {sortDir}, {rows.length} rows
        </div>
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={captionId}
          className="nubra-table-wrap"
        >
          <table className="nubra-table">
            <caption id={captionId} className="sr-only">
              Simulated Indian Equities Market Snapshot
            </caption>
            <thead>
              <tr>
                <th scope="col" aria-sort={sortKey === 'symbol' ? sortDir : undefined}>
                  <button
                    type="button"
                    aria-description="Sortable"
                    onClick={() => handleSort('symbol')}
                  >
                    <span>Symbol</span>
                    {sortKey === 'symbol' ? (
                      sortDir === 'ascending' ? (
                        <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      ) : (
                        <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                      )
                    ) : (
                      <ArrowUpDown className="h-3.5 w-3.5 opacity-40" strokeWidth={1.5} aria-hidden="true" />
                    )}
                  </button>
                </th>
                <th scope="col">Sector</th>
                <th scope="col" aria-sort={sortKey === 'price' ? sortDir : undefined}>
                  <button
                    type="button"
                    aria-description="Sortable"
                    onClick={() => handleSort('price')}
                  >
                    <span>LTP (sim)</span>
                  </button>
                </th>
                <th scope="col" aria-sort={sortKey === 'changePct' ? sortDir : undefined}>
                  <button
                    type="button"
                    aria-description="Sortable"
                    onClick={() => handleSort('changePct')}
                  >
                    <span>Day change</span>
                  </button>
                </th>
                <th scope="col" aria-sort={sortKey === 'volume' ? sortDir : undefined}>
                  <button
                    type="button"
                    aria-description="Sortable"
                    onClick={() => handleSort('volume')}
                  >
                    <span>Volume</span>
                  </button>
                </th>
                <th scope="col" aria-sort={sortKey === 'marketCapCr' ? sortDir : undefined}>
                  <button
                    type="button"
                    aria-description="Sortable"
                    onClick={() => handleSort('marketCapCr')}
                  >
                    <span>Market cap (Cr)</span>
                  </button>
                </th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-muted">
                    Loading simulated market catalog...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-muted">
                    No matching instruments found. Try clearing your search filter.
                  </td>
                </tr>
              ) : (
                rows.map((st) => {
                  const chg = st.price - st.prevClose;
                  const pct = (chg / st.prevClose) * 100;
                  const up = chg >= 0;
                  const inWl = activeWatchlist?.symbols.includes(st.symbol);

                  return (
                    <tr key={st.id}>
                      <th scope="row" className="text-left font-normal">
                        <Link to={`/stocks/${st.symbol}`} className="hover:text-[var(--accent)]">
                          <span className="font-medium block text-[var(--text-primary)]">{st.symbol}</span>
                          <span className="text-xs text-muted">{st.name}</span>
                        </Link>
                      </th>
                      <td className="text-xs text-muted">{st.sector}</td>
                      <td className="tabular-nums font-medium">₹{st.price.toFixed(2)}</td>
                      <td className={`tabular-nums font-medium ${up ? 'text-pos' : 'text-neg'}`}>
                        {up ? '+' : ''}
                        {chg.toFixed(2)} ({up ? '+' : ''}
                        {pct.toFixed(2)}%)
                      </td>
                      <td className="tabular-nums text-xs text-muted">
                        {(st.volume / 1_000_000).toFixed(2)}M
                      </td>
                      <td className="tabular-nums text-xs text-muted">
                        ₹{st.marketCapCr.toLocaleString('en-IN')}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => toggleWatchlist(st.symbol)}
                            aria-label={inWl ? `Remove ${st.symbol} from watchlist` : `Add ${st.symbol} to watchlist`}
                            className={`btn-press inline-flex h-8 w-8 items-center justify-center rounded-md border ${
                              inWl
                                ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
                                : 'border-subtle text-muted hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {inWl ? (
                              <BookmarkCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                            ) : (
                              <Bookmark className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                            )}
                          </button>
                          <Link
                            to={`/stocks/${st.symbol}`}
                            className="btn-press inline-flex h-8 items-center rounded-md bg-[var(--accent)] px-3 text-xs font-medium text-white hover:opacity-90"
                          >
                            Trade
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
