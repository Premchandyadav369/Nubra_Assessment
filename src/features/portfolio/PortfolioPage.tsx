import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import Decimal from 'decimal.js';
import { computePortfolioSummary, formatCurrency, toDecimal } from '@/domain/financialEngine';
import { useMarketSnapshot } from '@/hooks/useMarketData';
import { useTradingStore } from '@/stores/useTradingStore';
import type { Instrument } from '@/types/trading';
import { SimulatedBadge } from '@/components/common/StatusBadge';

export function PortfolioPage() {
  const { account } = useTradingStore();
  const { data: snapshot = [] } = useMarketSnapshot();

  const instrumentMap = useMemo(() => {
    const map: Record<string, Instrument> = {};
    for (const s of snapshot) map[s.symbol] = s;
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

  const allocations = useMemo(() => {
    const total = toDecimal(summary.totalPortfolioValue);
    if (total.lte(0)) return [];
    const items: { label: string; value: number; pct: number; color: string }[] = [
      {
        label: 'Available Cash',
        value: Number(summary.availableFunds),
        pct: toDecimal(summary.availableFunds).div(total).mul(100).toNumber(),
        color: 'bg-blue-500',
      },
    ];
    if (Number(summary.blockedMargin) > 0) {
      items.push({
        label: 'Blocked Margin',
        value: Number(summary.blockedMargin),
        pct: toDecimal(summary.blockedMargin).div(total).mul(100).toNumber(),
        color: 'bg-amber-500',
      });
    }
    const palette = ['bg-emerald-500', 'bg-cyan-500', 'bg-sky-500', 'bg-teal-500', 'bg-indigo-500'];
    account.holdings.forEach((h, idx) => {
      const ltp = instrumentMap[h.symbol]?.price ?? Number(h.averagePrice);
      const val = new Decimal(ltp).mul(h.quantity);
      items.push({
        label: h.symbol,
        value: val.toNumber(),
        pct: val.div(total).mul(100).toNumber(),
        color: palette[idx % palette.length],
      });
    });
    return items;
  }, [summary, account.holdings, instrumentMap]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">Portfolio Overview</h1>
            <SimulatedBadge label="DERIVED FROM EXECUTIONS" />
          </div>
          <p className="text-xs text-muted mt-0.5">
            All metrics are deterministically computed from your simulated cash, open orders, positions, and holdings.
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/holdings" className="rounded border border-subtle px-3 py-1.5 text-xs font-medium">
            Holdings ({account.holdings.length})
          </Link>
          <Link to="/positions" className="rounded border border-subtle px-3 py-1.5 text-xs font-medium">
            Positions ({account.positions.length})
          </Link>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="surface-card p-4">
          <div className="text-xs text-muted">Total Portfolio Equity</div>
          <div className="mt-1 text-xl font-bold tabular-nums">
            {formatCurrency(summary.totalPortfolioValue)}
          </div>
          <div className="mt-1 text-[11px] text-muted">Opening cash: {formatCurrency(account.openingFunds)}</div>
        </div>
        <div className="surface-card p-4">
          <div className="text-xs text-muted">Free Cash / Blocked Margin</div>
          <div className="mt-1 text-xl font-bold tabular-nums">
            {formatCurrency(summary.availableFunds)}
          </div>
          <div className="mt-1 text-[11px] text-muted tabular-nums">
            Blocked in open orders/intraday: {formatCurrency(summary.blockedMargin)}
          </div>
        </div>
        <div className="surface-card p-4">
          <div className="text-xs text-muted">Unrealized P&amp;L</div>
          <div
            className={`mt-1 text-xl font-bold tabular-nums ${
              Number(summary.unrealizedPnl) >= 0 ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {formatCurrency(summary.unrealizedPnl, true)}
          </div>
          <div className="mt-1 text-[11px] text-muted">Mark-to-market vs avg cost</div>
        </div>
        <div className="surface-card p-4">
          <div className="text-xs text-muted">Realized P&amp;L</div>
          <div
            className={`mt-1 text-xl font-bold tabular-nums ${
              Number(summary.realizedPnl) >= 0 ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {formatCurrency(summary.realizedPnl, true)}
          </div>
          <div className="mt-1 text-[11px] text-muted">Locked in from closed sells</div>
        </div>
      </div>

      {/* Asset Allocation Bar */}
      <div className="surface-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Asset &amp; Cash Allocation</h2>
        <div className="h-4 w-full rounded overflow-hidden flex bg-[var(--bg-elevated)]">
          {allocations.map((a) => (
            <div
              key={a.label}
              className={a.color}
              style={{ width: `${Math.max(1, a.pct)}%` }}
              title={`${a.label}: ${a.pct.toFixed(1)}%`}
            />
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
          {allocations.map((a) => (
            <div key={a.label} className="flex items-center justify-between surface-elevated p-2.5">
              <span className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-sm ${a.color}`} aria-hidden="true" />
                <span className="font-medium">{a.label}</span>
              </span>
              <span className="text-muted">
                {a.pct.toFixed(1)}% ({formatCurrency(a.value)})
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
