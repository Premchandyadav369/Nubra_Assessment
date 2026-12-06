import { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Info,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { calculateChargesAndMargin, formatCurrency } from '@/domain/financialEngine';
import { getEffectiveOrderPrice, validateOrder } from '@/domain/orderValidator';
import { nubraIntelligence } from '@/services/intelligenceService';
import { useTradingStore } from '@/stores/useTradingStore';
import type {
  Instrument,
  OrderRecord,
  OrderSide,
  OrderType,
  ProductType,
} from '@/types/trading';
import { ModalDialog } from '@/components/common/ModalDialog';
import { OrderStatusBadge, SimulatedBadge } from '@/components/common/StatusBadge';

interface OrderTicketProps {
  instrument: Instrument;
  initialSide?: OrderSide;
}

const PRODUCT_DESCRIPTIONS: Record<ProductType, { beginner: string; pro: string }> = {
  DELIVERY: {
    beginner: 'Pay 100% upfront and keep shares in your holdings long-term',
    pro: 'CNC / 100% margin · settles to holdings',
  },
  INTRADAY: {
    beginner: 'Same-day trade using 20% margin (higher risk, must exit today)',
    pro: 'MIS / 20% margin (5x illustrative) · same-day square-off',
  },
};

const ORDER_TYPE_HINTS: Record<OrderType, { beginner: string; pro: string }> = {
  MARKET: {
    beginner: 'Fills immediately at the best available simulated price',
    pro: 'Immediate fill at LTP / best bid-ask',
  },
  LIMIT: {
    beginner: 'Set your exact max buy price or min sell price; waits until matched',
    pro: 'Price-capped resting order in book',
  },
  SL_LIMIT: {
    beginner: 'Triggers at your trigger price, then fills only up to your limit price',
    pro: 'Stop-Loss Limit: triggers @ trigger, fills @ limit',
  },
  SL_MARKET: {
    beginner: 'Triggers at your trigger price and fills immediately at market',
    pro: 'Stop-Loss Market: triggers @ trigger, fills @ MKT',
  },
};

export function OrderTicket({ instrument, initialSide = 'BUY' }: OrderTicketProps) {
  const {
    user,
    account,
    tariff,
    marketStatus,
    submitOrder,
    setDemoScenario,
    recordAnalyticsEvent,
    toggleGuidanceStep,
  } = useTradingStore();

  const isBeginner = user.experienceMode === 'BEGINNER';

  const [side, setSide] = useState<OrderSide>(initialSide);
  const [product, setProduct] = useState<ProductType>('DELIVERY');
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [quantityStr, setQuantityStr] = useState<string>('5');
  const [limitPrice, setLimitPrice] = useState<string>(instrument.price.toFixed(2));
  const [triggerPrice, setTriggerPrice] = useState<string>(
    (instrument.price * 0.98).toFixed(2),
  );
  const [showChargeDetails, setShowChargeDetails] = useState<boolean>(isBeginner);
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => crypto.randomUUID());
  const [lastSubmittedOrder, setLastSubmittedOrder] = useState<OrderRecord | null>(null);
  const [intelligenceNote, setIntelligenceNote] = useState<string | null>(null);
  const [loadingInsight, setLoadingInsight] = useState<boolean>(false);
  const [openedAt] = useState<number>(() => Date.now());

  const qtyId = useId();
  const limitId = useId();
  const triggerId = useId();
  const ticketTitleId = useId();

  useEffect(() => {
    setLimitPrice(instrument.price.toFixed(2));
    setTriggerPrice((instrument.price * (side === 'BUY' ? 1.01 : 0.98)).toFixed(2));
    setLastSubmittedOrder(null);
    setIntelligenceNote(null);
    recordAnalyticsEvent('ORDER_TICKET_OPENED', instrument.symbol);
    toggleGuidanceStep('open_ticket', true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [instrument.symbol]);

  const quantity = useMemo(() => {
    const n = Number(quantityStr);
    return Number.isFinite(n) ? Math.floor(n) : 0;
  }, [quantityStr]);

  const orderInput = useMemo(
    () => ({
      symbol: instrument.symbol,
      side,
      product,
      orderType,
      quantity,
      limitPrice: orderType === 'LIMIT' || orderType === 'SL_LIMIT' ? limitPrice : undefined,
      triggerPrice: orderType === 'SL_LIMIT' || orderType === 'SL_MARKET' ? triggerPrice : undefined,
      idempotencyKey,
    }),
    [instrument.symbol, side, product, orderType, quantity, limitPrice, triggerPrice, idempotencyKey],
  );

  const existingKeys = useMemo(
    () => new Set(account.orders.map((o) => o.idempotencyKey)),
    [account.orders],
  );

  const validation = useMemo(
    () =>
      validateOrder(orderInput, {
        instrument,
        marketStatus,
        availableFunds: account.availableFunds,
        holdings: account.holdings,
        openOrders: account.orders,
        existingIdempotencyKeys: existingKeys,
        scenario: account.demoScenario,
        tariff,
      }),
    [
      orderInput,
      instrument,
      marketStatus,
      account.availableFunds,
      account.holdings,
      account.orders,
      existingKeys,
      account.demoScenario,
      tariff,
    ],
  );

  const chargeBreakdown = useMemo(() => {
    if (!Number.isInteger(quantity) || quantity <= 0) return null;
    const effective = getEffectiveOrderPrice(orderInput, instrument);
    if (Number(effective) <= 0) return null;
    try {
      return calculateChargesAndMargin({
        side,
        product,
        quantity,
        executionPrice: effective,
        tariff,
      });
    } catch {
      return null;
    }
  }, [quantity, orderInput, instrument, side, product, tariff]);

  const heldQty = account.holdings.find((h) => h.symbol === instrument.symbol)?.quantity ?? 0;

  const handleOpenPreview = (e: React.FormEvent) => {
    e.preventDefault();
    setIntelligenceNote(null);
    if (!validation.valid) {
      recordAnalyticsEvent('VALIDATION_FAILED', instrument.symbol, undefined, undefined, {
        code: validation.issues[0]?.code ?? 'INVALID',
      });
      return;
    }
    recordAnalyticsEvent('ORDER_VALIDATION_COMPLETED', instrument.symbol);
    recordAnalyticsEvent('ORDER_PREVIEW_VIEWED', instrument.symbol);
    toggleGuidanceStep('preview_order', true);
    setPreviewOpen(true);
  };

  const handleConfirmSubmit = () => {
    const durationMs = Date.now() - openedAt;
    const outcome = submitOrder(orderInput, instrument);
    setPreviewOpen(false);
    setLastSubmittedOrder(outcome.order);
    setIdempotencyKey(crypto.randomUUID());
    recordAnalyticsEvent('PRECISION_GUARD_PASS', instrument.symbol, outcome.order.id, durationMs);
    toggleGuidanceStep('submit_order', true);
  };

  const askInlineInsight = async (
    intent: 'EXPLAIN_CHARGES' | 'EXPLAIN_MARGIN' | 'EXPLAIN_ORDER',
    orderOverride?: OrderRecord,
  ) => {
    setLoadingInsight(true);
    recordAnalyticsEvent('INTELLIGENCE_USED', instrument.symbol, orderOverride?.id);
    const res = await nubraIntelligence.ask({
      intent,
      query: intent,
      mode: user.experienceMode,
      context: {
        instrument,
        order: orderOverride,
        charges: chargeBreakdown ?? undefined,
        availableFunds: account.availableFunds,
        product,
        orderType,
        side,
        quantity,
      },
    });
    if (res.source === 'deterministic') {
      recordAnalyticsEvent('INTELLIGENCE_FALLBACK', instrument.symbol);
    }
    setIntelligenceNote(res.answer);
    setLoadingInsight(false);
  };

  const applyQuickFix = (code: string) => {
    if (code === 'INSUFFICIENT_FUNDS') {
      if (account.demoScenario === 'INSUFFICIENT_FUNDS') {
        setDemoScenario('NORMAL');
        return;
      }
      if (product === 'DELIVERY') {
        setProduct('INTRADAY');
      } else {
        setQuantityStr('1');
      }
    } else if (code === 'MARKET_CLOSED') {
      if (account.demoScenario === 'MARKET_CLOSED') {
        setDemoScenario('NORMAL');
      } else {
        setOrderType('LIMIT');
      }
    } else if (code === 'INSUFFICIENT_HOLDINGS') {
      if (heldQty > 0) {
        setQuantityStr(String(heldQty));
      } else {
        setProduct('INTRADAY');
      }
    } else if (code === 'OUTSIDE_CIRCUIT_BAND' || code === 'INVALID_LIMIT_PRICE') {
      setLimitPrice(instrument.price.toFixed(2));
    }
  };

  return (
    <section
      aria-labelledby={ticketTitleId}
      className="surface-card flex flex-col gap-4 p-5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 id={ticketTitleId} className="text-base font-medium">
              Order ticket
            </h2>
            <SimulatedBadge label="Simulated" />
          </div>
          <p className="text-xs text-muted mt-1">
            {instrument.symbol} · LTP{' '}
            <span className="tabular-nums font-medium text-[var(--text-primary)]">
              ₹{instrument.price.toFixed(2)}
            </span>
          </p>
        </div>
        <span className="text-xs text-muted tabular-nums">
          Cash{' '}
          <strong className="font-medium text-[var(--text-primary)]">
            {formatCurrency(account.availableFunds)}
          </strong>
        </span>
      </div>

      {/* BUY / SELL Side Selector */}
      <div
        role="group"
        aria-label="Order side"
        className="grid grid-cols-2 gap-1.5 rounded-lg bg-[var(--bg-elevated)] p-1 border border-subtle"
      >
        <button
          type="button"
          aria-pressed={side === 'BUY'}
          onClick={() => {
            setSide('BUY');
            setLastSubmittedOrder(null);
          }}
          className={`btn-press rounded-md h-9 text-sm font-medium ${
            side === 'BUY'
              ? 'bg-[var(--pos)] text-[#0a0a0b]'
              : 'text-muted hover:text-[var(--text-primary)]'
          }`}
        >
          BUY
        </button>
        <button
          type="button"
          aria-pressed={side === 'SELL'}
          onClick={() => {
            setSide('SELL');
            setLastSubmittedOrder(null);
          }}
          className={`btn-press rounded-md h-9 text-sm font-medium ${
            side === 'SELL'
              ? 'bg-[var(--neg)] text-white'
              : 'text-muted hover:text-[var(--text-primary)]'
          }`}
        >
          SELL
        </button>
      </div>

      <form onSubmit={handleOpenPreview} aria-labelledby={ticketTitleId} className="space-y-4" noValidate>
        {/* Product Type */}
        <fieldset className="space-y-1.5">
          <legend className="flex w-full items-center justify-between text-xs font-medium mb-1">
            <span>Product type</span>
            <span className="font-normal text-muted">
              {isBeginner ? 'Holding duration' : 'Margin mode'}
            </span>
          </legend>
          <div className="grid grid-cols-2 gap-2">
            {(['DELIVERY', 'INTRADAY'] as ProductType[]).map((p) => (
              <button
                key={p}
                type="button"
                aria-pressed={product === p}
                onClick={() => setProduct(p)}
                className={`btn-press rounded-lg border px-3 py-2 text-left ${
                  product === p
                    ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'border-subtle text-muted hover:border-zinc-500'
                }`}
              >
                <div className="text-xs font-medium">
                  {p === 'DELIVERY' ? 'Delivery (Long-term)' : 'Intraday (Same day)'}
                </div>
                <div className="text-[11px] text-muted mt-0.5">
                  {p === 'DELIVERY' ? '100% margin · No expiry' : '20% margin · 5x demo'}
                </div>
              </button>
            ))}
          </div>
          <p className="flex items-start gap-1.5 text-xs text-muted pt-0.5">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--accent)]" strokeWidth={1.5} aria-hidden="true" />
            <span>{isBeginner ? PRODUCT_DESCRIPTIONS[product].beginner : PRODUCT_DESCRIPTIONS[product].pro}</span>
          </p>
        </fieldset>

        {/* Order Type */}
        <fieldset className="space-y-1.5">
          <legend className="flex w-full items-center justify-between text-xs font-medium mb-1">
            <span>Order type</span>
            <span className="font-normal text-muted">
              {isBeginner ? 'Price control' : 'Execution type'}
            </span>
          </legend>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {(
              [
                ['MARKET', 'Market'],
                ['LIMIT', 'Limit'],
                ['SL_LIMIT', 'SL-Limit'],
                ['SL_MARKET', 'SL-Mkt'],
              ] as [OrderType, string][]
            ).map(([t, label]) => (
              <button
                key={t}
                type="button"
                aria-pressed={orderType === t}
                onClick={() => setOrderType(t)}
                className={`btn-press rounded-lg border h-9 px-2 text-xs font-medium ${
                  orderType === t
                    ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                    : 'border-subtle text-muted hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">
            {isBeginner ? ORDER_TYPE_HINTS[orderType].beginner : ORDER_TYPE_HINTS[orderType].pro}
          </p>
        </fieldset>

        {/* Quantity */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor={qtyId} className="text-xs font-medium">
              Quantity (shares)
            </label>
            {side === 'SELL' && product === 'DELIVERY' && (
              <span className="text-xs text-muted tabular-nums">
                Held: <strong className="font-medium text-[var(--text-primary)]">{heldQty}</strong> shares
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <input
              id={qtyId}
              name="quantity"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={quantityStr}
              onChange={(e) => setQuantityStr(e.target.value)}
              className="w-full h-10 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-3 text-sm tabular-nums"
              placeholder="5"
            />
            <div className="flex gap-1">
              {[1, 5, 10, 25].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setQuantityStr(String(q))}
                  className="btn-press rounded-lg border border-subtle min-w-9 h-10 px-2 text-xs text-muted hover:text-[var(--text-primary)] tabular-nums"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Limit / Trigger Prices */}
        {(orderType === 'SL_LIMIT' || orderType === 'SL_MARKET') && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor={triggerId} className="text-xs font-medium">
                Trigger price (₹)
              </label>
              <span className="text-xs text-muted tabular-nums">
                Band ₹{instrument.lowerCircuit.toFixed(0)}–₹{instrument.upperCircuit.toFixed(0)}
              </span>
            </div>
            <input
              id={triggerId}
              name="triggerPrice"
              type="number"
              inputMode="decimal"
              step={instrument.tickSize}
              value={triggerPrice}
              onChange={(e) => setTriggerPrice(e.target.value)}
              className="w-full h-10 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-3 text-sm tabular-nums"
            />
          </div>
        )}

        {(orderType === 'LIMIT' || orderType === 'SL_LIMIT') && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor={limitId} className="text-xs font-medium">
                Limit price (₹)
              </label>
              <button
                type="button"
                onClick={() => setLimitPrice(instrument.price.toFixed(2))}
                className="text-xs text-[var(--accent)] hover:underline tabular-nums"
              >
                Use LTP (₹{instrument.price.toFixed(2)})
              </button>
            </div>
            <input
              id={limitId}
              name="limitPrice"
              type="number"
              inputMode="decimal"
              step={instrument.tickSize}
              value={limitPrice}
              onChange={(e) => setLimitPrice(e.target.value)}
              className="w-full h-10 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-3 text-sm tabular-nums"
            />
          </div>
        )}

        {/* Pre-Trade Checklist */}
        <div className="surface-elevated p-3 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} aria-hidden="true" />
              Pre-trade risk checklist
            </span>
            <span className={validation.valid ? 'text-pos' : 'text-amber-500'}>
              {validation.valid ? 'Ready to preview' : 'Action needed'}
            </span>
          </div>
          <ul className="space-y-1.5 text-xs">
            {validation.checklist.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 shrink-0">
                  {item.passed ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-pos shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  ) : (
                    <XCircle className="h-3.5 w-3.5 text-neg shrink-0" strokeWidth={1.5} aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                </span>
                <span className="text-xs text-muted tabular-nums text-right">{item.detail}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Financial & Illustrative Charges Summary */}
        {chargeBreakdown && (
          <div className="surface-elevated p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted">Order value</span>
              <span className="font-medium tabular-nums">{formatCurrency(chargeBreakdown.orderValue)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted flex items-center gap-1">
                Required margin ({chargeBreakdown.leverageMultiplier})
                <button
                  type="button"
                  onClick={() => askInlineInsight('EXPLAIN_MARGIN')}
                  aria-label="Explain margin calculation"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--accent)] hover:bg-[var(--bg-surface)]"
                >
                  <HelpCircle className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </span>
              <span className="font-medium tabular-nums">{formatCurrency(chargeBreakdown.marginRequired)}</span>
            </div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-expanded={showChargeDetails}
                onClick={() => setShowChargeDetails((v) => !v)}
                className="flex items-center gap-1 text-muted hover:text-[var(--text-primary)]"
              >
                <span>Illustrative charges</span>
                {showChargeDetails ? (
                  <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                )}
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => askInlineInsight('EXPLAIN_CHARGES')}
                  aria-label="Explain charges breakdown"
                  className="inline-flex h-6 w-6 items-center justify-center rounded text-[var(--accent)] hover:bg-[var(--bg-surface)]"
                >
                  <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                </button>
                <span className="font-medium tabular-nums">{formatCurrency(chargeBreakdown.totalCharges)}</span>
              </div>
            </div>

            {showChargeDetails && (
              <div className="border-t border-subtle pt-2 space-y-1 text-xs text-muted tabular-nums">
                <div className="flex justify-between">
                  <span>Simulated brokerage</span>
                  <span>{formatCurrency(chargeBreakdown.brokerage)}</span>
                </div>
                <div className="flex justify-between">
                  <span>STT (Securities txn tax)</span>
                  <span>{formatCurrency(chargeBreakdown.stt)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Exchange &amp; SEBI fees</span>
                  <span>
                    {formatCurrency(
                      Number(chargeBreakdown.exchangeTxnCharge) + Number(chargeBreakdown.sebiTurnoverFee),
                    )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Stamp duty (Buy only)</span>
                  <span>{formatCurrency(chargeBreakdown.stampDuty)}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST (18% on fee base)</span>
                  <span>{formatCurrency(chargeBreakdown.gst)}</span>
                </div>
                <p className="pt-1 text-[11px] text-amber-500">
                  {chargeBreakdown.tariffLabel} — illustrative rates only
                </p>
              </div>
            )}

            <div className="border-t border-subtle pt-2 flex items-center justify-between font-medium text-sm">
              <span>{side === 'BUY' ? 'Total cash required' : 'Est. net proceeds'}</span>
              <span className="tabular-nums">
                {side === 'BUY'
                  ? formatCurrency(chargeBreakdown.totalEstimatedCashRequired)
                  : formatCurrency(chargeBreakdown.netEstimatedProceeds)}
              </span>
            </div>
          </div>
        )}

        {/* Validation Issues + One-Click Recovery */}
        {validation.issues.length > 0 && (
          <div
            role="alert"
            className="rounded-lg border border-[var(--neg)]/40 bg-rose-500/10 p-3 space-y-2 text-xs"
          >
            {validation.issues.map((issue, idx) => (
              <div key={`${issue.code}-${idx}`} className="space-y-1">
                <div className="flex items-start gap-2 font-medium text-neg">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.5} aria-hidden="true" />
                  <span>{issue.message}</span>
                </div>
                {isBeginner && (
                  <p className="text-xs text-[var(--text-primary)] pl-6">
                    {issue.beginnerExplanation}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 pl-6">
                  <span className="text-xs text-amber-500">
                    Next step: {issue.recoverySuggestion}
                  </span>
                  {['INSUFFICIENT_FUNDS', 'MARKET_CLOSED', 'INSUFFICIENT_HOLDINGS', 'OUTSIDE_CIRCUIT_BAND', 'INVALID_LIMIT_PRICE'].includes(
                    issue.code,
                  ) && (
                    <button
                      type="button"
                      onClick={() => applyQuickFix(issue.code)}
                      className="btn-press inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-400 hover:bg-amber-500/25"
                    >
                      <RefreshCw className="h-3 w-3" strokeWidth={1.5} aria-hidden="true" />
                      Apply suggested fix
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Inline Nubra Intelligence Card */}
        {(loadingInsight || intelligenceNote) && (
          <div
            aria-live="polite"
            className="rounded-lg border border-subtle bg-[var(--bg-elevated)] p-3 text-xs space-y-1.5"
          >
            <div className="flex items-center justify-between font-medium text-[var(--accent)]">
              <span className="flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                Nubra Intelligence ({isBeginner ? 'Beginner' : 'Pro'})
              </span>
              <button
                type="button"
                onClick={() => setIntelligenceNote(null)}
                className="text-xs text-muted hover:underline"
              >
                Dismiss
              </button>
            </div>
            <p className="whitespace-pre-line text-[var(--text-primary)] leading-relaxed">
              {loadingInsight ? 'Preparing explanation...' : intelligenceNote}
            </p>
          </div>
        )}

        {/* Submit to Preview */}
        <button
          type="submit"
          disabled={!validation.valid}
          className={`btn-press w-full h-10 rounded-lg px-4 text-sm font-medium flex items-center justify-center gap-2 ${
            !validation.valid
              ? 'bg-[var(--bg-elevated)] cursor-not-allowed text-muted border border-subtle'
              : side === 'BUY'
                ? 'bg-[var(--pos)] text-[#0a0a0b] hover:opacity-90'
                : 'bg-[var(--neg)] text-white hover:opacity-90'
          }`}
        >
          <span>Review {side} order</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      </form>

      {/* Post-Submission Status Feedback */}
      {lastSubmittedOrder && (
        <div
          role="status"
          className={`rounded-lg border p-3.5 space-y-2 text-xs ${
            lastSubmittedOrder.status === 'REJECTED'
              ? 'border-[var(--neg)]/40 bg-rose-500/10'
              : 'border-[var(--pos)]/40 bg-emerald-500/10'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-medium text-sm">
              Order {lastSubmittedOrder.status === 'REJECTED' ? 'rejected' : 'submitted'}
            </span>
            <OrderStatusBadge status={lastSubmittedOrder.status} />
          </div>
          <p className="text-[var(--text-primary)]">
            ID <code className="font-mono text-xs">{lastSubmittedOrder.id}</code> ·{' '}
            {lastSubmittedOrder.side} {lastSubmittedOrder.filledQuantity}/{lastSubmittedOrder.quantity}{' '}
            {lastSubmittedOrder.symbol} ({lastSubmittedOrder.product})
            {lastSubmittedOrder.averagePrice ? ` @ ₹${lastSubmittedOrder.averagePrice}` : ''}
          </p>
          {lastSubmittedOrder.rejectionReason && (
            <p className="text-neg">
              {lastSubmittedOrder.rejectionReason}
              {lastSubmittedOrder.recoveryGuidance && (
                <span className="block text-amber-500 mt-1">
                  Recovery: {lastSubmittedOrder.recoveryGuidance}
                </span>
              )}
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => askInlineInsight('EXPLAIN_ORDER', lastSubmittedOrder)}
              className="btn-press inline-flex items-center gap-1.5 rounded-md border border-subtle bg-[var(--bg-surface)] px-3 py-1.5 font-medium hover:border-[var(--accent)]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[var(--accent)]" strokeWidth={1.5} aria-hidden="true" />
              Explain my order
            </button>
            <Link
              to="/orders"
              className="inline-flex items-center gap-1.5 rounded-md border border-subtle bg-[var(--bg-surface)] px-3 py-1.5 font-medium hover:border-[var(--accent)]"
            >
              Track in orders
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Preview Modal */}
      <ModalDialog
        open={previewOpen}
        title={`Confirm simulated ${side} order`}
        onClose={() => setPreviewOpen(false)}
      >
        <div className="space-y-4 text-sm">
          <div className="surface-elevated p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-base">{instrument.symbol}</span>
              <SimulatedBadge label="Simulated execution" />
            </div>
            <p className="text-xs text-muted">{instrument.name}</p>
            <div className="grid grid-cols-2 gap-2 pt-2 text-xs tabular-nums">
              <div>
                <span className="text-muted">Side / product:</span>{' '}
                <strong className="font-medium">
                  {side} · {product}
                </strong>
              </div>
              <div>
                <span className="text-muted">Order type:</span>{' '}
                <strong className="font-medium">{orderType}</strong>
              </div>
              <div>
                <span className="text-muted">Quantity:</span>{' '}
                <strong className="font-medium">{quantity} shares</strong>
              </div>
              <div>
                <span className="text-muted">Price ref:</span>{' '}
                <strong className="font-medium">
                  ₹{getEffectiveOrderPrice(orderInput, instrument)}
                </strong>
              </div>
            </div>
          </div>

          {chargeBreakdown && (
            <div className="space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted">Estimated order value</span>
                <span>{formatCurrency(chargeBreakdown.orderValue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Required margin ({chargeBreakdown.leverageMultiplier})</span>
                <span>{formatCurrency(chargeBreakdown.marginRequired)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Illustrative charges (brokerage + taxes)</span>
                <span>{formatCurrency(chargeBreakdown.totalCharges)}</span>
              </div>
              <div className="flex justify-between border-t border-subtle pt-2 text-sm font-medium">
                <span>{side === 'BUY' ? 'Total cash impact' : 'Estimated net proceeds'}</span>
                <span>
                  {side === 'BUY'
                    ? formatCurrency(chargeBreakdown.totalEstimatedCashRequired)
                    : formatCurrency(chargeBreakdown.netEstimatedProceeds)}
                </span>
              </div>
            </div>
          )}

          {isBeginner && (
            <p className="rounded-lg bg-[var(--bg-elevated)] border border-subtle p-3 text-xs text-muted">
              Simulated paper trade in scenario{' '}
              <strong className="font-medium text-[var(--text-primary)]">{account.demoScenario}</strong>. No real money is used.
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              autoFocus
              onClick={() => setPreviewOpen(false)}
              className="btn-press rounded-lg border border-subtle px-4 py-2 text-xs font-medium hover:bg-[var(--bg-elevated)]"
            >
              Cancel &amp; edit
            </button>
            <button
              type="button"
              onClick={handleConfirmSubmit}
              className={`btn-press rounded-lg px-4 py-2 text-xs font-medium ${
                side === 'BUY'
                  ? 'bg-[var(--pos)] text-[#0a0a0b] hover:opacity-90'
                  : 'bg-[var(--neg)] text-white hover:opacity-90'
              }`}
            >
              Confirm {side} order
            </button>
          </div>
        </div>
      </ModalDialog>
    </section>
  );
}
