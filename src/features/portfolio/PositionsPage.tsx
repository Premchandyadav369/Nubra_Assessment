import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { calculateUnrealizedPnl, formatCurrency } from '@/domain/financialEngine';
import { useMarketSnapshot } from '@/hooks/useMarketData';
import { useTradingStore } from '@/stores/useTradingStore';
import type { Instrument, PositionRecord } from '@/types/trading';
import { SimulatedBadge } from '@/components/common/StatusBadge';

export function PositionsPage() {
  const { account, submitOrder } = useTradingStore();
  const { data: snapshot = [] } = useMarketSnapshot();
  const [banner, setBanner] = useState<string | null>(null);

  const instrumentMap = useMemo(() => {
    const map: Record<string, Instrument> = {};
    for (const s of snapshot) map[s.symbol] = s;
    return map;
  }, [snapshot]);

  const handleSquareOff = (pos: PositionRecord) => {
    const inst = instrumentMap[pos.symbol];
    if (!inst) return;
    const outcome = submitOrder(
      {
        symbol: pos.symbol,
        side: pos.side === 'LONG' ? 'SELL' : 'BUY',
        product: pos.product,
        orderType: 'MARKET',
        quantity: pos.quantity,
        idempotencyKey: crypto.randomUUID(),
      },
      inst,
    );
    setBanner(
      outcome.accepted
        ? `Square-off order submitted for ${pos.quantity} ${pos.symbol} (${outcome.order.status}).`
        : outcome.order.rejectionReason ?? 'Square-off blocked.',
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">Intraday Positions</h1>
            <SimulatedBadge label="SIMULATED MTM" />
          </div>
          <p className="text-xs text-muted mt-0.5">
            Open same-day positions created from executed Intraday orders.
          </p>
        </div>
        <Link
          to="/markets"
          className="rounded bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white"
        >
          Discover Stocks
        </Link>
      </div>

      {banner && (
        <div className="rounded border border-blue-500/40 bg-blue-500/10 px-3 py-2 text-xs text-blue-300">
          {banner}
        </div>
      )}

      {account.positions.length === 0 ? (
        <div className="surface-card p-10 text-center space-y-2">
          <p className="text-sm font-semibold">No Open Intraday Positions</p>
          <p className="text-xs text-muted">
            Place an Intraday BUY or SELL order on any stock to monitor real-time simulated P&amp;L here.
          </p>
        </div>
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="nubra-table-wrap" tabIndex={0} role="region" aria-label="Positions Table">
            <table className="nubra-table">
              <thead>
                <tr>
                  <th scope="col">Symbol</th>
                  <th scope="col">Side / Product</th>
                  <th scope="col">Qty</th>
                  <th scope="col">Avg Price</th>
                  <th scope="col">LTP (Sim)</th>
                  <th scope="col">Unrealized P&amp;L</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {account.positions.map((p) => {
                  const inst = instrumentMap[p.symbol];
                  const ltp = inst?.price ?? Number(p.averagePrice);
                  const pnl = calculateUnrealizedPnl(p.quantity, p.averagePrice, ltp, p.side);
                  const up = Number(pnl) >= 0;
                  return (
                    <tr key={p.id}>
                      <td>
                        <Link to={`/stocks/${p.symbol}`} className="font-semibold hover:text-blue-500">
                          {p.symbol}
                        </Link>
                        <div className="text-[11px] text-muted">{p.instrumentName}</div>
                      </td>
                      <td className="text-xs">
                        <span className={p.side === 'LONG' ? 'text-emerald-500 font-semibold' : 'text-rose-500 font-semibold'}>
                          {p.side}
                        </span>{' '}
                        · {p.product}
                      </td>
                      <td className="tabular-nums font-medium">{p.quantity}</td>
                      <td className="tabular-nums">₹{p.averagePrice}</td>
                      <td className="tabular-nums">₹{ltp.toFixed(2)}</td>
                      <td className={`tabular-nums font-semibold ${up ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {formatCurrency(pnl, true)}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleSquareOff(p)}
                          className="rounded border border-rose-500/40 px-2.5 py-1 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
                        >
                          Square Off
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
