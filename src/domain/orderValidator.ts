import { calculateChargesAndMargin, toDecimal } from '@/domain/financialEngine';
import type {
  DemoScenario,
  HoldingRecord,
  Instrument,
  MarketStatusState,
  OrderInput,
  OrderRecord,
  TariffConfig,
  ValidationIssue,
  ValidationResult,
} from '@/types/trading';

export interface ValidationContext {
  instrument?: Instrument;
  marketStatus: MarketStatusState;
  availableFunds: string;
  holdings: HoldingRecord[];
  openOrders: OrderRecord[];
  existingIdempotencyKeys: Set<string>;
  scenario: DemoScenario;
  tariff?: TariffConfig;
}

function isTickAligned(price: number, tickSize: number): boolean {
  const scaled = Math.round(price / tickSize);
  return Math.abs(scaled * tickSize - price) < 1e-6;
}

export function getEffectiveOrderPrice(input: OrderInput, instrument: Instrument): string {
  if (input.orderType === 'MARKET') {
    return instrument.price.toFixed(2);
  }
  if (input.orderType === 'SL_MARKET') {
    const trig = Number(input.triggerPrice || 0);
    return trig > 0 ? trig.toFixed(2) : instrument.price.toFixed(2);
  }
  const lim = Number(input.limitPrice || 0);
  return lim > 0 ? lim.toFixed(2) : instrument.price.toFixed(2);
}

/**
 * Authoritative deterministic pre-trade validation & risk checks.
 * Never delegates validation authority to AI/intelligence layers.
 */
