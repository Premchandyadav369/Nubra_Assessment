import { beforeAll, describe, expect, it } from 'vitest';
import {
  cancelSimulatedOrder,
  fillRemainingSimulatedOrder,
  submitSimulatedOrder,
} from '@/domain/executionSimulator';
import { IllegalStateTransitionError, transitionOrderRecord } from '@/domain/orderStateMachine';
import { DemoMarketProvider } from '@/services/marketDataProvider';
import { createInitialAccountState } from '@/stores/useTradingStore';
import type { Instrument } from '@/types/trading';

const provider = new DemoMarketProvider();
let reliance: Instrument;
let itc: Instrument;

beforeAll(async () => {
  reliance = (await provider.getInstrument('RELIANCE'))!;
  itc = (await provider.getInstrument('ITC'))!;
});

describe('Order Lifecycle, State Machine & Execution Simulator', () => {
  it('Journey 1: Successful Market BUY updates cash, holdings, events, and notifications', () => {
    const account = createInitialAccountState('demo_user', true);
    const outcome = submitSimulatedOrder(
      {
        symbol: 'RELIANCE',
        side: 'BUY',
        product: 'DELIVERY',
        orderType: 'MARKET',
        quantity: 5,
        idempotencyKey: 'key-j1',
      },
      account,
      reliance,
      'OPEN',
    );

    expect(outcome.accepted).toBe(true);
    expect(outcome.order.status).toBe('EXECUTED');
    expect(outcome.order.filledQuantity).toBe(5);
    expect(outcome.order.events.map((e) => e.toStatus)).toEqual([
      'DRAFT',
      'VALIDATED',
      'SUBMITTED',
      'OPEN',
      'EXECUTED',
    ]);
    const h = outcome.nextAccountState.holdings.find((x) => x.symbol === 'RELIANCE');
    expect(h?.quantity).toBe(5);
    expect(Number(outcome.nextAccountState.availableFunds)).toBeLessThan(100000);
  });

  it('Journey 2: Insufficient funds is blocked deterministically without altering cash', () => {
    const account = createInitialAccountState('demo_user', true);
    const outcome = submitSimulatedOrder(
      {
        symbol: 'RELIANCE',
        side: 'BUY',
        product: 'DELIVERY',
        orderType: 'MARKET',
        quantity: 500, // ~₹6,63,000 > ₹1,00,000
        idempotencyKey: 'key-j2',
      },
      account,
      reliance,
      'OPEN',
    );

    expect(outcome.accepted).toBe(false);
    expect(outcome.order.status).toBe('REJECTED');
    expect(outcome.order.rejectionCode).toBe('INSUFFICIENT_FUNDS');
    expect(outcome.nextAccountState.availableFunds).toBe('100000.00');
    expect(outcome.nextAccountState.holdings.find((x) => x.symbol === 'RELIANCE')).toBeUndefined();
  });

  it('Journey 3: Open limit order reserves margin and cancellation releases it cleanly', () => {
    const account = {
      ...createInitialAccountState('demo_user', true),
      demoScenario: 'OPEN_LIMIT' as const,
    };

    const submit = submitSimulatedOrder(
      {
        symbol: 'RELIANCE',
        side: 'BUY',
        product: 'DELIVERY',
        orderType: 'LIMIT',
        quantity: 4,
        limitPrice: '1300.00',
        idempotencyKey: 'key-j3',
      },
      account,
      reliance,
      'OPEN',
    );

    expect(submit.accepted).toBe(true);
    expect(submit.order.status).toBe('OPEN');
    expect(Number(submit.nextAccountState.blockedMargin)).toBeGreaterThan(5000);
    expect(Number(submit.nextAccountState.availableFunds)).toBeLessThan(95000);

    const cancel = cancelSimulatedOrder(submit.order.id, submit.nextAccountState);
    expect(cancel.cancelled).toBe(true);
    expect(cancel.nextAccountState.blockedMargin).toBe('0.00');
    expect(cancel.nextAccountState.availableFunds).toBe('100000.00');
    expect(cancel.nextAccountState.orders[0].status).toBe('CANCELLED');
  });

  it('Journey 4: Partial execution updates holdings strictly for filled qty and preserves history on cancel', () => {
    const account = {
      ...createInitialAccountState('demo_user', true),
      demoScenario: 'PARTIAL_EXECUTION' as const,
    };

    const submit = submitSimulatedOrder(
      {
        symbol: 'RELIANCE',
        side: 'BUY',
        product: 'DELIVERY',
        orderType: 'MARKET',
        quantity: 10,
        idempotencyKey: 'key-j4',
      },
      account,
      reliance,
      'OPEN',
    );

    expect(submit.accepted).toBe(true);
    expect(submit.order.status).toBe('PARTIALLY_FILLED');
    expect(submit.order.filledQuantity).toBe(4);
    expect(submit.order.remainingQuantity).toBe(6);
    expect(
      submit.nextAccountState.holdings.find((h) => h.symbol === 'RELIANCE')?.quantity,
    ).toBe(4);

    // Cancel remainder -> 4 shares stay, unused blocked margin released
    const cancel = cancelSimulatedOrder(submit.order.id, submit.nextAccountState);
    expect(cancel.cancelled).toBe(true);
    expect(cancel.nextAccountState.blockedMargin).toBe('0.00');
    expect(
      cancel.nextAccountState.holdings.find((h) => h.symbol === 'RELIANCE')?.quantity,
    ).toBe(4);
    expect(cancel.nextAccountState.orders[0].filledQuantity).toBe(4);

    // Alternatively, complete remaining fill from partial state
    const completed = fillRemainingSimulatedOrder(
      submit.order.id,
      submit.nextAccountState,
      reliance,
    );
    expect(completed.orders[0].status).toBe('EXECUTED');
    expect(completed.holdings.find((h) => h.symbol === 'RELIANCE')?.quantity).toBe(10);
  });

  it('Journey 5: Rejected order scenario produces meaningful rejection & recovery guidance', () => {
    const account = {
      ...createInitialAccountState('demo_user', true),
      demoScenario: 'REJECTED_ORDER' as const,
    };

    const submit = submitSimulatedOrder(
      {
        symbol: 'RELIANCE',
        side: 'BUY',
        product: 'DELIVERY',
        orderType: 'MARKET',
        quantity: 2,
        idempotencyKey: 'key-j5',
      },
      account,
      reliance,
      'OPEN',
    );

    expect(submit.accepted).toBe(false);
    expect(submit.order.status).toBe('REJECTED');
    expect(submit.order.rejectionReason).toBeTruthy();
    expect(submit.order.recoveryGuidance).toBeTruthy();
  });

  it('Journey 6: Successful Delivery SELL reduces holdings and credits cash + realized P&L', () => {
    const account = createInitialAccountState('demo_user', true); // starts with 10 ITC @ 468
    const outcome = submitSimulatedOrder(
      {
        symbol: 'ITC',
        side: 'SELL',
        product: 'DELIVERY',
        orderType: 'MARKET',
        quantity: 5,
        idempotencyKey: 'key-j6',
      },
      account,
      itc,
      'OPEN',
    );

    expect(outcome.accepted).toBe(true);
    expect(outcome.order.status).toBe('EXECUTED');
    expect(outcome.nextAccountState.holdings.find((h) => h.symbol === 'ITC')?.quantity).toBe(5);
    expect(Number(outcome.nextAccountState.availableFunds)).toBeGreaterThan(100000);
    expect(Number(outcome.nextAccountState.realizedPnl)).not.toBe(0);
  });

  it('prevents duplicate order submission via idempotency key and illegal transitions', () => {
    const account = createInitialAccountState('demo_user', true);
    const first = submitSimulatedOrder(
      {
        symbol: 'RELIANCE',
        side: 'BUY',
        product: 'DELIVERY',
        orderType: 'MARKET',
        quantity: 1,
        idempotencyKey: 'dup-key-1',
      },
      account,
      reliance,
      'OPEN',
    );

    const second = submitSimulatedOrder(
      {
        symbol: 'RELIANCE',
        side: 'BUY',
        product: 'DELIVERY',
        orderType: 'MARKET',
        quantity: 1,
        idempotencyKey: 'dup-key-1',
      },
      first.nextAccountState,
      reliance,
      'OPEN',
    );

    expect(second.accepted).toBe(false);
    expect(second.nextAccountState.orders.length).toBe(1);
    expect(
      second.nextAccountState.analyticsEvents.some(
        (e) => e.eventType === 'DUPLICATE_ORDER_PREVENTED',
      ),
    ).toBe(true);

    expect(() =>
      transitionOrderRecord(first.order, 'CANCELLED', 'Should fail from EXECUTED'),
    ).toThrow(IllegalStateTransitionError);
  });

  it('generates strictly positive market depth levels across all equities', async () => {
    const snap = await provider.getMarketSnapshot();
    for (const inst of snap.filter((i) => !i.isIndex)) {
      const depth = await provider.getMarketDepth(inst.symbol);
      expect(depth).toBeDefined();
      expect(depth!.totalBidQty).toBeGreaterThan(0);
      expect(depth!.totalAskQty).toBeGreaterThan(0);
      for (const b of depth!.bids) {
        expect(b.quantity).toBeGreaterThan(0);
        expect(b.orders).toBeGreaterThan(0);
      }
      for (const a of depth!.asks) {
        expect(a.quantity).toBeGreaterThan(0);
        expect(a.orders).toBeGreaterThan(0);
      }
    }
  });
});
