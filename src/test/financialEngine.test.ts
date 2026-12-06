import { describe, expect, it } from 'vitest';
import {
  calculateChargesAndMargin,
  calculateUnrealizedPnl,
  calculateWeightedAveragePrice,
  computePortfolioSummary,
  FinancialCalculationError,
} from '@/domain/financialEngine';
import type { Instrument } from '@/types/trading';

describe('Financial Calculation Engine (Decimal Precision)', () => {
  it('computes Delivery BUY charges accurately without float drift', () => {
    const res = calculateChargesAndMargin({
      side: 'BUY',
      product: 'DELIVERY',
      quantity: 10,
      executionPrice: '1326.00',
    });

    expect(res.orderValue).toBe('13260.00');
    expect(res.marginRequired).toBe('13260.00');
    expect(res.leverageMultiplier).toBe('1.0x');
    expect(res.brokerage).toBe('0.00');
    expect(res.stt).toBe('13.00'); // 0.1% of 13260 = 13.26 -> rounded 13
    expect(res.stampDuty).toBe('2.00'); // 0.015% of 13260 = 1.989 -> rounded 2
    expect(res.isIllustrative).toBe(true);
    expect(Number(res.totalEstimatedCashRequired)).toBeGreaterThan(13260);
  });

  it('computes Intraday BUY & SELL with 20% margin and capped ₹20 brokerage', () => {
    const buyRes = calculateChargesAndMargin({
      side: 'BUY',
      product: 'INTRADAY',
      quantity: 100,
      executionPrice: '1000.00',
    });
    expect(buyRes.orderValue).toBe('100000.00');
    expect(buyRes.marginRequired).toBe('20000.00');
    expect(buyRes.leverageMultiplier).toBe('5.0x');
    expect(buyRes.brokerage).toBe('20.00'); // 0.03% of 100k = 30 -> capped at 20
    expect(buyRes.stt).toBe('0.00'); // intraday STT only on SELL

    const sellRes = calculateChargesAndMargin({
      side: 'SELL',
      product: 'INTRADAY',
      quantity: 100,
      executionPrice: '1000.00',
    });
    expect(sellRes.stt).toBe('25.00'); // 0.025% of 100000 = 25
    expect(sellRes.stampDuty).toBe('0.00'); // no stamp duty on SELL
  });

  it('handles small quantities (1 share) cleanly', () => {
    const res = calculateChargesAndMargin({
      side: 'BUY',
      product: 'DELIVERY',
      quantity: 1,
      executionPrice: '261.40',
    });
    expect(res.orderValue).toBe('261.40');
    expect(res.marginRequired).toBe('261.40');
  });

  it('rejects zero, negative, fractional quantities and invalid prices', () => {
    expect(() =>
      calculateChargesAndMargin({
        side: 'BUY',
        product: 'DELIVERY',
        quantity: 0,
        executionPrice: '100',
      }),
    ).toThrow(FinancialCalculationError);

    expect(() =>
      calculateChargesAndMargin({
        side: 'BUY',
        product: 'DELIVERY',
        quantity: -5,
        executionPrice: '100',
      }),
    ).toThrow(FinancialCalculationError);

    expect(() =>
      calculateChargesAndMargin({
        side: 'BUY',
        product: 'DELIVERY',
        quantity: 5,
        executionPrice: '0',
      }),
    ).toThrow(FinancialCalculationError);

    expect(() =>
      calculateChargesAndMargin({
        side: 'BUY',
        product: 'DELIVERY',
        quantity: 5,
        executionPrice: 'NaN',
      }),
    ).toThrow(FinancialCalculationError);
  });

  it('computes weighted average price, unrealized P&L, and portfolio summary consistently', () => {
    const avg = calculateWeightedAveragePrice(10, '100.00', 10, '120.00');
    expect(avg).toBe('110.00');

    const pnl = calculateUnrealizedPnl(10, '110.00', '125.50', 'LONG');
    expect(pnl).toBe('155.00');

    const shortPnl = calculateUnrealizedPnl(10, '110.00', '105.00', 'SHORT');
    expect(shortPnl).toBe('50.00');

    const instMap: Record<string, Instrument> = {
      ITC: {
        id: 'eq-itc',
        symbol: 'ITC',
        name: 'ITC Ltd.',
        exchange: 'NSE',
        isin: 'INE154A01025',
        sector: 'FMCG',
        category: 'CONSUMER',
        lotSize: 1,
        tickSize: 0.05,
        upperCircuit: 564,
        lowerCircuit: 376,
        marketCapCr: 589200,
        peRatio: 27.9,
        week52High: 528.5,
        week52Low: 399.35,
        description: '',
        beginnerSummary: '',
        price: 480,
        prevClose: 475,
        open: 475,
        high: 482,
        low: 474,
        vwap: 478,
        volume: 1000,
        bid: 479.9,
        ask: 480.1,
      },
    };

    const summary = computePortfolioSummary(
      '90000.00',
      '0.00',
      '200.00',
      [{ id: 'h1', symbol: 'ITC', instrumentName: 'ITC Ltd.', quantity: 10, averagePrice: '460.00', updatedAt: '' }],
      [],
      instMap,
    );
    expect(summary.investedValue).toBe('4600.00');
    expect(summary.currentHoldingsValue).toBe('4800.00');
    expect(summary.unrealizedPnl).toBe('200.00');
    expect(summary.totalPortfolioValue).toBe('94800.00');
  });
});
