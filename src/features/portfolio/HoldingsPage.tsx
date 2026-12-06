import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import Decimal from 'decimal.js';
import { calculateUnrealizedPnl, formatCurrency, toDecimal } from '@/domain/financialEngine';
import { useMarketSnapshot } from '@/hooks/useMarketData';
import { useTradingStore } from '@/stores/useTradingStore';
import type { Instrument } from '@/types/trading';
import { SimulatedBadge } from '@/components/common/StatusBadge';

export function HoldingsPage() {
  const { account } = useTradingStore();
  const { data: snapshot = [] } = useMarketSnapshot();

  const instrumentMap = useMemo(() => {
    const map: Record<string, Instrument> = {};
    for (const s of snapshot) map[s.symbol] = s;
    return map;
  }, [snapshot]);

  const totalCurrentVal = useMemo(() => {
    let total = new Decimal(0);
    for (const h of account.holdings) {
      const ltp = instrumentMap[h.symbol]?.price ?? Number(h.averagePrice);
      total = total.plus(toDecimal(ltp).mul(h.quantity));
    }
    return total;
  }, [account.holdings, instrumentMap]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">Long-Term Holdings</h1>
            <SimulatedBadge label="SIMULATED DELIVERY" />
          </div>
          <p className="text-xs text-muted mt-0.5">
            Shares accumulated from confirmed Delivery BUY executions.
          </p>
        </div>
        <Link
          to="/markets"
          className="rounded bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white"
        >
          Buy Shares
        </Link>
      </div>

      {account.holdings.length === 0 ? (
        <div className="surface-card p-10 text-center space-y-2">
          <p className="text-sm font-semibold">No Delivery Holdings Yet</p>
          <p className="text-xs text-muted">
            Execute a Delivery BUY order on any stock to build your simulated portfolio holdings.
          </p>
        </div>
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="nubra-table-wrap" tabIndex={0} role="region" aria-label="Holdings Table">
            <table className="nubra-table">
              <thead>
                <tr>
                  <th scope="col">Stock</th>
                  <th scope="col">Qty</th>
                  <th scope="col">Avg Cost</th>
                  <th scope="col">LTP (Sim)</th>
                  <th scope="col">Current Value</th>
                  <th scope="col">Returns</th>
                  <th scope="col">Allocation</th>
                  <th scope="col">Trade</th>
                </tr>
              </thead>
              <tbody>
                {account.holdings.map((h) => {
                  const ltp = instrumentMap[h.symbol]?.price ?? Number(h.averagePrice);
                  const currentVal = toDecimal(ltp).mul(h.quantity);
                  const investedVal = toDecimal(h.averagePrice).mul(h.quantity);
                  const pnl = calculateUnrealizedPnl(h.quantity, h.averagePrice, ltp, 'LONG');
                  const retPct = investedVal.gt(0)
                    ? toDecimal(pnl).div(investedVal).mul(100).toFixed(2)
                    : '0.00';
                  const allocPct = totalCurrentVal.gt(0)
                    ? currentVal.div(totalCurrentVal).mul(100).toFixed(1)
                    : '0.0';
                  const up = Number(pnl) >= 0;

                  return (
                    <tr key={h.id}>
                      <td>
                        <Link to={`/stocks/${h.symbol}`} className="font-semibold hover:text-blue-500">
                          {h.symbol}
                        </Link>
                        <div className="text-[11px] text-muted">{h.instrumentName}</div>
                      </td>
                      <td className="tabular-nums font-semibold">{h.quantity}</td>
                      <td className="tabular-nums">₹{h.averagePrice}</td>
                      <td className="tabular-nums">₹{ltp.toFixed(2)}</td>
                      <td className="tabular-nums font-medium">{formatCurrency(currentVal)}</td>
                      <td className={`tabular-nums font-semibold ${up ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {formatCurrency(pnl, true)} ({up ? '+' : ''}
                        {retPct}%)
                      </td>
                      <td className="tabular-nums text-xs text-muted">{allocPct}%</td>
                      <td>
                        <Link
                          to={`/stocks/${h.symbol}`}
                          className="rounded border border-subtle px-2.5 py-1 text-xs font-medium hover:border-blue-500"
                        >
                          Buy / Sell
                        </Link>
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
