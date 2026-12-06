export type OrderSide = 'BUY' | 'SELL';
export type ProductType = 'DELIVERY' | 'INTRADAY';
export type OrderType = 'MARKET' | 'LIMIT' | 'SL_LIMIT' | 'SL_MARKET';

export type OrderStatus =
  | 'DRAFT'
  | 'VALIDATED'
  | 'SUBMITTED'
  | 'OPEN'
  | 'PARTIALLY_FILLED'
  | 'EXECUTED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'EXPIRED';

export type DemoScenario =
  | 'NORMAL'
  | 'INSTANT_SUCCESS'
  | 'INSUFFICIENT_FUNDS'
  | 'OPEN_LIMIT'
  | 'PARTIAL_EXECUTION'
  | 'REJECTED_ORDER'
  | 'MARKET_CLOSED';

export type MarketStatusState = 'OPEN' | 'CLOSED' | 'PRE_OPEN';
export type ExperienceMode = 'BEGINNER' | 'PRO';

export type InstrumentCategory =
  | 'LARGE_CAP'
  | 'IT'
  | 'BANKING'
  | 'ENERGY'
  | 'CONSUMER'
  | 'AUTO'
  | 'PHARMA'
  | 'INDEX';

export interface MarketDepthLevel {
  price: number;
  quantity: number;
  orders: number;
}

export interface MarketDepth {
  symbol: string;
  bids: MarketDepthLevel[];
  asks: MarketDepthLevel[];
  totalBidQty: number;
  totalAskQty: number;
  timestamp: string;
}

