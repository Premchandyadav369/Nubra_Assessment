import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, Play, Search, XCircle } from 'lucide-react';
import { formatCurrency } from '@/domain/financialEngine';
import { isCancellableOrder } from '@/domain/orderStateMachine';
import { useMarketSnapshot } from '@/hooks/useMarketData';
import { nubraIntelligence } from '@/services/intelligenceService';
import { useTradingStore } from '@/stores/useTradingStore';
import type { Instrument, OrderRecord, OrderStatus } from '@/types/trading';
import {
  OrderStatusBadge,
  ProductBadge,
  SideBadge,
  SimulatedBadge,
} from '@/components/common/StatusBadge';

const STATUS_FILTERS: { id: 'ALL' | OrderStatus; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'OPEN', label: 'Open' },
  { id: 'PARTIALLY_FILLED', label: 'Partial' },
  { id: 'EXECUTED', label: 'Executed' },
  { id: 'REJECTED', label: 'Rejected' },
  { id: 'CANCELLED', label: 'Cancelled' },
];

export function OrdersPage() {
  const {
    user,
    account,
    cancelOrder,
    fillRemainingOrder,
    recordAnalyticsEvent,
  } = useTradingStore();
  const { data: snapshot = [] } = useMarketSnapshot();

  const [filter, setFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [query, setQuery] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(account.orders[0]?.id ?? '');
  const [explanation, setExplanation] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const searchId = useId();
  const captionId = useId();

  const instrumentMap = useMemo(() => {
    const m: Record<string, Instrument> = {};
    for (const s of snapshot) m[s.symbol] = s;
    return m;
  }, [snapshot]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return account.orders.filter((o) => {
      if (filter !== 'ALL' && o.status !== filter) return false;
      if (!q) return true;
      return (
        o.symbol.toLowerCase().includes(q) ||
        o.id.toLowerCase().includes(q) ||
        o.status.toLowerCase().includes(q)
      );
    });
  }, [account.orders, filter, query]);

  const selectedOrder: OrderRecord | undefined =
    account.orders.find((o) => o.id === selectedOrderId) ?? filtered[0];

  const handleCancel = (orderId: string) => {
    const res = cancelOrder(orderId);
    if (res.cancelled) {
      setActionBanner(`Order ${orderId} cancelled and unused margin released.`);
    } else if (res.error) {
      setActionBanner(res.error);
    }
  };

  const handleCompleteFill = (order: OrderRecord) => {
    const inst = instrumentMap[order.symbol];
    if (!inst) return;
    fillRemainingOrder(order.id, inst);
    setActionBanner(`Completed remaining ${order.remainingQuantity} shares of ${order.symbol}.`);
  };

  const handleExplain = async (order: OrderRecord) => {
    recordAnalyticsEvent('INTELLIGENCE_USED', order.symbol, order.id);
    const res = await nubraIntelligence.ask({
      intent: 'EXPLAIN_ORDER',
      query: `Explain order ${order.id}`,
      mode: user.experienceMode,
      context: { order, instrument: instrumentMap[order.symbol] },
    });
    setExplanation(res.answer);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-medium tracking-tight">Order management</h1>
            <SimulatedBadge label="Deterministic lifecycle" />
          </div>
          <p className="text-xs text-muted mt-1">
            Inspect open, partially filled, executed, rejected, and cancelled orders with full event timelines
          </p>
        </div>
        <Link
          to="/stocks/RELIANCE"
          className="btn-press rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white hover:opacity-90"
        >
          New simulated order
        </Link>
      </div>

      {actionBanner && (
        <div
          role="status"
          className="rounded-lg border border-subtle bg-[var(--bg-elevated)] px-4 py-2.5 text-xs flex items-center justify-between"
        >
          <span>{actionBanner}</span>
          <button type="button" onClick={() => setActionBanner(null)} className="underline text-muted">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="surface-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 text-xs">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`btn-press rounded-lg border h-8 px-3 font-medium ${
                filter === f.id
                  ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  : 'border-subtle text-muted hover:text-[var(--text-primary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <search className="relative min-w-[220px]">
          <label htmlFor={searchId} className="visually-hidden">
            Search orders
          </label>
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            id={searchId}
            name="orderSearch"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter orders"
            className="w-full h-8 rounded-lg border border-subtle bg-[var(--bg-elevated)] pl-8 pr-3 text-xs"
          />
        </search>
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card p-10 text-center space-y-3">
          <p className="text-sm font-medium">No matching orders found</p>
          <p className="text-xs text-muted">
            Place a simulated BUY or SELL order from any stock page to inspect its lifecycle here.
          </p>
          <Link
            to="/stocks/RELIANCE"
            className="inline-block rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white"
          >
            Open RELIANCE order ticket
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Orders Table */}
          <div className="xl:col-span-7 surface-card overflow-hidden">
            <div className="nubra-table-wrap" tabIndex={0} role="region" aria-labelledby={captionId}>
              <table className="nubra-table">
                <caption id={captionId} className="sr-only">
                  Simulated orders list
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Instrument</th>
                    <th scope="col">Side / type</th>
                    <th scope="col">Filled</th>
                    <th scope="col">Price</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((o) => {
                    const isSelected = selectedOrder?.id === o.id;
                    return (
                      <tr
                        key={o.id}
                        className={isSelected ? 'bg-[var(--bg-elevated)]/80' : ''}
                      >
                        <th scope="row" className="text-left font-normal">
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => {
                              setSelectedOrderId(o.id);
                              setExplanation(null);
                            }}
                            className="text-left rounded px-1 -mx-1 py-0.5 hover:text-[var(--accent)]"
                          >
                            <span className="font-medium block text-[var(--text-primary)]">{o.symbol}</span>
                            <span className="text-[11px] font-mono text-muted">{o.id}</span>
                          </button>
                        </th>
                        <td>
                          <div className="flex items-center gap-1.5">
                            <SideBadge side={o.side} />
                            <ProductBadge product={o.product} />
                          </div>
                          <div className="text-[11px] text-muted mt-0.5">{o.orderType}</div>
                        </td>
                        <td className="tabular-nums text-xs">
                          {o.filledQuantity} / {o.quantity}
                        </td>
                        <td className="tabular-nums text-xs">
                          {o.averagePrice
                            ? `₹${o.averagePrice}`
                            : o.limitPrice
                              ? `Lim ₹${o.limitPrice}`
                              : 'MKT'}
                        </td>
                        <td>
                          <OrderStatusBadge status={o.status} />
                        </td>
                        <td>
                          <div className="flex items-center gap-1.5">
                            {isCancellableOrder(o.status) && (
                              <button
                                type="button"
                                onClick={() => handleCancel(o.id)}
                                className="btn-press inline-flex items-center gap-1 rounded-md border border-[var(--neg)]/40 px-2.5 py-1 text-xs text-neg hover:bg-rose-500/10"
                              >
                                <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                Cancel
                              </button>
                            )}
                            {(o.status === 'OPEN' || o.status === 'PARTIALLY_FILLED') && (
                              <button
                                type="button"
                                onClick={() => handleCompleteFill(o)}
                                className="btn-press inline-flex items-center gap-1 rounded-md border border-[var(--pos)]/40 px-2.5 py-1 text-xs text-pos hover:bg-emerald-500/10"
                              >
                                <Play className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                Fill
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Order Detail Inspector */}
          {selectedOrder && (
            <div className="xl:col-span-5 surface-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-subtle pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-medium">{selectedOrder.symbol}</h2>
                    <OrderStatusBadge status={selectedOrder.status} />
                  </div>
                  <p className="text-xs font-mono text-muted mt-0.5">{selectedOrder.id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleExplain(selectedOrder)}
                  className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium hover:border-[var(--accent)]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.5} aria-hidden="true" />
                  Explain my order
                </button>
              </div>

              {explanation && (
                <div
                  aria-live="polite"
                  className="rounded-lg border border-subtle bg-[var(--bg-elevated)] p-3 text-xs whitespace-pre-line leading-relaxed"
                >
                  {explanation}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                <div className="surface-elevated p-2.5">
                  <div className="text-muted">Side &amp; product</div>
                  <div className="font-medium mt-0.5">
                    {selectedOrder.side} · {selectedOrder.product}
                  </div>
                </div>
                <div className="surface-elevated p-2.5">
                  <div className="text-muted">Order type</div>
                  <div className="font-medium mt-0.5">{selectedOrder.orderType}</div>
                </div>
                <div className="surface-elevated p-2.5">
                  <div className="text-muted">Filled / total qty</div>
                  <div className="font-medium mt-0.5">
                    {selectedOrder.filledQuantity} / {selectedOrder.quantity} (Rem:{' '}
                    {selectedOrder.remainingQuantity})
                  </div>
                </div>
                <div className="surface-elevated p-2.5">
                  <div className="text-muted">Avg fill price</div>
                  <div className="font-medium mt-0.5">
                    {selectedOrder.averagePrice ? `₹${selectedOrder.averagePrice}` : '—'}
                  </div>
                </div>
                <div className="surface-elevated p-2.5">
                  <div className="text-muted">Est. charges</div>
                  <div className="font-medium mt-0.5">
                    {formatCurrency(selectedOrder.estimatedCharges.totalCharges)}
                  </div>
                </div>
                <div className="surface-elevated p-2.5">
                  <div className="text-muted">Actual sim charges</div>
                  <div className="font-medium mt-0.5">
                    {selectedOrder.actualCharges
                      ? formatCurrency(selectedOrder.actualCharges.totalCharges)
                      : '₹0.00'}
                  </div>
                </div>
              </div>

              {selectedOrder.rejectionReason && (
                <div className="rounded-lg border border-[var(--neg)]/40 bg-rose-500/10 p-3 text-xs space-y-1.5">
                  <div className="font-medium text-neg">
                    Rejection reason ({selectedOrder.rejectionCode ?? 'REJECTED'})
                  </div>
                  <p>{selectedOrder.rejectionReason}</p>
                  {selectedOrder.recoveryGuidance && (
                    <p className="text-amber-500">Recovery: {selectedOrder.recoveryGuidance}</p>
                  )}
                  <Link
                    to={`/stocks/${selectedOrder.symbol}`}
                    onClick={() =>
                      recordAnalyticsEvent('ORDER_RECOVERED', selectedOrder.symbol, selectedOrder.id)
                    }
                    className="inline-block rounded-md border border-amber-500/40 bg-amber-500/15 px-3 py-1 font-medium text-amber-400 hover:bg-amber-500/25"
                  >
                    Recover &amp; retry order →
                  </Link>
                </div>
              )}

              {/* Event Timeline */}
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-muted">
                  Order lifecycle event timeline
                </h3>
                <ol className="space-y-2 border-l border-subtle ml-2 pl-4 text-xs">
                  {selectedOrder.events.map((ev) => (
                    <li key={ev.id} className="relative">
                      <CheckCircle2
                        className="absolute -left-[22px] top-0.5 h-3.5 w-3.5 text-[var(--accent)] bg-[var(--bg-surface)]"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">
                          {ev.fromStatus ? `${ev.fromStatus} → ` : ''}
                          {ev.toStatus}
                        </span>
                        <span className="text-[11px] font-mono text-muted tabular-nums">
                          {new Date(ev.timestamp).toLocaleTimeString()}
                        </span>
                      </div>
                      <p className="text-xs text-muted">{ev.reason}</p>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Execution Fills */}
              {selectedOrder.executions.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-medium text-muted">
                    Simulated executions
                  </h3>
                  <ul className="space-y-1.5 text-xs tabular-nums">
                    {selectedOrder.executions.map((ex) => (
                      <li
                        key={ex.id}
                        className="surface-elevated p-2.5 flex items-center justify-between"
                      >
                        <span>
                          {ex.quantity} shares @ ₹{ex.price}
                        </span>
                        <span className="text-muted">
                          Charges: ₹{ex.charges.totalCharges}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
