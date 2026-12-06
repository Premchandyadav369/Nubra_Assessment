import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  CandlestickChart,
  LineChart,
} from 'lucide-react';
import { useHistoricalPrices, useInstrument, useMarketDepth } from '@/hooks/useMarketData';
import { nubraIntelligence } from '@/services/intelligenceService';
import { useTradingStore } from '@/stores/useTradingStore';
import { PriceChart } from '@/components/common/PriceChart';
import { SimulatedBadge } from '@/components/common/StatusBadge';
import { OrderTicket } from '@/components/trading/OrderTicket';

const RANGES = ['1D', '1W', '1M', '3M', '1Y'] as const;

export function StockDetailPage() {
  const { symbol = 'RELIANCE' } = useParams();
  const decodedSymbol = decodeURIComponent(symbol).toUpperCase();

  const {
    user,
    account,
    selectedWatchlistId,
    addSymbolToWatchlist,
    removeSymbolFromWatchlist,
    recordAnalyticsEvent,
    toggleGuidanceStep,
  } = useTradingStore();

  const [range, setRange] = useState<(typeof RANGES)[number]>('1M');
  const [chartMode, setChartMode] = useState<'candlestick' | 'area'>('candlestick');
  const [stockBrief, setStockBrief] = useState<string | null>(null);
  const [loadingBrief, setLoadingBrief] = useState(false);

  const { data: instrument, isLoading } = useInstrument(decodedSymbol);
  const { data: candles = [] } = useHistoricalPrices(decodedSymbol, range);
  const { data: depth } = useMarketDepth(decodedSymbol);

  const activeWatchlist =
    account.watchlists.find((w) => w.id === selectedWatchlistId) ?? account.watchlists[0];
  const isInWatchlist = activeWatchlist?.symbols.includes(decodedSymbol) ?? false;

  useEffect(() => {
    setStockBrief(null);
    if (decodedSymbol) {
      recordAnalyticsEvent('STOCK_DETAIL_VIEW', decodedSymbol);
      toggleGuidanceStep('view_stock', true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [decodedSymbol]);

  const handleToggleWatchlist = () => {
    if (!activeWatchlist) return;
    if (isInWatchlist) {
      removeSymbolFromWatchlist(activeWatchlist.id, decodedSymbol);
    } else {
      addSymbolToWatchlist(activeWatchlist.id, decodedSymbol);
      toggleGuidanceStep('add_watchlist', true);
    }
  };

  const handleAskBrief = async () => {
    if (!instrument) return;
    setLoadingBrief(true);
    recordAnalyticsEvent('INTELLIGENCE_USED', instrument.symbol);
    const res = await nubraIntelligence.ask({
      intent: 'STOCK_BRIEF',
      query: `Explain ${instrument.symbol}`,
      mode: user.experienceMode,
      context: { instrument },
    });
    setStockBrief(res.answer);
    setLoadingBrief(false);
  };

  if (isLoading) {
    return (
      <div className="surface-card p-8 text-center text-sm text-muted">
        Loading simulated stock data for {decodedSymbol}...
      </div>
    );
  }

  if (!instrument) {
    return (
      <div className="surface-card p-8 text-center space-y-3">
        <h1 className="text-lg font-medium">Instrument not found</h1>
        <p className="text-xs text-muted">
          We couldn’t find "{decodedSymbol}" in the simulated equity universe.
        </p>
        <Link
          to="/markets"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
          Back to markets
        </Link>
      </div>
    );
  }

  const change = instrument.price - instrument.prevClose;
  const changePct = (change / instrument.prevClose) * 100;
  const isUp = change >= 0;
  const rangePosPct = Math.min(
    100,
    Math.max(
      0,
      ((instrument.price - instrument.week52Low) /
        Math.max(1, instrument.week52High - instrument.week52Low)) *
        100,
    ),
  );

  return (
    <div className="space-y-5">
      {/* Breadcrumb & Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/markets"
            className="inline-flex items-center gap-1 text-xs text-muted hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            Markets
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-medium tracking-tight">{instrument.symbol}</h1>
            <span className="rounded-md border border-subtle px-2 py-0.5 text-xs text-muted">
              {instrument.exchange} · {instrument.sector}
            </span>
            <SimulatedBadge label="Simulated price" />
          </div>
          <p className="text-xs text-muted">
            {instrument.name} · ISIN {instrument.isin}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="text-right tabular-nums">
            <div className="text-2xl font-medium">₹{instrument.price.toFixed(2)}</div>
            <div className={`text-xs font-medium ${isUp ? 'text-pos' : 'text-neg'}`}>
              {isUp ? '+' : ''}
              {change.toFixed(2)} ({isUp ? '+' : ''}
              {changePct.toFixed(2)}%) vs prev close
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleWatchlist}
            aria-pressed={isInWatchlist}
            className={`btn-press inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
              isInWatchlist
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
                : 'border-subtle bg-[var(--bg-surface)] hover:border-[var(--accent)]'
            }`}
          >
            {isInWatchlist ? (
              <BookmarkCheck className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Bookmark className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
            )}
            {isInWatchlist ? 'In watchlist' : 'Watchlist'}
          </button>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 xl:col-span-8 space-y-5">
          {/* Plain-English Snapshot */}
          <div className="surface-card p-5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium">
                {user.experienceMode === 'BEGINNER'
                  ? `What ${instrument.symbol} does (plain-English summary)`
                  : `Instrument overview · ${instrument.symbol}`}
              </h2>
              <button
                type="button"
                onClick={handleAskBrief}
                disabled={loadingBrief}
                className="btn-press inline-flex h-8 items-center gap-1.5 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-3 text-xs font-medium hover:border-[var(--accent)]"
              >
                <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.5} aria-hidden="true" />
                {loadingBrief ? 'Analyzing...' : 'Order insights / brief'}
              </button>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              {user.experienceMode === 'BEGINNER'
                ? instrument.beginnerSummary
                : instrument.description}
            </p>
            {stockBrief && (
              <div
                aria-live="polite"
                className="rounded-lg border border-subtle bg-[var(--bg-elevated)] p-3 text-xs whitespace-pre-line leading-relaxed"
              >
                {stockBrief}
              </div>
            )}
          </div>

          {/* Interactive Chart */}
          <div className="surface-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex gap-1">
                {RANGES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={range === r}
                    onClick={() => setRange(r)}
                    className={`btn-press rounded-md px-2.5 py-1 text-xs font-medium ${
                      range === r
                        ? 'bg-[var(--accent)] text-white'
                        : 'bg-[var(--bg-elevated)] text-muted hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-pressed={chartMode === 'candlestick'}
                  onClick={() => setChartMode('candlestick')}
                  className={`btn-press inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs ${
                    chartMode === 'candlestick'
                      ? 'border-[var(--accent)] text-[var(--accent)]'
                      : 'border-subtle text-muted'
                  }`}
                >
                  <CandlestickChart className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Candles
                </button>
                <button
                  type="button"
                  aria-pressed={chartMode === 'area'}
                  onClick={() => setChartMode('area')}
                  className={`btn-press inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs ${
                    chartMode === 'area'
                      ? 'border-[var(--accent)] text-[var(--accent)]'
                      : 'border-subtle text-muted'
                  }`}
                >
                  <LineChart className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Area
                </button>
              </div>
            </div>

            <PriceChart
              candles={candles}
              symbol={instrument.symbol}
              height={320}
              mode={chartMode}
              positive={isUp}
            />
          </div>

          {/* Key Statistics & 52W Range */}
          <div className="surface-card p-5 space-y-4">
            <h2 className="text-sm font-medium">Key simulated market statistics</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
              <div className="surface-elevated p-3">
                <div className="text-muted">Open / prev close</div>
                <div className="font-medium mt-0.5">
                  ₹{instrument.open.toFixed(2)} / ₹{instrument.prevClose.toFixed(2)}
                </div>
              </div>
              <div className="surface-elevated p-3">
                <div className="text-muted">Day high / low</div>
                <div className="font-medium mt-0.5">
                  ₹{instrument.high.toFixed(2)} / ₹{instrument.low.toFixed(2)}
                </div>
              </div>
              <div className="surface-elevated p-3">
                <div className="text-muted">VWAP / volume</div>
                <div className="font-medium mt-0.5">
                  ₹{instrument.vwap.toFixed(2)} · {(instrument.volume / 1_000_000).toFixed(2)}M
                </div>
              </div>
              <div className="surface-elevated p-3">
                <div className="text-muted">P/E · market cap</div>
                <div className="font-medium mt-0.5">
                  {instrument.peRatio}x · ₹{(instrument.marketCapCr / 1000).toFixed(0)}k Cr
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-muted tabular-nums">
                <span>52W low: ₹{instrument.week52Low.toFixed(2)}</span>
                <span className="font-medium text-[var(--text-primary)]">52-week range</span>
                <span>52W high: ₹{instrument.week52High.toFixed(2)}</span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bg-elevated)] relative overflow-hidden">
                <div
                  className="absolute top-0 bottom-0 left-0 bg-[var(--accent)]/35"
                  style={{ width: `${rangePosPct}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-1.5 bg-[var(--accent)] rounded"
                  style={{ left: `calc(${rangePosPct}% - 3px)` }}
                />
              </div>
            </div>
          </div>

          {/* 5-Level Simulated Market Depth */}
          {depth && (
            <div className="surface-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-medium">Simulated market depth (top 5 levels)</h2>
                <span className="text-xs text-muted tabular-nums">
                  Bid/Ask: ₹{instrument.bid.toFixed(2)} / ₹{instrument.ask.toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs tabular-nums">
                <div>
                  <div className="grid grid-cols-3 pb-1.5 text-xs text-muted border-b border-subtle">
                    <span>Bid price</span>
                    <span className="text-right">Orders</span>
                    <span className="text-right">Qty</span>
                  </div>
                  {depth.bids.map((b, i) => (
                    <div key={i} className="grid grid-cols-3 py-1.5 border-b border-subtle/50">
                      <span className="text-pos font-medium">₹{b.price.toFixed(2)}</span>
                      <span className="text-right text-muted">{b.orders}</span>
                      <span className="text-right">{b.quantity}</span>
                    </div>
                  ))}
                  <div className="pt-1.5 flex justify-between font-medium text-pos">
                    <span>Total bids</span>
                    <span>{depth.totalBidQty.toLocaleString('en-IN')}</span>
                  </div>
                </div>
                <div>
                  <div className="grid grid-cols-3 pb-1.5 text-xs text-muted border-b border-subtle">
                    <span>Ask price</span>
                    <span className="text-right">Orders</span>
                    <span className="text-right">Qty</span>
                  </div>
                  {depth.asks.map((a, i) => (
                    <div key={i} className="grid grid-cols-3 py-1.5 border-b border-subtle/50">
                      <span className="text-neg font-medium">₹{a.price.toFixed(2)}</span>
                      <span className="text-right text-muted">{a.orders}</span>
                      <span className="text-right">{a.quantity}</span>
                    </div>
                  ))}
                  <div className="pt-1.5 flex justify-between font-medium text-neg">
                    <span>Total asks</span>
                    <span>{depth.totalAskQty.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Order Ticket Panel */}
        <div className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-16">
          <OrderTicket instrument={instrument} />
        </div>
      </div>
    </div>
  );
}