export interface HistoricalCandle {
  time: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Instrument {
  id: string;
  symbol: string;
  name: string;
  exchange: 'NSE' | 'BSE';
  isin: string;
  sector: string;
  category: InstrumentCategory;
  lotSize: number;
  tickSize: number;
  upperCircuit: number;
  lowerCircuit: number;
  marketCapCr: number;
  peRatio: number;
  week52High: number;
  week52Low: number;
  description: string;
  beginnerSummary: string;
  price: number;
  prevClose: number;
  open: number;
  high: number;
  low: number;
  vwap: number;
  volume: number;
  bid: number;
  ask: number;
  isIndex?: boolean;
}

export interface OrderInput {
  symbol: string;
  side: OrderSide;
  product: ProductType;
  orderType: OrderType;
  quantity: number;
  limitPrice?: string;
  triggerPrice?: string;
  idempotencyKey: string;
}

export interface TariffConfig {
  label: string;
  deliveryBrokeragePct: string;
  deliveryMaxBrokeragePerOrder: string;
  intradayBrokeragePct: string;
  intradayMaxBrokeragePerOrder: string;
  intradayMarginPct: string; // e.g. '0.20' = 5x leverage (20% margin)
  deliverySttPct: string;
  intradaySellSttPct: string;
  exchangeTxnChargePct: string;
  sebiTurnoverPct: string;
  deliveryBuyStampDutyPct: string;
  intradayBuyStampDutyPct: string;
  gstPct: string;
}

export interface ChargeBreakdown {
  orderValue: string;
  marginRequired: string;
  leverageMultiplier: string;
  brokerage: string;
  stt: string;
  exchangeTxnCharge: string;
  sebiTurnoverFee: string;
  stampDuty: string;
  gst: string;
  totalCharges: string;
  totalEstimatedCashRequired: string;
  netEstimatedProceeds: string;
  isIllustrative: true;
  tariffLabel: string;
}

export interface ValidationIssue {
  field?: 'quantity' | 'limitPrice' | 'triggerPrice' | 'funds' | 'market' | 'holdings' | 'orderType' | 'general';
  code: string;
  message: string;
  beginnerExplanation: string;
  recoverySuggestion: string;
  severity: 'error' | 'warning';
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
  checklist: {
    id: string;
    label: string;
    passed: boolean;
    detail: string;
  }[];
}

export interface OrderEvent {
  id: string;
  orderId: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  reason: string;
  timestamp: string;
  metadata?: Record<string, string | number>;
}

export interface OrderExecution {
  id: string;
  orderId: string;
  quantity: number;
  price: string;
  charges: ChargeBreakdown;
  timestamp: string;
}

export interface OrderRecord {
  id: string;
  userId: string;
  idempotencyKey: string;
  symbol: string;
  instrumentName: string;
  exchange: 'NSE' | 'BSE';
  side: OrderSide;
  product: ProductType;
  orderType: OrderType;
  quantity: number;
  filledQuantity: number;
  remainingQuantity: number;
  limitPrice?: string;
  triggerPrice?: string;
  averagePrice?: string;
  status: OrderStatus;
  estimatedCharges: ChargeBreakdown;
  actualCharges?: ChargeBreakdown;
  rejectionReason?: string;
  rejectionCode?: string;
  recoveryGuidance?: string;
  scenarioTag?: DemoScenario;
  createdAt: string;
  updatedAt: string;
  events: OrderEvent[];
  executions: OrderExecution[];
}

export interface PositionRecord {
  id: string;
  symbol: string;
  instrumentName: string;
  product: ProductType;
  side: 'LONG' | 'SHORT';
  quantity: number;
  averagePrice: string;
  realizedPnl: string;
  updatedAt: string;
}

export interface HoldingRecord {
  id: string;
  symbol: string;
  instrumentName: string;
  quantity: number;
  averagePrice: string;
  updatedAt: string;
}

export interface Watchlist {
  id: string;
  name: string;
  symbols: string[];
  isDefault?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  type: 'ORDER' | 'EXECUTION' | 'REJECTION' | 'WARNING' | 'PORTFOLIO';
  title: string;
  message: string;
  orderId?: string;
  symbol?: string;
  read: boolean;
  createdAt: string;
}

export interface ActivityRecord {
  id: string;
  category: 'ORDER' | 'PORTFOLIO' | 'WATCHLIST' | 'AUTH' | 'DEMO' | 'INTELLIGENCE';
  summary: string;
  detail?: string;
  timestamp: string;
}

export type FunnelStep =
  | 'DASHBOARD_VISIT'
  | 'INSTRUMENT_DISCOVERY'
  | 'STOCK_DETAIL_VIEW'
  | 'ORDER_TICKET_OPENED'
  | 'ORDER_VALIDATION_COMPLETED'
  | 'ORDER_PREVIEW_VIEWED'
  | 'ORDER_SUBMITTED'
  | 'ORDER_EXECUTED';

export interface AnalyticsEvent {
  id: string;
  eventType:
    | FunnelStep
    | 'VALIDATION_FAILED'
    | 'ORDER_REJECTED'
    | 'ORDER_PARTIALLY_FILLED'
    | 'ORDER_CANCELLED'
    | 'ORDER_RECOVERED'
    | 'DUPLICATE_ORDER_PREVENTED'
    | 'PRECISION_GUARD_PASS'
    | 'UNAUTHORIZED_ATTEMPT'
    | 'WATCHLIST_CREATED'
    | 'WATCHLIST_UPDATED'
    | 'INTELLIGENCE_USED'
    | 'INTELLIGENCE_FALLBACK';
  symbol?: string;
  orderId?: string;
  durationMs?: number;
  metadata?: Record<string, string | number | boolean>;
  timestamp: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  isDemo: boolean;
  experienceMode: ExperienceMode;
  createdAt: string;
}

export interface AccountState {
  userId: string;
  availableFunds: string;
  openingFunds: string;
  blockedMargin: string;
  realizedPnl: string;
  orders: OrderRecord[];
  positions: PositionRecord[];
  holdings: HoldingRecord[];
  watchlists: Watchlist[];
  notifications: NotificationRecord[];
  activities: ActivityRecord[];
  analyticsEvents: AnalyticsEvent[];
  completedGuidanceSteps: string[];
  demoScenario: DemoScenario;
  lastUpdated: string;
}

export interface IntelligenceMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode: ExperienceMode;
  source: 'deterministic' | 'server';
  latencyMs: number;
  timestamp: string;
  contextTag?: string;
}
