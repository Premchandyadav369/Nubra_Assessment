import { useState } from 'react';
import { Cpu } from 'lucide-react';
import { SimulatedBadge } from '@/components/common/StatusBadge';

interface ArchView {
  id: string;
  title: string;
  nodes: { name: string; role: string; tag: 'Deterministic' | 'Simulated' | 'Model-Assisted' | 'Storage' }[];
  details: {
    component: string;
    responsibility: string;
    inputs: string;
    outputs: string;
    dependencies: string;
    mode: 'Deterministic' | 'Model-Assisted (Fallback Deterministic)';
    integration: 'Simulated Local / Configurable External';
    failureHandling: string;
  }[];
}

const ARCH_VIEWS: ArchView[] = [
  {
    id: 'system',
    title: '1. System Architecture',
    nodes: [
      { name: 'React + Vite SPA', role: 'Terminal UI, Charts, Order Ticket', tag: 'Deterministic' },
      { name: 'Domain Engines (TS)', role: 'Decimal.js Math, Validator, State Machine', tag: 'Deterministic' },
      { name: 'Zustand + Local / Supabase', role: 'Isolated Per-User Persistence & RLS', tag: 'Storage' },
      { name: 'Nubra Intelligence', role: 'Read-only Explanations + Fallbacks', tag: 'Model-Assisted' },
    ],
    details: [
      {
        component: 'src/domain/financialEngine.ts',
        responsibility: 'Decimal-precision margin, brokerage, statutory tax, and P&L math',
        inputs: 'Side, product, quantity, executionPrice, tariffConfig',
        outputs: 'ChargeBreakdown & PortfolioSummary (fixed 2dp strings)',
        dependencies: 'decimal.js, src/config/tariffs.ts',
        mode: 'Deterministic',
        integration: 'Simulated Local / Configurable External',
        failureHandling: 'Throws FinancialCalculationError on non-finite, zero, or negative inputs',
      },
    ],
  },
  {
    id: 'frontend-backend',
    title: '2. Frontend & Backend Interaction',
    nodes: [
      { name: 'OrderTicket UI', role: 'Collects OrderInput + Idempotency Key', tag: 'Deterministic' },
      { name: 'Supabase Edge / Store', role: 'Authorizes User + Validates Order', tag: 'Deterministic' },
      { name: 'PostgreSQL / RLS', role: 'Atomic Orders, Executions, Audit Logs', tag: 'Storage' },
    ],
    details: [
      {
        component: 'supabase/functions/create-order',
        responsibility: 'Authenticates JWT, checks idempotency_key, persists validated order',
        inputs: 'Authorization Bearer JWT, OrderInput JSON',
        outputs: '201 OrderRecord or 200 idempotent replay',
        dependencies: 'Supabase Auth, public.orders table',
        mode: 'Deterministic',
        integration: 'Simulated Local / Configurable External',
        failureHandling: 'Rejects unauthenticated requests with 401; duplicate keys return existing order',
      },
    ],
  },
  {
    id: 'market-data',
    title: '3. Market Data Pipeline',
    nodes: [
      { name: 'MarketDataProvider', role: 'Unified interface for quotes & depth', tag: 'Deterministic' },
      { name: 'DemoMarketProvider', role: 'Deterministic 18 equities + 4 indices', tag: 'Simulated' },
      { name: 'TanStack Query Hooks', role: 'Caching, loading & empty states', tag: 'Deterministic' },
    ],
    details: [
      {
        component: 'src/services/marketDataProvider.ts',
        responsibility: 'Provides searchable instruments, deterministic OHLCV candles, 5-level depth',
        inputs: 'Symbol, query, category, range',
        outputs: 'Instrument[], HistoricalCandle[], MarketDepth',
        dependencies: 'ExternalMarketProvider adapter interface',
        mode: 'Deterministic',
        integration: 'Simulated Local / Configurable External',
        failureHandling: 'ExternalMarketProvider falls back cleanly to DemoMarketProvider when unconfigured',
      },
    ],
  },
  {
    id: 'order-submission',
    title: '4. Order Submission Pipeline',
    nodes: [
      { name: 'Order Form + RHF', role: 'Side, Product, Type, Qty, Limit/Trigger', tag: 'Deterministic' },
      { name: 'Pre-Trade Checklist', role: 'Real-time validation + recovery tips', tag: 'Deterministic' },
      { name: 'Preview Modal', role: 'Explicit confirmation + idempotency key', tag: 'Deterministic' },
      { name: 'Execution Simulator', role: 'Atomic state transitions & fills', tag: 'Simulated' },
    ],
    details: [
      {
        component: 'src/components/trading/OrderTicket.tsx',
        responsibility: 'Guides beginner & pro users from inputs to explicit confirmation',
        inputs: 'User selections, Instrument, AccountState',
        outputs: 'SubmitOrderOutcome + analytics events',
        dependencies: 'orderValidator, financialEngine, useTradingStore',
        mode: 'Deterministic',
        integration: 'Simulated Local / Configurable External',
        failureHandling: 'Preserves all entered inputs on validation errors and surfaces recovery actions',
      },
    ],
  },
  {
    id: 'lifecycle',
    title: '5. Order Lifecycle State Machine',
    nodes: [
      { name: 'DRAFT → VALIDATED', role: 'Pre-trade risk & funds check', tag: 'Deterministic' },
      { name: 'SUBMITTED → OPEN', role: 'Resting in simulated book', tag: 'Simulated' },
      { name: 'PARTIALLY_FILLED', role: 'Partial fill preserves remainder', tag: 'Simulated' },
      { name: 'EXECUTED / TERMINAL', role: 'EXECUTED | REJECTED | CANCELLED | EXPIRED', tag: 'Deterministic' },
    ],
    details: [
      {
        component: 'src/domain/orderStateMachine.ts',
        responsibility: 'Enforces legal transitions and records immutable OrderEvents',
        inputs: 'OrderRecord, target OrderStatus, reason',
        outputs: 'Updated OrderRecord with appended OrderEvent',
        dependencies: 'ALLOWED_ORDER_TRANSITIONS map',
        mode: 'Deterministic',
        integration: 'Simulated Local / Configurable External',
        failureHandling: 'Throws IllegalStateTransitionError on forbidden state jumps',
      },
    ],
  },
  {
    id: 'risk-margin',
    title: '6. Risk & Margin Validation',
    nodes: [
      { name: 'Idempotency Check', role: 'Blocks duplicate submissions', tag: 'Deterministic' },
      { name: 'Circuit & Tick Check', role: 'Validates price bands & ₹0.05 tick', tag: 'Deterministic' },
      { name: 'Funds & Holdings Check', role: 'Checks availableFunds & sellable qty', tag: 'Deterministic' },
    ],
    details: [
      {
        component: 'src/domain/orderValidator.ts',
        responsibility: 'Authoritative pre-trade risk rules independent of any intelligence layer',
        inputs: 'OrderInput, ValidationContext',
        outputs: 'ValidationResult { valid, issues[], checklist[] }',
        dependencies: 'financialEngine',
        mode: 'Deterministic',
        integration: 'Simulated Local / Configurable External',
        failureHandling: 'Returns structured beginnerExplanation and recoverySuggestion per issue',
      },
    ],
  },
  {
    id: 'execution-sim',
    title: '7. Execution Simulation',
    nodes: [
      { name: 'DemoScenario Router', role: 'NORMAL, PARTIAL, REJECTED, CLOSED, etc.', tag: 'Simulated' },
      { name: 'OrderExecution Writer', role: 'Creates fill records & actualCharges', tag: 'Simulated' },
      { name: 'Margin Reservation', role: 'Reserves/releases blockedMargin cleanly', tag: 'Deterministic' },
    ],
    details: [
      {
        component: 'src/domain/executionSimulator.ts',
        responsibility: 'Simulates fills, partial fills, rejections, and cancellations deterministically',
        inputs: 'OrderInput, AccountState, Instrument, MarketStatus',
        outputs: 'SubmitOrderOutcome with updated AccountState',
        dependencies: 'orderValidator, orderStateMachine, financialEngine',
        mode: 'Deterministic',
        integration: 'Simulated Local / Configurable External',
        failureHandling: 'Cancellation releases only unfilled margin while preserving partial fill history',
      },
    ],
  },
  {
    id: 'portfolio-updates',
    title: '8. Portfolio Updates',
    nodes: [
      { name: 'OrderExecution', role: 'Confirmed fill qty & price', tag: 'Simulated' },
      { name: 'Holdings / Positions', role: 'Weighted avg price & intraday net qty', tag: 'Deterministic' },
      { name: 'PortfolioSummary', role: 'Unrealized, Realized & Today P&L', tag: 'Deterministic' },
    ],
    details: [
      {
        component: 'applyFillToPortfolio & computePortfolioSummary',
        responsibility: 'Updates cash, blocked margin, holdings, positions, and P&L solely on fills',
        inputs: 'Filled qty, fill price, charges, instrument snapshot',
        outputs: 'Consistent Holdings, Positions, and Portfolio totals',
        dependencies: 'decimal.js',
        mode: 'Deterministic',
        integration: 'Simulated Local / Configurable External',
        failureHandling: 'Clamps non-negative cash & margin; never alters holdings on unexecuted orders',
      },
    ],
  },
  {
    id: 'intelligence-flow',
    title: '9. Intelligence Request Flow',
    nodes: [
      { name: 'Context Builder', role: 'Packages verified order/charge context', tag: 'Deterministic' },
      { name: 'Server Endpoint (/api/intelligence)', role: 'Server-side secret isolation', tag: 'Model-Assisted' },
      { name: 'Output Sanitizer', role: 'Strips disallowed branding & claims', tag: 'Deterministic' },
      { name: 'Deterministic Fallback', role: 'Always available offline/unconfigured', tag: 'Deterministic' },
    ],
    details: [
      {
        component: 'src/services/intelligenceService.ts',
        responsibility: 'Provides Beginner/Pro explanations with zero trade-mutation capability',
        inputs: 'IntelligenceRequest (intent, query, mode, verified context)',
        outputs: 'Sanitized IntelligenceResponse + disclaimer',
        dependencies: 'Optional /api/intelligence serverless route',
        mode: 'Model-Assisted (Fallback Deterministic)',
        integration: 'Simulated Local / Configurable External',
        failureHandling: '3.5s timeout + rate guard automatically fall back to deterministic engine',
      },
    ],
  },
  {
    id: 'database',
    title: '10. Database Relationships & RLS',
    nodes: [
      { name: 'profiles & preferences', role: 'User isolation root (auth.uid())', tag: 'Storage' },
      { name: 'orders → events & executions', role: 'Full audit trail + idempotency unique key', tag: 'Storage' },
      { name: 'holdings, positions, watchlists', role: 'Per-user isolated portfolio state', tag: 'Storage' },
    ],
    details: [
      {
        component: 'supabase/migrations/0001_initial_schema.sql',
        responsibility: '19 normalized PostgreSQL tables with UUID PKs, constraints, and RLS',
        inputs: 'Authenticated Supabase user claims',
        outputs: 'Row-isolated persistence',
        dependencies: 'PostgreSQL + Supabase Auth',
        mode: 'Deterministic',
        integration: 'Simulated Local / Configurable External',
        failureHandling: 'RLS policies reject cross-user reads/writes at the database layer',
      },
    ],
  },
  {
    id: 'notifications',
    title: '11. Notification & Analytics Pipeline',
    nodes: [
      { name: 'Order / Portfolio Event', role: 'Emitted on submit, fill, reject, cancel', tag: 'Deterministic' },
      { name: 'Notification Inbox', role: 'Persistent unread state & deep links', tag: 'Storage' },
      { name: 'Analytics Funnel Store', role: '8-step funnel + guardrail counters', tag: 'Deterministic' },
    ],
    details: [
      {
        component: 'NotificationsPage & AnalyticsPage',
        responsibility: 'Persists meaningful user alerts and computes real session funnel metrics',
        inputs: 'AccountState notifications, activities, analyticsEvents',
        outputs: 'Read/unread inbox, activity feed, funnel & guardrail KPIs',
        dependencies: 'useTradingStore',
        mode: 'Deterministic',
        integration: 'Simulated Local / Configurable External',
        failureHandling: 'Caps analytics buffer cleanly to latest 500 session events',
      },
    ],
  },
];

