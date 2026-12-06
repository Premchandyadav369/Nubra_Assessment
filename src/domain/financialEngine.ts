import Decimal from 'decimal.js';
import { ILLUSTRATIVE_DEMO_TARIFF } from '@/config/tariffs';
import type {
  ChargeBreakdown,
  HoldingRecord,
  Instrument,
  OrderSide,
  PositionRecord,
  ProductType,
  TariffConfig,
} from '@/types/trading';

Decimal.set({
  precision: 20,
  rounding: Decimal.ROUND_HALF_UP,
});

export class FinancialCalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FinancialCalculationError';
  }
}

export function toDecimal(value: string | number | Decimal | undefined | null): Decimal {
  if (value === undefined || value === null || value === '') {
    return new Decimal(0);
  }
  try {
    const d = new Decimal(value);
    if (!d.isFinite()) {
      throw new FinancialCalculationError('Non-finite numeric value encountered');
    }
    return d;
  } catch (err) {
    if (err instanceof FinancialCalculationError) throw err;
    throw new FinancialCalculationError(`Invalid financial value: ${String(value)}`);
  }
}

export function round2(value: Decimal): Decimal {
  return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

export function formatCurrency(value: string | number | Decimal, showSign = false): string {
  const d = toDecimal(value);
  const abs = d.abs();
  const formatted = abs.toNumber().toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (d.isNegative()) return `-₹${formatted}`;
  if (showSign && d.gt(0)) return `+₹${formatted}`;
  return `₹${formatted}`;
}

export function formatCompactNumber(value: number): string {
  return value.toLocaleString('en-IN');
}

export interface ChargeCalculationParams {
  side: OrderSide;
  product: ProductType;
  quantity: number;
  executionPrice: string | number;
  tariff?: TariffConfig;
}

/**
 * Authoritative decimal-precision calculation engine for order value,
 * illustrative margin, and illustrative statutory/brokerage charges.
 */
export function calculateChargesAndMargin(params: ChargeCalculationParams): ChargeBreakdown {
  const tariff = params.tariff ?? ILLUSTRATIVE_DEMO_TARIFF;

  if (!Number.isInteger(params.quantity) || params.quantity <= 0) {
    throw new FinancialCalculationError('Quantity must be a positive integer');
  }

  const price = toDecimal(params.executionPrice);
  if (price.lte(0)) {
    throw new FinancialCalculationError('Execution price must be greater than zero');
  }

  const qty = new Decimal(params.quantity);
  const orderValue = round2(qty.mul(price));

  const marginRate =
    params.product === 'INTRADAY' ? toDecimal(tariff.intradayMarginPct) : new Decimal(1);
  const leverageMultiplier =
    params.product === 'INTRADAY'
      ? new Decimal(1).div(marginRate).toDecimalPlaces(1, Decimal.ROUND_HALF_UP).toFixed(1)
      : '1.0';

  const marginRequired = round2(orderValue.mul(marginRate));

  // Brokerage
  let brokerage: Decimal;
  if (params.product === 'DELIVERY') {
    const raw = orderValue.mul(toDecimal(tariff.deliveryBrokeragePct));
    const cap = toDecimal(tariff.deliveryMaxBrokeragePerOrder);
    brokerage = round2(cap.gt(0) ? Decimal.min(raw, cap) : raw);
  } else {
    const raw = orderValue.mul(toDecimal(tariff.intradayBrokeragePct));
    const cap = toDecimal(tariff.intradayMaxBrokeragePerOrder);
    brokerage = round2(cap.gt(0) ? Decimal.min(raw, cap) : raw);
  }

  // STT (Securities Transaction Tax) - rounded to whole rupee in Indian markets
  let sttRaw: Decimal;
  if (params.product === 'DELIVERY') {
    sttRaw = orderValue.mul(toDecimal(tariff.deliverySttPct));
  } else {
    sttRaw =
      params.side === 'SELL'
        ? orderValue.mul(toDecimal(tariff.intradaySellSttPct))
        : new Decimal(0);
  }
  const stt = sttRaw.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toDecimalPlaces(2);

  // Exchange transaction charges & SEBI fee
  const exchangeTxnCharge = round2(orderValue.mul(toDecimal(tariff.exchangeTxnChargePct)));
  const sebiTurnoverFee = round2(orderValue.mul(toDecimal(tariff.sebiTurnoverPct)));

  // Stamp duty (BUY side only, rounded to whole rupee)
  let stampDuty = new Decimal(0);
  if (params.side === 'BUY') {
    const stampRate =
      params.product === 'DELIVERY'
        ? toDecimal(tariff.deliveryBuyStampDutyPct)
        : toDecimal(tariff.intradayBuyStampDutyPct);
    stampDuty = orderValue
      .mul(stampRate)
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
      .toDecimalPlaces(2);
  }

  // GST: 18% on brokerage + exchange txn + SEBI fee
  const taxableBase = brokerage.plus(exchangeTxnCharge).plus(sebiTurnoverFee);
  const gst = round2(taxableBase.mul(toDecimal(tariff.gstPct)));

  const totalCharges = round2(
    brokerage
      .plus(stt)
      .plus(exchangeTxnCharge)
      .plus(sebiTurnoverFee)
      .plus(stampDuty)
      .plus(gst),
  );

  const totalEstimatedCashRequired =
    params.side === 'BUY'
      ? round2(marginRequired.plus(totalCharges))
      : params.product === 'INTRADAY'
        ? round2(marginRequired.plus(totalCharges))
        : totalCharges;

  const netEstimatedProceeds =
    params.side === 'SELL' ? round2(orderValue.minus(totalCharges)) : new Decimal(0);

  return {
    orderValue: orderValue.toFixed(2),
    marginRequired: marginRequired.toFixed(2),
    leverageMultiplier: `${leverageMultiplier}x`,
    brokerage: brokerage.toFixed(2),
    stt: stt.toFixed(2),
    exchangeTxnCharge: exchangeTxnCharge.toFixed(2),
    sebiTurnoverFee: sebiTurnoverFee.toFixed(2),
    stampDuty: stampDuty.toFixed(2),
    gst: gst.toFixed(2),
    totalCharges: totalCharges.toFixed(2),
    totalEstimatedCashRequired: totalEstimatedCashRequired.toFixed(2),
    netEstimatedProceeds: netEstimatedProceeds.toFixed(2),
    isIllustrative: true,
    tariffLabel: tariff.label,
  };
}

export function calculateWeightedAveragePrice(
  existingQty: number,
  existingAvg: string | number,
  addedQty: number,
  addedPrice: string | number,
): string {
  const totalQty = existingQty + addedQty;
  if (totalQty <= 0) return '0.00';
  const prevVal = new Decimal(existingQty).mul(toDecimal(existingAvg));
  const addVal = new Decimal(addedQty).mul(toDecimal(addedPrice));
  return round2(prevVal.plus(addVal).div(totalQty)).toFixed(2);
}

export function calculateUnrealizedPnl(
  quantity: number,
  averagePrice: string | number,
  currentPrice: string | number,
  side: 'LONG' | 'SHORT' = 'LONG',
): string {
  if (quantity === 0) return '0.00';
  const qty = new Decimal(Math.abs(quantity));
  const avg = toDecimal(averagePrice);
  const curr = toDecimal(currentPrice);
  const diff = side === 'LONG' ? curr.minus(avg) : avg.minus(curr);
  return round2(diff.mul(qty)).toFixed(2);
}

export interface PortfolioSummary {
  availableFunds: string;
  blockedMargin: string;
  investedValue: string;
  currentHoldingsValue: string;
  positionsExposure: string;
  unrealizedPnl: string;
  realizedPnl: string;
  todaysPnl: string;
  totalPortfolioValue: string;
  overallReturnPct: string;
}

export function computePortfolioSummary(
  availableFunds: string,
  blockedMargin: string,
  realizedPnl: string,
  holdings: HoldingRecord[],
  positions: PositionRecord[],
  instrumentMap: Record<string, Instrument>,
): PortfolioSummary {
  let invested = new Decimal(0);
  let currentHoldingsVal = new Decimal(0);
  let unrealized = new Decimal(0);
  let todaysPnl = new Decimal(0);
  let posExposure = new Decimal(0);

  for (const h of holdings) {
    if (h.quantity <= 0) continue;
    const inst = instrumentMap[h.symbol];
    const ltp = inst ? toDecimal(inst.price) : toDecimal(h.averagePrice);
    const prevClose = inst ? toDecimal(inst.prevClose) : ltp;
    const avg = toDecimal(h.averagePrice);
    const qty = new Decimal(h.quantity);

    invested = invested.plus(avg.mul(qty));
    currentHoldingsVal = currentHoldingsVal.plus(ltp.mul(qty));
    unrealized = unrealized.plus(ltp.minus(avg).mul(qty));
    todaysPnl = todaysPnl.plus(ltp.minus(prevClose).mul(qty));
  }

  for (const p of positions) {
    if (p.quantity <= 0) continue;
    const inst = instrumentMap[p.symbol];
    const ltp = inst ? toDecimal(inst.price) : toDecimal(p.averagePrice);
    const avg = toDecimal(p.averagePrice);
    const qty = new Decimal(p.quantity);
    const diff = p.side === 'LONG' ? ltp.minus(avg) : avg.minus(ltp);
    const posPnl = diff.mul(qty);

    posExposure = posExposure.plus(ltp.mul(qty));
    unrealized = unrealized.plus(posPnl);
    todaysPnl = todaysPnl.plus(posPnl);
  }

  const avail = toDecimal(availableFunds);
  const blocked = toDecimal(blockedMargin);
  const realized = toDecimal(realizedPnl);

  // Total equity value = free cash + blocked margin + current holdings + unrealized intraday P&L
  let intradayUnrealized = new Decimal(0);
  for (const p of positions) {
    if (p.quantity <= 0) continue;
    const inst = instrumentMap[p.symbol];
    const ltp = inst ? toDecimal(inst.price) : toDecimal(p.averagePrice);
    const avg = toDecimal(p.averagePrice);
    const diff = p.side === 'LONG' ? ltp.minus(avg) : avg.minus(ltp);
    intradayUnrealized = intradayUnrealized.plus(diff.mul(p.quantity));
  }

  const totalValue = round2(avail.plus(blocked).plus(currentHoldingsVal).plus(intradayUnrealized));
  const totalPnl = round2(unrealized.plus(realized));
  const overallReturnPct = invested.gt(0)
    ? round2(totalPnl.div(invested).mul(100)).toFixed(2)
    : '0.00';

  return {
    availableFunds: round2(avail).toFixed(2),
    blockedMargin: round2(blocked).toFixed(2),
    investedValue: round2(invested).toFixed(2),
    currentHoldingsValue: round2(currentHoldingsVal).toFixed(2),
    positionsExposure: round2(posExposure).toFixed(2),
    unrealizedPnl: round2(unrealized).toFixed(2),
    realizedPnl: round2(realized).toFixed(2),
    todaysPnl: round2(todaysPnl.plus(realized)).toFixed(2),
    totalPortfolioValue: totalValue.toFixed(2),
    overallReturnPct,
  };
}
