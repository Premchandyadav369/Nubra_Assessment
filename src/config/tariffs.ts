import type { TariffConfig } from '@/types/trading';

/**
 * Clearly labelled illustrative demo tariff schedule.
 * These are NOT Nubra's actual production brokerage rates and are configurable
 * for simulation transparency.
 */
export const ILLUSTRATIVE_DEMO_TARIFF: TariffConfig = {
  label: 'Illustrative Demo Tariff (Simulated)',
  deliveryBrokeragePct: '0',
  deliveryMaxBrokeragePerOrder: '0',
  intradayBrokeragePct: '0.0003', // 0.03%
  intradayMaxBrokeragePerOrder: '20', // ₹20 cap
  intradayMarginPct: '0.20', // 20% upfront margin (5x illustrative intraday leverage)
  deliverySttPct: '0.001', // 0.1% on both buy & sell
  intradaySellSttPct: '0.00025', // 0.025% on sell side only
  exchangeTxnChargePct: '0.0000297', // 0.00297% illustrative NSE equity txn charge
  sebiTurnoverPct: '0.000001', // 0.0001% (₹10 per crore)
  deliveryBuyStampDutyPct: '0.00015', // 0.015% on buy side
  intradayBuyStampDutyPct: '0.00003', // 0.003% on buy side
  gstPct: '0.18', // 18% on brokerage + exchange txn + SEBI fee
};
