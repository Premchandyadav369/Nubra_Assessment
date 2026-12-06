import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Compass,
  FlaskConical,
  TrendingUp,
} from 'lucide-react';
import { computePortfolioSummary, formatCurrency } from '@/domain/financialEngine';
import { useHistoricalPrices, useMarketSnapshot } from '@/hooks/useMarketData';
import { useTradingStore } from '@/stores/useTradingStore';
import type { Instrument } from '@/types/trading';
import { PriceChart } from '@/components/common/PriceChart';
import { OrderStatusBadge, SideBadge, SimulatedBadge } from '@/components/common/StatusBadge';

export function DashboardPage() {
  const { user, account, recordAnalyticsEvent, toggleGuidanceStep } = useTradingStore();
  const { data: snapshot = [], isLoading } = useMarketSnapshot();
  const { data: niftyHistory = [] } = useHistoricalPrices('NIFTY 50', '1M');

  useEffect(() => {
    recordAnalyticsEvent('DASHBOARD_VISIT');
    toggleGuidanceStep('explore_dashboard', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const instrumentMap = useMemo(() => {
    const map: Record<string, Instrument> = {};
    for (const inst of snapshot) map[inst.symbol] = inst;
    return map;
  }, [snapshot]);

  const summary = useMemo(
    () =>
      computePortfolioSummary(
        account.availableFunds,
        account.blockedMargin,
        account.realizedPnl,
        account.holdings,
        account.positions,
        instrumentMap,
      ),
    [account, instrumentMap],
  );

  const indices = useMemo(() => snapshot.filter((i) => i.isIndex), [snapshot]);
  const equities = useMemo(() => snapshot.filter((i) => !i.isIndex), [snapshot]);

  const sortedByChange = useMemo(
    () =>
      [...equities].sort(
        (a, b) => (b.price - b.prevClose) / b.prevClose - (a.price - a.prevClose) / a.prevClose,
      ),
    [equities],
  );

  const topGainers = sortedByChange.slice(0, 4);
  const topLosers = [...sortedByChange].reverse().slice(0, 4);
  const mostActive = useMemo(
    () => [...equities].sort((a, b) => b.volume - a.volume).slice(0, 4),
    [equities],
  );

  const defaultWatchlist = account.watchlists[0];
  const watchlistStocks = (defaultWatchlist?.symbols ?? [])
    .map((s) => instrumentMap[s])
    .filter(Boolean);

  const recentOrders = account.orders.slice(0, 5);
  const recentExecutions = account.orders
    .flatMap((o) =>
      o.executions.map((ex) => ({
        ...ex,
        symbol: o.symbol,
        side: o.side,
      })),
    )
    .slice(0, 5);

  const pnlPositive = Number(summary.todaysPnl) >= 0;
  const totalUnrealizedPositive = Number(summary.unrealizedPnl) >= 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-medium tracking-tight">Trading dashboard</h1>
            <SimulatedBadge label="Simulated portfolio" />
          </div>
          <p className="text-xs text-muted mt-1">
            {user.experienceMode === 'BEGINNER'
              ? 'Simulated cash, holdings, market movers, and recent orders'
              : 'Simulated equity desk · Decimal-authoritative portfolio state'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/stocks/RELIANCE"
            className="btn-press inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-xs font-medium text-white hover:opacity-90"
          >
            <TrendingUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            Trade RELIANCE
          </Link>
          <Link
            to="/demo"
            className="btn-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-subtle bg-[var(--bg-surface)] px-3.5 text-xs font-medium hover:border-[var(--accent)]"
          >
            <FlaskConical className="h-3.5 w-3.5 text-amber-500" strokeWidth={1.5} aria-hidden="true" />
            Demo scenarios
          </Link>
        </div>
      </div>

      {/* Portfolio KPI Row */}
      <section aria-label="Portfolio metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <div className="surface-card p-5">
          <div className="text-xs text-muted">Total portfolio value</div>
          <div className="mt-1.5 text-xl font-medium tabular-nums">
            {formatCurrency(summary.totalPortfolioValue)}
          </div>
          <div className="mt-1 text-xs text-muted">Cash + holdings + margin</div>
        </div>
        <div className="surface-card p-5">
          <div className="text-xs text-muted">Available funds</div>
          <div className="mt-1.5 text-xl font-medium tabular-nums">
            {formatCurrency(summary.availableFunds)}
          </div>
          <div className="mt-1 text-xs text-muted tabular-nums">
            Blocked: {formatCurrency(summary.blockedMargin)}
          </div>
        </div>
        <div className="surface-card p-5">
          <div className="text-xs text-muted">Invested value</div>
          <div className="mt-1.5 text-xl font-medium tabular-nums">
            {formatCurrency(summary.investedValue)}
          </div>
          <div className="mt-1 text-xs text-muted tabular-nums">
            Current: {formatCurrency(summary.currentHoldingsValue)}
          </div>
        </div>
        <div className="surface-card p-5">
          <div className="text-xs text-muted">Today’s P&amp;L (sim)</div>
          <div
            className={`mt-1.5 text-xl font-medium tabular-nums ${
              pnlPositive ? 'text-pos' : 'text-neg'
            }`}
          >
            {formatCurrency(summary.todaysPnl, true)}
          </div>
          <div className="mt-1 text-xs text-muted">Realized + mark-to-market</div>
        </div>
        <div className="surface-card p-5">
          <div className="text-xs text-muted">Overall P&amp;L</div>
          <div
            className={`mt-1.5 text-xl font-medium tabular-nums ${
              totalUnrealizedPositive ? 'text-pos' : 'text-neg'
            }`}
          >
            {formatCurrency(
              Number(summary.unrealizedPnl) + Number(summary.realizedPnl),
              true,
            )}
          </div>
          <div className="mt-1 text-xs text-muted tabular-nums">
            Return: {summary.overallReturnPct}% vs cost
          </div>
        </div>
      </section>

      {/* Market Indices + Benchmark Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="surface-card p-5 xl:col-span-2 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-medium">Market movement (NIFTY 50 · Simulated 1M)</h2>
              <p className="text-xs text-muted mt-0.5">Deterministic benchmark trend</p>
            </div>
            <Link to="/markets" className="text-xs text-[var(--accent)] hover:underline flex items-center gap-1">
              Explore all stocks <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {indices.map((idx) => {
              const chg = idx.price - idx.prevClose;
              const pct = (chg / idx.prevClose) * 100;
              const up = chg >= 0;
              return (
                <div key={idx.id} className="surface-elevated p-3 text-xs">
                  <div className="font-medium truncate">{idx.symbol}</div>
                  <div className="mt-1 font-medium text-sm tabular-nums">
                    {idx.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                  <div className={`text-xs tabular-nums ${up ? 'text-pos' : 'text-neg'}`}>
                    {up ? '+' : ''}
                    {chg.toFixed(2)} ({up ? '+' : ''}
                    {pct.toFixed(2)}%)
                  </div>
                </div>
              );
            })}
          </div>
          <PriceChart candles={niftyHistory} symbol="NIFTY 50" height={240} mode="area" positive />
        </div>

        {/* Watchlist + Quick Insights */}
        <div className="space-y-4">
          <div className="surface-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium">
                Watchlist: {defaultWatchlist?.name ?? 'Default'}
              </h2>
              <Link to="/watchlists" className="text-xs text-[var(--accent)] hover:underline">
                Manage
              </Link>
            </div>
            {isLoading ? (
              <div className="text-xs text-muted py-4">Loading simulated prices...</div>
            ) : watchlistStocks.length === 0 ? (
              <div className="text-xs text-muted py-4">
                Your watchlist is empty. <Link to="/markets" className="text-[var(--accent)] underline">Add stocks</Link>.
              </div>
            ) : (
              <ul className="divide-y divide-[var(--border-subtle)] text-xs">
                {watchlistStocks.map((st) => {
                  const pct = ((st.price - st.prevClose) / st.prevClose) * 100;
                  const up = pct >= 0;
                  return (
                    <li key={st.symbol} className="py-2.5 flex items-center justify-between gap-2">
                      <Link
                        to={`/stocks/${st.symbol}`}
                        className="font-medium hover:text-[var(--accent)]"
                      >
                        {st.symbol}
                        <span className="block text-xs font-normal text-muted truncate max-w-[150px]">
                          {st.name}
                        </span>
                      </Link>
                      <div className="text-right tabular-nums">
                        <div className="font-medium">₹{st.price.toFixed(2)}</div>
                        <div className={up ? 'text-pos' : 'text-neg'}>
                          {up ? '+' : ''}
                          {pct.toFixed(2)}%
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="surface-card p-5 space-y-2 text-xs">
            <div className="flex items-center gap-2 font-medium">
              <BookOpen className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} aria-hidden="true" />
              Market insight ({user.experienceMode === 'BEGINNER' ? 'Beginner' : 'Pro'})
            </div>
            <p className="text-muted leading-relaxed">
              {user.experienceMode === 'BEGINNER'
                ? 'IT and Telecom stocks lead today’s simulated session while Auto and PSU Banks consolidate. Open any stock to read its summary and inspect upfront charges.'
                : 'NIFTY IT (+1.42%) leads breadth; TATAMOTORS (-2.17%) lags. Delivery orders incur ₹0 simulated brokerage; Intraday carries 20% margin.'}
            </p>
            <Link
              to="/intelligence"
              className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline pt-1"
            >
              Open Ask Nubra <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>

      {/* Top Gainers / Losers / Most Active */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { title: 'Top gainers (sim)', list: topGainers, icon: ArrowUpRight, color: 'text-pos' },
          { title: 'Top losers (sim)', list: topLosers, icon: ArrowDownRight, color: 'text-neg' },
          { title: 'Most active volume', list: mostActive, icon: Compass, color: 'text-[var(--accent)]' },
        ].map((section) => {
          const Icon = section.icon;
          return (
            <div key={section.title} className="surface-card p-5 space-y-3">
              <h2 className="text-sm font-medium flex items-center gap-2">
                <Icon className={`h-4 w-4 ${section.color}`} strokeWidth={1.5} aria-hidden="true" />
                {section.title}
              </h2>
              <ul className="divide-y divide-[var(--border-subtle)] text-xs">
                {section.list.map((st) => {
                  const pct = ((st.price - st.prevClose) / st.prevClose) * 100;
                  const up = pct >= 0;
                  return (
                    <li key={st.symbol} className="py-2.5 flex items-center justify-between gap-2">
                      <Link to={`/stocks/${st.symbol}`} className="hover:text-[var(--accent)]">
                        <span className="font-medium">{st.symbol}</span>
                        <span className="block text-xs text-muted">{st.sector}</span>
                      </Link>
                      <div className="text-right tabular-nums">
                        <div className="font-medium">₹{st.price.toFixed(2)}</div>
                        <div className={up ? 'text-pos' : 'text-neg'}>
                          {up ? '+' : ''}
                          {pct.toFixed(2)}%
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      {/* Recent Orders & Executions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="surface-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">Recent orders</h2>
            <Link to="/orders" className="text-xs text-[var(--accent)] hover:underline">
              View all ({account.orders.length})
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <div className="surface-elevated p-4 text-xs text-muted">
              No simulated orders placed yet. Open{' '}
              <Link to="/stocks/RELIANCE" className="text-[var(--accent)] underline">
                RELIANCE
              </Link>{' '}
              or{' '}
              <Link to="/stocks/ETERNAL" className="text-[var(--accent)] underline">
                ETERNAL
              </Link>{' '}
              to place your first order.
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] text-xs">
              {recentOrders.map((o) => (
                <li key={o.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <SideBadge side={o.side} />
                    <div>
                      <Link to={`/stocks/${o.symbol}`} className="font-medium hover:underline">
                        {o.symbol}
                      </Link>
                      <span className="block text-xs text-muted tabular-nums">
                        {o.filledQuantity}/{o.quantity} shares · {o.product}
                      </span>
                    </div>
                  </div>
                  <OrderStatusBadge status={o.status} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="surface-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">Recent executions &amp; holdings</h2>
            <Link to="/portfolio" className="text-xs text-[var(--accent)] hover:underline">
              Full portfolio
            </Link>
          </div>
          {recentExecutions.length === 0 ? (
            <div className="surface-elevated p-4 text-xs text-muted space-y-1">
              <div>No trade executions recorded in this session yet.</div>
              {account.holdings.length > 0 && (
                <div>
                  Starter holding:{' '}
                  <strong className="font-medium text-[var(--text-primary)]">
                    {account.holdings[0].quantity} {account.holdings[0].symbol}
                  </strong>{' '}
                  @ ₹{account.holdings[0].averagePrice}
                </div>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-subtle)] text-xs">
              {recentExecutions.map((ex) => (
                <li key={ex.id} className="py-2.5 flex items-center justify-between gap-2 tabular-nums">
                  <div className="flex items-center gap-2">
                    <SideBadge side={ex.side} />
                    <span className="font-medium">{ex.symbol}</span>
                    <span className="text-muted">× {ex.quantity}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-medium">₹{ex.price}</div>
                    <div className="text-xs text-muted">
                      Charges: ₹{ex.charges.totalCharges}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