export function ArchitecturePage() {
  const [activeId, setActiveId] = useState(ARCH_VIEWS[0].id);
  const current = ARCH_VIEWS.find((v) => v.id === activeId) ?? ARCH_VIEWS[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">Architecture Explorer</h1>
            <SimulatedBadge label="MATCHES LIVE CODEBASE" />
          </div>
          <p className="text-xs text-muted mt-0.5">
            Interactive technical map of NUBRA TRADE DESK’s 11 core subsystems, deterministic boundaries, and failure handling.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-4 surface-card p-3 space-y-1">
          {ARCH_VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setActiveId(v.id)}
              className={`w-full text-left rounded px-3 py-2 text-xs font-medium transition ${
                v.id === activeId
                  ? 'bg-blue-600/15 text-blue-500 border border-blue-500/30'
                  : 'text-muted hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
              }`}
            >
              {v.title}
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div className="surface-card p-4 space-y-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Cpu className="h-4 w-4 text-blue-500" aria-hidden="true" />
              {current.title}
            </h2>

            {/* Visual Flow Diagram */}
            <div className="flex flex-wrap items-center gap-2">
              {current.nodes.map((node, idx) => (
                <div key={node.name} className="flex items-center gap-2">
                  <div className="surface-elevated p-3 min-w-[165px] space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{node.name}</span>
                      <span className="rounded border border-subtle px-1.5 py-0.5 text-[10px] text-muted">
                        {node.tag}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted">{node.role}</p>
                  </div>
                  {idx < current.nodes.length - 1 && (
                    <span className="text-muted font-bold" aria-hidden="true">
                      →
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Component Spec Table */}
            <div className="space-y-2">
              {current.details.map((d) => (
                <div key={d.component} className="surface-elevated p-3.5 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <code className="font-mono font-semibold text-blue-400">{d.component}</code>
                    <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                      {d.mode}
                    </span>
                  </div>
                  <p>{d.responsibility}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-muted pt-1">
                    <div>
                      <strong className="text-[var(--text-primary)]">Inputs:</strong> {d.inputs}
                    </div>
                    <div>
                      <strong className="text-[var(--text-primary)]">Outputs:</strong> {d.outputs}
                    </div>
                    <div>
                      <strong className="text-[var(--text-primary)]">Dependencies:</strong>{' '}
                      {d.dependencies}
                    </div>
                    <div>
                      <strong className="text-[var(--text-primary)]">Integration:</strong>{' '}
                      {d.integration}
                    </div>
                  </div>
                  <div className="text-[11px] text-amber-400">
                    <strong>Failure Handling:</strong> {d.failureHandling}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