export function validateOrder(input: OrderInput, ctx: ValidationContext): ValidationResult {
  const issues: ValidationIssue[] = [];

  // 1. Duplicate idempotency protection
  if (ctx.existingIdempotencyKeys.has(input.idempotencyKey)) {
    issues.push({
      field: 'general',
      code: 'DUPLICATE_SUBMISSION',
      message: 'This order request was already submitted (duplicate blocked).',
      beginnerExplanation:
        'To protect you from accidentally buying or selling twice if you double-click, Nubra blocks identical repeat requests.',
      recoverySuggestion: 'Check your Orders tab or adjust quantity to place a new order.',
      severity: 'error',
    });
  }

  // 2. Instrument existence & tradability
  const inst = ctx.instrument;
  if (!inst) {
    issues.push({
      field: 'general',
      code: 'INSTRUMENT_NOT_FOUND',
      message: `Instrument "${input.symbol}" was not found.`,
      beginnerExplanation: 'We could not find this stock symbol in our simulated exchange list.',
      recoverySuggestion: 'Search for a valid NSE equity from the Markets page.',
      severity: 'error',
    });
    return {
      valid: false,
      issues,
      checklist: [
        { id: 'instrument', label: 'Valid tradable stock', passed: false, detail: 'Instrument not found' },
      ],
    };
  }

  if (inst.isIndex) {
    issues.push({
      field: 'general',
      code: 'INDEX_NOT_TRADABLE',
      message: `${inst.symbol} is a market index and cannot be traded directly as equity.`,
      beginnerExplanation: 'Indices like NIFTY 50 track a basket of stocks, so you cannot buy shares of the index directly here.',
      recoverySuggestion: 'Select an individual equity stock such as RELIANCE or TCS.',
      severity: 'error',
    });
  }

  // 3. Market status check
  const marketClosed = ctx.marketStatus === 'CLOSED' || ctx.scenario === 'MARKET_CLOSED';
  if (marketClosed && input.orderType === 'MARKET') {
    issues.push({
      field: 'market',
      code: 'MARKET_CLOSED',
      message: 'Market is currently closed for instant Market orders.',
      beginnerExplanation:
        'Market orders need live buyers and sellers right now. When the exchange is closed, Market orders cannot execute immediately.',
      recoverySuggestion:
        'Switch to a Limit order to set your target price, or switch the Demo Scenario to Normal Market.',
      severity: 'error',
    });
  } else if (marketClosed) {
    issues.push({
      field: 'market',
      code: 'MARKET_CLOSED_INFO',
      message: 'Exchange is currently closed — order will be queued or rejected by simulator.',
      beginnerExplanation:
        'Because the simulated market session is closed, orders cannot fill right away.',
      recoverySuggestion: 'Switch Demo Scenario back to Normal Market to test live execution.',
      severity: 'warning',
    });
  }

  // 4. Quantity validation
  const qtyValid = Number.isInteger(input.quantity) && input.quantity > 0 && input.quantity <= 100000;
  if (!Number.isInteger(input.quantity) || input.quantity <= 0) {
    issues.push({
      field: 'quantity',
      code: 'INVALID_QUANTITY',
      message: 'Quantity must be a whole number of at least 1 share.',
      beginnerExplanation: 'You must enter at least 1 whole share to place an equity order.',
      recoverySuggestion: 'Enter a positive integer such as 1, 5, or 10.',
      severity: 'error',
    });
  } else if (input.quantity > 100000) {
    issues.push({
      field: 'quantity',
      code: 'QTY_LIMIT_EXCEEDED',
      message: 'Quantity exceeds simulated single-order limit of 1,00,000 shares.',
      beginnerExplanation: 'Exchanges cap single order sizes to prevent fat-finger mistakes.',
      recoverySuggestion: 'Split your order into smaller quantities below 1,00,000.',
      severity: 'error',
    });
  }

  // 5. Price checks based on OrderType
  let priceCheckPassed = true;
  const limitNum = Number(input.limitPrice ?? '');
  const triggerNum = Number(input.triggerPrice ?? '');

  if (input.orderType === 'LIMIT' || input.orderType === 'SL_LIMIT') {
    if (!input.limitPrice || !Number.isFinite(limitNum) || limitNum <= 0) {
      priceCheckPassed = false;
      issues.push({
        field: 'limitPrice',
        code: 'INVALID_LIMIT_PRICE',
        message: 'Enter a valid Limit Price greater than ₹0.',
        beginnerExplanation:
          'A Limit order lets you pick the exact maximum price you will pay (BUY) or minimum price you will accept (SELL).',
        recoverySuggestion: `Try a price near the current price of ₹${inst.price.toFixed(2)}.`,
        severity: 'error',
      });
    } else {
      if (!isTickAligned(limitNum, inst.tickSize)) {
        priceCheckPassed = false;
        issues.push({
          field: 'limitPrice',
          code: 'INVALID_TICK_SIZE',
          message: `Limit price must be a multiple of ₹${inst.tickSize.toFixed(2)} tick size.`,
          beginnerExplanation: 'Stock prices move in fixed steps (usually ₹0.05).',
          recoverySuggestion: `Round your price to the nearest ₹${inst.tickSize.toFixed(2)}.`,
          severity: 'error',
        });
      }
      if (limitNum < inst.lowerCircuit || limitNum > inst.upperCircuit) {
        priceCheckPassed = false;
        issues.push({
          field: 'limitPrice',
          code: 'OUTSIDE_CIRCUIT_BAND',
          message: `Limit price ₹${limitNum.toFixed(2)} is outside exchange circuit limits (₹${inst.lowerCircuit.toFixed(2)} – ₹${inst.upperCircuit.toFixed(2)}).`,
          beginnerExplanation:
            'Exchanges set daily upper and lower price bands (circuit limits) to stop extreme price swings.',
          recoverySuggestion: `Set Limit Price between ₹${inst.lowerCircuit.toFixed(2)} and ₹${inst.upperCircuit.toFixed(2)}.`,
          severity: 'error',
        });
      }
    }
  }

  if (input.orderType === 'SL_LIMIT' || input.orderType === 'SL_MARKET') {
    if (!input.triggerPrice || !Number.isFinite(triggerNum) || triggerNum <= 0) {
      priceCheckPassed = false;
      issues.push({
        field: 'triggerPrice',
        code: 'INVALID_TRIGGER_PRICE',
        message: 'Enter a valid Stop-Loss Trigger Price greater than ₹0.',
        beginnerExplanation:
          'A Trigger Price is the tripwire price that activates your Stop-Loss order in the market.',
        recoverySuggestion:
          input.side === 'SELL'
            ? `For a protective SELL stop-loss, set trigger below ₹${inst.price.toFixed(2)}.`
            : `For a BUY stop-loss, set trigger above ₹${inst.price.toFixed(2)}.`,
        severity: 'error',
      });
    } else {
      if (triggerNum < inst.lowerCircuit || triggerNum > inst.upperCircuit) {
        priceCheckPassed = false;
        issues.push({
          field: 'triggerPrice',
          code: 'TRIGGER_OUTSIDE_CIRCUIT',
          message: `Trigger price must stay within circuit limits (₹${inst.lowerCircuit.toFixed(2)} – ₹${inst.upperCircuit.toFixed(2)}).`,
          beginnerExplanation: 'Trigger price cannot exceed the stock’s daily permitted price band.',
          recoverySuggestion: `Enter a trigger within ₹${inst.lowerCircuit.toFixed(2)} – ₹${inst.upperCircuit.toFixed(2)}.`,
          severity: 'error',
        });
      }
      if (input.orderType === 'SL_LIMIT' && Number.isFinite(limitNum) && limitNum > 0) {
        if (input.side === 'BUY' && limitNum < triggerNum) {
          priceCheckPassed = false;
          issues.push({
            field: 'limitPrice',
            code: 'SL_BUY_LIMIT_BELOW_TRIGGER',
            message: 'For BUY SL-Limit, Limit Price must be ≥ Trigger Price.',
            beginnerExplanation:
              'When your BUY stop triggers on a rising price, your max willing price (Limit) must be at or above the trigger so it can fill.',
            recoverySuggestion: `Set Limit Price ≥ ₹${triggerNum.toFixed(2)}.`,
            severity: 'error',
          });
        }
        if (input.side === 'SELL' && limitNum > triggerNum) {
          priceCheckPassed = false;
          issues.push({
            field: 'limitPrice',
            code: 'SL_SELL_LIMIT_ABOVE_TRIGGER',
            message: 'For SELL SL-Limit, Limit Price must be ≤ Trigger Price.',
            beginnerExplanation:
              'When your SELL stop triggers on a falling price, your minimum acceptable price (Limit) must be at or below the trigger.',
            recoverySuggestion: `Set Limit Price ≤ ₹${triggerNum.toFixed(2)}.`,
            severity: 'error',
          });
        }
      }
    }
  }

  // 6. Holdings / Sell availability check for Delivery SELL
  let holdingsOk = true;
  if (input.side === 'SELL' && input.product === 'DELIVERY') {
    const held = ctx.holdings.find((h) => h.symbol === inst.symbol)?.quantity ?? 0;
    const pendingSellQty = ctx.openOrders
      .filter(
        (o) =>
          o.symbol === inst.symbol &&
          o.side === 'SELL' &&
          o.product === 'DELIVERY' &&
          (o.status === 'OPEN' || o.status === 'PARTIALLY_FILLED' || o.status === 'SUBMITTED'),
      )
      .reduce((acc, o) => acc + o.remainingQuantity, 0);

    const availableToSell = Math.max(0, held - pendingSellQty);
    if (input.quantity > availableToSell) {
      holdingsOk = false;
      issues.push({
        field: 'holdings',
        code: 'INSUFFICIENT_HOLDINGS',
        message: `You hold ${availableToSell} sellable shares of ${inst.symbol}, but tried to sell ${input.quantity}.`,
        beginnerExplanation:
          'Delivery SELL orders require you to already own the shares in your Holdings. (For same-day short selling, Intraday product is used.)',
        recoverySuggestion:
          availableToSell > 0
            ? `Reduce quantity to ${availableToSell} shares, or switch product to Intraday.`
            : `Buy ${inst.symbol} first, or switch to Intraday to simulate a short sell.`,
        severity: 'error',
      });
    }
  }

  // 7. Available funds / margin check
  let fundsOk = true;
  const effectivePrice = getEffectiveOrderPrice(input, inst);
  const availDecimal = toDecimal(ctx.availableFunds);

  if (qtyValid && Number(effectivePrice) > 0) {
    const breakdown = calculateChargesAndMargin({
      side: input.side,
      product: input.product,
      quantity: input.quantity,
      executionPrice: effectivePrice,
      tariff: ctx.tariff,
    });

    const required = toDecimal(breakdown.totalEstimatedCashRequired);
    // In INSUFFICIENT_FUNDS scenario, simulate tight margin threshold if funds would otherwise pass
    const simulatedShortfall = ctx.scenario === 'INSUFFICIENT_FUNDS' && input.side === 'BUY';

    if (required.gt(availDecimal) || simulatedShortfall) {
      fundsOk = false;
      const shortfall = simulatedShortfall && required.lte(availDecimal)
        ? required.mul('0.25').toDecimalPlaces(2)
        : required.minus(availDecimal);

      const maxAffordableShares = Math.floor(
        availDecimal
          .div(
            toDecimal(effectivePrice).mul(
              input.product === 'INTRADAY' ? '0.201' : '1.002',
            ),
          )
          .toNumber(),
      );

      issues.push({
        field: 'funds',
        code: 'INSUFFICIENT_FUNDS',
        message: simulatedShortfall
          ? `Demo Insufficient Funds check: Margin shortfall of ₹${shortfall.toFixed(2)} for this order.`
          : `Insufficient funds: Need ₹${required.toFixed(2)} (incl. est. charges), available ₹${availDecimal.toFixed(2)}.`,
        beginnerExplanation:
          'Your cash balance is lower than the order value plus illustrative charges. Nubra checks this before sending the order so it does not fail unexpectedly.',
        recoverySuggestion:
          ctx.scenario === 'INSUFFICIENT_FUNDS'
            ? 'Reduce quantity, switch to Intraday (20% margin), or switch Demo Scenario to Normal Market.'
            : maxAffordableShares >= 1
              ? `Reduce quantity to ${maxAffordableShares} share${maxAffordableShares === 1 ? '' : 's'}, or switch to Intraday if appropriate.`
              : 'Top up demo funds via Demo Controls or pick a lower-priced stock.',
        severity: 'error',
      });
    }
  }

  const hasError = issues.some((i) => i.severity === 'error');

  return {
    valid: !hasError,
    issues,
    checklist: [
      {
        id: 'instrument',
        label: 'Session & stock',
        passed: !inst.isIndex && !(marketClosed && input.orderType === 'MARKET'),
        detail: marketClosed ? 'Closed (Demo)' : `${inst.exchange} open`,
      },
      {
        id: 'quantity',
        label: 'Share quantity',
        passed: qtyValid,
        detail: qtyValid ? `${input.quantity} ${input.quantity === 1 ? 'share' : 'shares'}` : 'Enter ≥ 1',
      },
      {
        id: 'price',
        label: 'Price & circuit',
        passed: priceCheckPassed,
        detail:
          input.orderType === 'MARKET'
            ? `Mkt ₹${inst.price.toFixed(2)}`
            : `₹${inst.lowerCircuit.toFixed(0)}–₹${inst.upperCircuit.toFixed(0)}`,
      },
      {
        id: 'capacity',
        label: input.side === 'BUY' ? 'Funds & margin' : 'Holdings / margin',
        passed: input.side === 'BUY' ? fundsOk : holdingsOk && fundsOk,
        detail:
          input.side === 'BUY'
            ? fundsOk
              ? `₹${availDecimal.toNumber().toLocaleString('en-IN', { maximumFractionDigits: 0 })} OK`
              : 'Shortfall'
            : holdingsOk
              ? 'Qty verified'
              : 'Exceeds held',
      },
    ],
  };
}
