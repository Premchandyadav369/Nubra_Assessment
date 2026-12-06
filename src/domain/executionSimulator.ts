import Decimal from 'decimal.js';
import {
  calculateChargesAndMargin,
  calculateWeightedAveragePrice,
  round2,
  toDecimal,
} from '@/domain/financialEngine';
import {
  createOrderEvent,
  isCancellableOrder,
  transitionOrderRecord,
} from '@/domain/orderStateMachine';
import { getEffectiveOrderPrice, validateOrder } from '@/domain/orderValidator';
import type {
  AccountState,
  ActivityRecord,
  AnalyticsEvent,
  ChargeBreakdown,
  HoldingRecord,
  Instrument,
  MarketStatusState,
  NotificationRecord,
  OrderExecution,
  OrderInput,
  OrderRecord,
  PositionRecord,
  TariffConfig,
  ValidationResult,
} from '@/types/trading';

export interface SubmitOrderOutcome {
  accepted: boolean;
  order: OrderRecord;
  validation: ValidationResult;
  nextAccountState: AccountState;
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().slice(0, 10)}`;
}

function makeNotification(
  type: NotificationRecord['type'],
  title: string,
  message: string,
  orderId?: string,
  symbol?: string,
): NotificationRecord {
  return {
    id: makeId('ntf'),
    type,
    title,
    message,
    orderId,
    symbol,
    read: false,
    createdAt: new Date().toISOString(),
  };
}

function makeActivity(
  category: ActivityRecord['category'],
  summary: string,
  detail?: string,
): ActivityRecord {
  return {
    id: makeId('act'),
    category,
    summary,
    detail,
    timestamp: new Date().toISOString(),
  };
}

function makeAnalytics(
  eventType: AnalyticsEvent['eventType'],
  symbol?: string,
  orderId?: string,
  metadata?: Record<string, string | number | boolean>,
): AnalyticsEvent {
  return {
    id: makeId('ana'),
    eventType,
    symbol,
    orderId,
    metadata,
    timestamp: new Date().toISOString(),
  };
}

function applyFillToPortfolio(
  account: AccountState,
  order: OrderRecord,
  fillQty: number,
  fillPrice: string,
  fillCharges: ChargeBreakdown,
): {
  availableFunds: string;
  blockedMargin: string;
  realizedPnl: string;
  holdings: HoldingRecord[];
  positions: PositionRecord[];
} {
  const now = new Date().toISOString();
  let avail = toDecimal(account.availableFunds);
  let blocked = toDecimal(account.blockedMargin);
  let realizedPnl = toDecimal(account.realizedPnl);
  const holdings = account.holdings.map((h) => ({ ...h }));
  const positions = account.positions.map((p) => ({ ...p }));

  const fillVal = toDecimal(fillPrice).mul(fillQty);
  const fillChargesDec = toDecimal(fillCharges.totalCharges);
  const fillMarginDec = toDecimal(fillCharges.marginRequired);

  if (order.product === 'DELIVERY') {
    if (order.side === 'BUY') {
      // If cash was previously reserved in blockedMargin for an OPEN order, release proportional blocked margin first
      const totalCost = fillVal.plus(fillChargesDec);
      if (blocked.gte(totalCost)) {
        blocked = blocked.minus(totalCost);
      } else {
        const remainder = totalCost.minus(blocked);
        blocked = new Decimal(0);
        avail = avail.minus(remainder);
      }

      const existingIdx = holdings.findIndex((h) => h.symbol === order.symbol);
      if (existingIdx >= 0) {
        const existing = holdings[existingIdx];
        const nextAvg = calculateWeightedAveragePrice(
          existing.quantity,
          existing.averagePrice,
          fillQty,
          fillPrice,
        );
        holdings[existingIdx] = {
          ...existing,
          quantity: existing.quantity + fillQty,
          averagePrice: nextAvg,
          updatedAt: now,
        };
      } else {
        holdings.push({
          id: makeId('hld'),
          symbol: order.symbol,
          instrumentName: order.instrumentName,
          quantity: fillQty,
          averagePrice: toDecimal(fillPrice).toFixed(2),
          updatedAt: now,
        });
      }
    } else {
      // Delivery SELL: reduce holding, credit net proceeds, record realized P&L
      const existingIdx = holdings.findIndex((h) => h.symbol === order.symbol);
      let costBasis = toDecimal(fillPrice);
      if (existingIdx >= 0) {
        const existing = holdings[existingIdx];
        costBasis = toDecimal(existing.averagePrice);
        const remainingQty = existing.quantity - fillQty;
        if (remainingQty <= 0) {
          holdings.splice(existingIdx, 1);
        } else {
          holdings[existingIdx] = {
            ...existing,
            quantity: remainingQty,
            updatedAt: now,
          };
        }
      }
      const tradePnl = round2(toDecimal(fillPrice).minus(costBasis).mul(fillQty));
      realizedPnl = realizedPnl.plus(tradePnl);
      avail = avail.plus(fillVal).minus(fillChargesDec);
    }
  } else {
    // INTRADAY position handling
    const posIdx = positions.findIndex(
      (p) => p.symbol === order.symbol && p.product === 'INTRADAY',
    );
    const incomingSide = order.side === 'BUY' ? 'LONG' : 'SHORT';

    if (posIdx < 0) {
      // Open new intraday position
      if (blocked.gte(fillMarginDec.plus(fillChargesDec))) {
        blocked = blocked.minus(fillChargesDec);
      } else {
        avail = avail.minus(fillMarginDec).minus(fillChargesDec);
        blocked = blocked.plus(fillMarginDec);
      }
      positions.push({
        id: makeId('pos'),
        symbol: order.symbol,
        instrumentName: order.instrumentName,
        product: 'INTRADAY',
        side: incomingSide,
        quantity: fillQty,
        averagePrice: toDecimal(fillPrice).toFixed(2),
        realizedPnl: '0.00',
        updatedAt: now,
      });
    } else {
      const pos = positions[posIdx];
      if (pos.side === incomingSide) {
        // Adding to existing intraday position
        if (blocked.gte(fillMarginDec.plus(fillChargesDec))) {
          blocked = blocked.minus(fillChargesDec);
        } else {
          avail = avail.minus(fillMarginDec).minus(fillChargesDec);
          blocked = blocked.plus(fillMarginDec);
        }
        const nextAvg = calculateWeightedAveragePrice(
          pos.quantity,
          pos.averagePrice,
          fillQty,
          fillPrice,
        );
        positions[posIdx] = {
          ...pos,
          quantity: pos.quantity + fillQty,
          averagePrice: nextAvg,
          updatedAt: now,
        };
      } else {
        // Closing / reducing opposite intraday position
        const closeQty = Math.min(pos.quantity, fillQty);
        const openRemainder = fillQty - closeQty;
        const avgEntry = toDecimal(pos.averagePrice);
        const exitPrice = toDecimal(fillPrice);
        const pnlPerShare = pos.side === 'LONG' ? exitPrice.minus(avgEntry) : avgEntry.minus(exitPrice);
        const closedPnl = round2(pnlPerShare.mul(closeQty));
        realizedPnl = realizedPnl.plus(closedPnl);

        // Release proportional margin for closed quantity
        const releasedMargin = round2(avgEntry.mul(closeQty).mul('0.20'));
        const actualRelease = Decimal.min(blocked, releasedMargin);
        blocked = blocked.minus(actualRelease);
        avail = avail.plus(actualRelease).plus(closedPnl).minus(fillChargesDec);

        if (pos.quantity > closeQty) {
          positions[posIdx] = {
            ...pos,
            quantity: pos.quantity - closeQty,
            realizedPnl: toDecimal(pos.realizedPnl).plus(closedPnl).toFixed(2),
            updatedAt: now,
          };
        } else if (openRemainder > 0) {
          const newMargin = round2(exitPrice.mul(openRemainder).mul('0.20'));
          avail = avail.minus(newMargin);
          blocked = blocked.plus(newMargin);
          positions[posIdx] = {
            ...pos,
            side: incomingSide,
            quantity: openRemainder,
            averagePrice: exitPrice.toFixed(2),
            realizedPnl: toDecimal(pos.realizedPnl).plus(closedPnl).toFixed(2),
            updatedAt: now,
          };
        } else {
          positions.splice(posIdx, 1);
        }
      }
    }
  }

  return {
    availableFunds: round2(Decimal.max(0, avail)).toFixed(2),
    blockedMargin: round2(Decimal.max(0, blocked)).toFixed(2),
    realizedPnl: round2(realizedPnl).toFixed(2),
    holdings,
    positions,
  };
}

function isOrderImmediatelyMarketable(input: OrderInput, instrument: Instrument): boolean {
  if (input.orderType === 'MARKET') return true;
  if (input.orderType === 'LIMIT') {
    const limit = Number(input.limitPrice ?? 0);
    return input.side === 'BUY' ? limit >= instrument.price : limit <= instrument.price;
  }
  // Stop-loss orders rest as OPEN until triggered unless INSTANT_SUCCESS demo scenario
  return false;
}

export function submitSimulatedOrder(
  input: OrderInput,
  account: AccountState,
  instrument: Instrument | undefined,
  marketStatus: MarketStatusState,
  tariff?: TariffConfig,
): SubmitOrderOutcome {
  const now = new Date().toISOString();
  const orderId = makeId('ord');
  const existingKeys = new Set(account.orders.map((o) => o.idempotencyKey));

  // Idempotency guard: if duplicate key, return existing order without double execution
  const duplicateOrder = account.orders.find((o) => o.idempotencyKey === input.idempotencyKey);
  if (duplicateOrder) {
    const validation = validateOrder(input, {
      instrument,
      marketStatus,
      availableFunds: account.availableFunds,
      holdings: account.holdings,
      openOrders: account.orders,
      existingIdempotencyKeys: existingKeys,
      scenario: account.demoScenario,
      tariff,
    });
    return {
      accepted: false,
      order: duplicateOrder,
      validation,
      nextAccountState: {
        ...account,
        analyticsEvents: [
          ...account.analyticsEvents,
          makeAnalytics('DUPLICATE_ORDER_PREVENTED', input.symbol, duplicateOrder.id),
        ],
      },
    };
  }

  const validation = validateOrder(input, {
    instrument,
    marketStatus,
    availableFunds: account.availableFunds,
    holdings: account.holdings,
    openOrders: account.orders,
    existingIdempotencyKeys: existingKeys,
    scenario: account.demoScenario,
    tariff,
  });

  const effectivePrice = instrument ? getEffectiveOrderPrice(input, instrument) : '0.00';
  const estimatedCharges: ChargeBreakdown =
    instrument && input.quantity > 0 && Number(effectivePrice) > 0
      ? calculateChargesAndMargin({
          side: input.side,
          product: input.product,
          quantity: input.quantity,
          executionPrice: effectivePrice,
          tariff,
        })
      : {
          orderValue: '0.00',
          marginRequired: '0.00',
          leverageMultiplier: '1.0x',
          brokerage: '0.00',
          stt: '0.00',
          exchangeTxnCharge: '0.00',
          sebiTurnoverFee: '0.00',
          stampDuty: '0.00',
          gst: '0.00',
          totalCharges: '0.00',
          totalEstimatedCashRequired: '0.00',
          netEstimatedProceeds: '0.00',
          isIllustrative: true,
          tariffLabel: 'Illustrative Demo Tariff (Simulated)',
        };

  let order: OrderRecord = {
    id: orderId,
    userId: account.userId,
    idempotencyKey: input.idempotencyKey,
    symbol: input.symbol,
    instrumentName: instrument?.name ?? input.symbol,
    exchange: instrument?.exchange ?? 'NSE',
    side: input.side,
    product: input.product,
    orderType: input.orderType,
    quantity: input.quantity,
    filledQuantity: 0,
    remainingQuantity: input.quantity,
    limitPrice: input.limitPrice,
    triggerPrice: input.triggerPrice,
    status: 'DRAFT',
    estimatedCharges,
    scenarioTag: account.demoScenario,
    createdAt: now,
    updatedAt: now,
    events: [createOrderEvent(orderId, null, 'DRAFT', 'Order ticket prepared')],
    executions: [],
  };

  // Validation failure -> DRAFT -> REJECTED
  if (!validation.valid || !instrument) {
    const primaryIssue = validation.issues.find((i) => i.severity === 'error');
    order = transitionOrderRecord(order, 'REJECTED', primaryIssue?.message ?? 'Validation failed', {
      code: primaryIssue?.code ?? 'VALIDATION_FAILED',
    });
    order.rejectionReason = primaryIssue?.message ?? 'Order validation failed';
    order.rejectionCode = primaryIssue?.code ?? 'VALIDATION_FAILED';
    order.recoveryGuidance = primaryIssue?.recoverySuggestion;

    return {
      accepted: false,
      order,
      validation,
      nextAccountState: {
        ...account,
        orders: [order, ...account.orders],
        notifications: [
          makeNotification(
            'REJECTION',
            `${input.symbol} order blocked`,
            order.rejectionReason,
            order.id,
            input.symbol,
          ),
          ...account.notifications,
        ],
        activities: [
          makeActivity('ORDER', `${input.side} ${input.quantity} ${input.symbol} blocked`, order.rejectionReason),
          ...account.activities,
        ],
        analyticsEvents: [
          ...account.analyticsEvents,
          makeAnalytics('VALIDATION_FAILED', input.symbol, order.id, {
            code: order.rejectionCode ?? 'UNKNOWN',
          }),
        ],
        lastUpdated: now,
      },
    };
  }

  // Validation passed: DRAFT -> VALIDATED -> SUBMITTED
  order = transitionOrderRecord(order, 'VALIDATED', 'Pre-trade risk & funds validation passed');
  order = transitionOrderRecord(order, 'SUBMITTED', 'Submitted to Nubra deterministic simulator');

  const scenario = account.demoScenario;

  // Scenario: Exchange/RMS Rejection after submission
  if (scenario === 'REJECTED_ORDER') {
    order = transitionOrderRecord(
      order,
      'REJECTED',
      'Simulated RMS rejection: Temporary volatility band / T+0 risk check triggered',
      { code: 'SIM_EXCHANGE_REJECT' },
    );
    order.rejectionReason =
      'Simulated Exchange Rejection: Order triggered RMS volatility guard in demo scenario.';
    order.rejectionCode = 'SIM_EXCHANGE_REJECT';
    order.recoveryGuidance =
      'Switch to a Limit order within 1% of LTP or change Demo Scenario to Normal Market and retry.';

    return {
      accepted: false,
      order,
      validation,
      nextAccountState: {
        ...account,
        orders: [order, ...account.orders],
        notifications: [
          makeNotification(
            'REJECTION',
            `${input.symbol} order rejected`,
            order.rejectionReason,
            order.id,
            input.symbol,
          ),
          ...account.notifications,
        ],
        activities: [
          makeActivity('ORDER', `${input.side} ${input.quantity} ${input.symbol} rejected`, order.rejectionReason),
          ...account.activities,
        ],
        analyticsEvents: [
          ...account.analyticsEvents,
          makeAnalytics('ORDER_SUBMITTED', input.symbol, order.id),
          makeAnalytics('ORDER_REJECTED', input.symbol, order.id, { code: 'SIM_EXCHANGE_REJECT' }),
        ],
        lastUpdated: now,
      },
    };
  }

  if (scenario === 'MARKET_CLOSED') {
    order = transitionOrderRecord(
      order,
      'REJECTED',
      'Simulated Exchange Rejection: Market session is closed',
      { code: 'MARKET_CLOSED' },
    );
    order.rejectionReason = 'Exchange session is closed in the current Market Closed demo scenario.';
    order.rejectionCode = 'MARKET_CLOSED';
    order.recoveryGuidance = 'Switch Demo Scenario to Normal Market to simulate live execution.';

    return {
      accepted: false,
      order,
      validation,
      nextAccountState: {
        ...account,
        orders: [order, ...account.orders],
        notifications: [
          makeNotification('REJECTION', `${input.symbol} rejected (Market Closed)`, order.rejectionReason, order.id, input.symbol),
          ...account.notifications,
        ],
        activities: [
          makeActivity('ORDER', `${input.side} ${input.quantity} ${input.symbol} rejected`, 'Market session closed'),
          ...account.activities,
        ],
        analyticsEvents: [
          ...account.analyticsEvents,
          makeAnalytics('ORDER_SUBMITTED', input.symbol, order.id),
          makeAnalytics('ORDER_REJECTED', input.symbol, order.id, { code: 'MARKET_CLOSED' }),
        ],
        lastUpdated: now,
      },
    };
  }

  // Decide execution path: OPEN, PARTIALLY_FILLED, or EXECUTED
  const shouldRestOpen =
    scenario === 'OPEN_LIMIT' ||
    (scenario === 'NORMAL' && !isOrderImmediatelyMarketable(input, instrument));

  if (shouldRestOpen) {
    order = transitionOrderRecord(
      order,
      'OPEN',
      input.orderType === 'MARKET'
        ? 'Resting in simulated order book (Open Limit Demo Scenario)'
        : `Resting at limit/trigger price ₹${effectivePrice} awaiting market match`,
    );

    let avail = toDecimal(account.availableFunds);
    let blocked = toDecimal(account.blockedMargin);
    if (input.side === 'BUY' || input.product === 'INTRADAY') {
      const reserve = toDecimal(estimatedCharges.totalEstimatedCashRequired);
      avail = Decimal.max(0, avail.minus(reserve));
      blocked = blocked.plus(reserve);
    }

    return {
      accepted: true,
      order,
      validation,
      nextAccountState: {
        ...account,
        availableFunds: round2(avail).toFixed(2),
        blockedMargin: round2(blocked).toFixed(2),
        orders: [order, ...account.orders],
        notifications: [
          makeNotification(
            'ORDER',
            `${input.symbol} order OPEN`,
            `${input.side} ${input.quantity} ${input.symbol} @ ₹${effectivePrice} is open in the simulated order book.`,
            order.id,
            input.symbol,
          ),
          ...account.notifications,
        ],
        activities: [
          makeActivity('ORDER', `${input.side} ${input.quantity} ${input.symbol} placed (OPEN)`),
          ...account.activities,
        ],
        analyticsEvents: [
          ...account.analyticsEvents,
          makeAnalytics('ORDER_SUBMITTED', input.symbol, order.id),
        ],
        lastUpdated: now,
      },
    };
  }

  // Partial fill scenario (or quantity >= 2 when PARTIAL_EXECUTION scenario is active)
  if (scenario === 'PARTIAL_EXECUTION' && input.quantity >= 2) {
    const fillQty = Math.max(1, Math.floor(input.quantity * 0.4));
    const remQty = input.quantity - fillQty;
    const fillPrice =
      input.orderType === 'LIMIT' ? Number(effectivePrice).toFixed(2) : instrument.price.toFixed(2);
    const fillCharges = calculateChargesAndMargin({
      side: input.side,
      product: input.product,
      quantity: fillQty,
      executionPrice: fillPrice,
      tariff,
    });

    const execution: OrderExecution = {
      id: makeId('exe'),
      orderId: order.id,
      quantity: fillQty,
      price: fillPrice,
      charges: fillCharges,
      timestamp: now,
    };

    order = transitionOrderRecord(order, 'OPEN', 'Order accepted by simulated exchange');
    order = transitionOrderRecord(
      order,
      'PARTIALLY_FILLED',
      `Filled ${fillQty} of ${input.quantity} shares at ₹${fillPrice}; ${remQty} remaining`,
      { filledQuantity: fillQty, remainingQuantity: remQty },
    );
    order.filledQuantity = fillQty;
    order.remainingQuantity = remQty;
    order.averagePrice = fillPrice;
    order.executions = [execution];
    order.actualCharges = fillCharges;

    // Reserve margin for remaining unfilled shares if BUY or INTRADAY
    let prePortfolioAccount = { ...account };
    if (input.side === 'BUY' || input.product === 'INTRADAY') {
      const remCharges = calculateChargesAndMargin({
        side: input.side,
        product: input.product,
        quantity: remQty,
        executionPrice: fillPrice,
        tariff,
      });
      const remReserve = toDecimal(remCharges.totalEstimatedCashRequired);
      prePortfolioAccount = {
        ...prePortfolioAccount,
        availableFunds: round2(Decimal.max(0, toDecimal(account.availableFunds).minus(remReserve))).toFixed(2),
        blockedMargin: round2(toDecimal(account.blockedMargin).plus(remReserve)).toFixed(2),
      };
    }

    const updatedPortfolio = applyFillToPortfolio(
      prePortfolioAccount,
      order,
      fillQty,
      fillPrice,
      fillCharges,
    );

    return {
      accepted: true,
      order,
      validation,
      nextAccountState: {
        ...account,
        ...updatedPortfolio,
        orders: [order, ...account.orders],
        notifications: [
          makeNotification(
            'EXECUTION',
            `${input.symbol} partially filled (${fillQty}/${input.quantity})`,
            `Executed ${fillQty} shares @ ₹${fillPrice}. ${remQty} shares remain open — you can fill or cancel the remainder.`,
            order.id,
            input.symbol,
          ),
          ...account.notifications,
        ],
        activities: [
          makeActivity(
            'ORDER',
            `${input.side} ${fillQty}/${input.quantity} ${input.symbol} partially filled @ ₹${fillPrice}`,
          ),
          ...account.activities,
        ],
        analyticsEvents: [
          ...account.analyticsEvents,
          makeAnalytics('ORDER_SUBMITTED', input.symbol, order.id),
          makeAnalytics('ORDER_PARTIALLY_FILLED', input.symbol, order.id, {
            filledQty: fillQty,
            totalQty: input.quantity,
          }),
        ],
        lastUpdated: now,
      },
    };
  }

  // Full immediate simulated execution
  const execPrice =
    input.orderType === 'LIMIT' && scenario !== 'INSTANT_SUCCESS'
      ? Number(effectivePrice).toFixed(2)
      : instrument.price.toFixed(2);

  const actualCharges = calculateChargesAndMargin({
    side: input.side,
    product: input.product,
    quantity: input.quantity,
    executionPrice: execPrice,
    tariff,
  });

  const execution: OrderExecution = {
    id: makeId('exe'),
    orderId: order.id,
    quantity: input.quantity,
    price: execPrice,
    charges: actualCharges,
    timestamp: now,
  };

  order = transitionOrderRecord(order, 'OPEN', 'Order accepted by simulated exchange');
  order = transitionOrderRecord(
    order,
    'EXECUTED',
    `Fully executed ${input.quantity} shares at ₹${execPrice}`,
    { filledQuantity: input.quantity, price: execPrice },
  );
  order.filledQuantity = input.quantity;
  order.remainingQuantity = 0;
  order.averagePrice = execPrice;
  order.executions = [execution];
  order.actualCharges = actualCharges;

  const updatedPortfolio = applyFillToPortfolio(
    account,
    order,
    input.quantity,
    execPrice,
    actualCharges,
  );

  return {
    accepted: true,
    order,
    validation,
    nextAccountState: {
      ...account,
      ...updatedPortfolio,
      orders: [order, ...account.orders],
      notifications: [
        makeNotification(
          'EXECUTION',
          `${input.symbol} ${input.side} executed`,
          `${input.side} ${input.quantity} ${input.symbol} filled @ ₹${execPrice} (Est. charges ₹${actualCharges.totalCharges}).`,
          order.id,
          input.symbol,
        ),
        ...account.notifications,
      ],
      activities: [
        makeActivity(
          'ORDER',
          `${input.side} ${input.quantity} ${input.symbol} executed @ ₹${execPrice}`,
        ),
        ...account.activities,
      ],
      analyticsEvents: [
        ...account.analyticsEvents,
        makeAnalytics('ORDER_SUBMITTED', input.symbol, order.id),
        makeAnalytics('ORDER_EXECUTED', input.symbol, order.id, {
          side: input.side,
          product: input.product,
          quantity: input.quantity,
        }),
      ],
      lastUpdated: now,
    },
  };
}

export function fillRemainingSimulatedOrder(
  orderId: string,
  account: AccountState,
  instrument: Instrument,
  tariff?: TariffConfig,
): AccountState {
  const target = account.orders.find((o) => o.id === orderId);
  if (!target || (target.status !== 'OPEN' && target.status !== 'PARTIALLY_FILLED')) {
    return account;
  }
  const now = new Date().toISOString();
  const remQty = target.remainingQuantity;
  if (remQty <= 0) return account;

  const execPrice = instrument.price.toFixed(2);
  const fillCharges = calculateChargesAndMargin({
    side: target.side,
    product: target.product,
    quantity: remQty,
    executionPrice: execPrice,
    tariff,
  });

  const execution: OrderExecution = {
    id: makeId('exe'),
    orderId: target.id,
    quantity: remQty,
    price: execPrice,
    charges: fillCharges,
    timestamp: now,
  };

  const updatedAvg =
    target.filledQuantity > 0 && target.averagePrice
      ? calculateWeightedAveragePrice(target.filledQuantity, target.averagePrice, remQty, execPrice)
      : execPrice;

  const combinedTotalCharges = target.actualCharges
    ? round2(toDecimal(target.actualCharges.totalCharges).plus(toDecimal(fillCharges.totalCharges))).toFixed(2)
    : fillCharges.totalCharges;

  let nextOrder = transitionOrderRecord(
    target,
    'EXECUTED',
    `Remaining ${remQty} shares filled at ₹${execPrice}`,
    { filledQuantity: target.quantity, price: execPrice },
  );
  nextOrder = {
    ...nextOrder,
    filledQuantity: target.quantity,
    remainingQuantity: 0,
    averagePrice: updatedAvg,
    executions: [...target.executions, execution],
    actualCharges: {
      ...fillCharges,
      totalCharges: combinedTotalCharges,
    },
  };

  const updatedPortfolio = applyFillToPortfolio(account, nextOrder, remQty, execPrice, fillCharges);

  return {
    ...account,
    ...updatedPortfolio,
    orders: account.orders.map((o) => (o.id === orderId ? nextOrder : o)),
    notifications: [
      makeNotification(
        'EXECUTION',
        `${target.symbol} order completed`,
        `Remaining ${remQty} shares executed @ ₹${execPrice}. Average fill price ₹${updatedAvg}.`,
        target.id,
        target.symbol,
      ),
      ...account.notifications,
    ],
    activities: [
      makeActivity('ORDER', `Completed remaining ${remQty} ${target.symbol} @ ₹${execPrice}`),
      ...account.activities,
    ],
    analyticsEvents: [
      ...account.analyticsEvents,
      makeAnalytics('ORDER_EXECUTED', target.symbol, target.id),
    ],
    lastUpdated: now,
  };
}

export function cancelSimulatedOrder(
  orderId: string,
  account: AccountState,
  tariff?: TariffConfig,
): { cancelled: boolean; nextAccountState: AccountState; error?: string } {
  const target = account.orders.find((o) => o.id === orderId);
  if (!target) {
    return { cancelled: false, nextAccountState: account, error: 'Order not found' };
  }
  if (!isCancellableOrder(target.status)) {
    return {
      cancelled: false,
      nextAccountState: account,
      error: `Order cannot be cancelled in ${target.status} state`,
    };
  }

  const now = new Date().toISOString();
  const nextOrder = transitionOrderRecord(
    target,
    'CANCELLED',
    target.filledQuantity > 0
      ? `Cancelled remaining ${target.remainingQuantity} shares by user; ${target.filledQuantity} filled shares preserved`
      : 'Cancelled by user before execution',
    { remainingCancelled: target.remainingQuantity },
  );

  // Release blocked margin only for remaining unfilled quantity
  let avail = toDecimal(account.availableFunds);
  let blocked = toDecimal(account.blockedMargin);
  if (
    target.remainingQuantity > 0 &&
    (target.side === 'BUY' || target.product === 'INTRADAY')
  ) {
    const refPrice = target.limitPrice ?? target.triggerPrice ?? target.averagePrice ?? '0';
    if (Number(refPrice) > 0) {
      const remBreakdown = calculateChargesAndMargin({
        side: target.side,
        product: target.product,
        quantity: target.remainingQuantity,
        executionPrice: refPrice,
        tariff,
      });
      const release = Decimal.min(blocked, toDecimal(remBreakdown.totalEstimatedCashRequired));
      blocked = blocked.minus(release);
      avail = avail.plus(release);
    }
  }

  return {
    cancelled: true,
    nextAccountState: {
      ...account,
      availableFunds: round2(avail).toFixed(2),
      blockedMargin: round2(blocked).toFixed(2),
      orders: account.orders.map((o) => (o.id === orderId ? nextOrder : o)),
      notifications: [
        makeNotification(
          'ORDER',
          `${target.symbol} order cancelled`,
          target.filledQuantity > 0
            ? `Cancelled remaining ${target.remainingQuantity} shares. ${target.filledQuantity} executed shares remain in your portfolio.`
            : `${target.side} ${target.quantity} ${target.symbol} order cancelled; reserved funds released.`,
          target.id,
          target.symbol,
        ),
        ...account.notifications,
      ],
      activities: [
        makeActivity('ORDER', `Cancelled ${target.symbol} (${target.remainingQuantity} remaining)`),
        ...account.activities,
      ],
      analyticsEvents: [
        ...account.analyticsEvents,
        makeAnalytics('ORDER_CANCELLED', target.symbol, target.id),
      ],
      lastUpdated: now,
    },
  };
}
