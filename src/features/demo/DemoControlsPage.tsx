import { Link } from 'react-router-dom';
import { CheckCircle2, Circle, ExternalLink, FlaskConical, PlusCircle, RotateCcw } from 'lucide-react';
import { formatCurrency } from '@/domain/financialEngine';
import { useTradingStore } from '@/stores/useTradingStore';
import type { DemoScenario } from '@/types/trading';
import { SimulatedBadge } from '@/components/common/StatusBadge';

const SCENARIOS: {
  id: DemoScenario;
  title: string;
  description: string;
  suggestedRoute: string;
}[] = [
  {
    id: 'NORMAL',
    title: 'Normal Market',
    description: 'Market orders fill immediately; non-marketable Limit orders rest as OPEN.',
    suggestedRoute: '/stocks/RELIANCE',
  },
  {
    id: 'INSTANT_SUCCESS',
    title: 'Successful Execution',
    description: 'Forces immediate simulated execution for testing portfolio and holdings updates.',
    suggestedRoute: '/stocks/ETERNAL',
  },
  {
    id: 'INSUFFICIENT_FUNDS',
    title: 'Insufficient Funds',
    description: 'Triggers deterministic margin shortfall error with one-click recovery guidance.',
    suggestedRoute: '/stocks/MARUTI',
  },
  {
    id: 'OPEN_LIMIT',
    title: 'Open Limit Order',
    description: 'Places orders into resting OPEN state so you can inspect or cancel them in Orders.',
    suggestedRoute: '/stocks/TCS',
  },
  {
    id: 'PARTIAL_EXECUTION',
    title: 'Partial Execution',
    description: 'Fills 40% immediately (min 1 share when qty ≥ 2) and leaves remainder OPEN.',
    suggestedRoute: '/stocks/INFY',
  },
  {
    id: 'REJECTED_ORDER',
    title: 'Rejected Order',
    description: 'Simulates an exchange/RMS rejection with clear explanation and recovery path.',
    suggestedRoute: '/stocks/TATAMOTORS',
  },
  {
    id: 'MARKET_CLOSED',
    title: 'Market Closed',
    description: 'Simulates closed exchange session blocking instant Market orders with guidance.',
    suggestedRoute: '/stocks/HDFCBANK',
  },
];

const GUIDED_JOURNEY: { id: string; label: string; to: string }[] = [
  { id: 'explore_dashboard', label: '1. Explore the Dashboard', to: '/' },
  { id: 'open_markets', label: '2. Open Markets & Search an Instrument', to: '/markets' },
  { id: 'view_stock', label: '3. Open a Stock Detail Page (e.g. RELIANCE)', to: '/stocks/RELIANCE' },
  { id: 'add_watchlist', label: '4. Add the Stock to a Watchlist', to: '/watchlists' },
  { id: 'open_ticket', label: '5. Open the Order Ticket & Review Margin/Charges', to: '/stocks/RELIANCE' },
  { id: 'preview_order', label: '6. Review the Order Preview Modal', to: '/stocks/RELIANCE' },
  { id: 'submit_order', label: '7. Submit & Track Order Execution', to: '/orders' },
  { id: 'inspect_portfolio', label: '8. Inspect Holdings, Positions & Portfolio Updates', to: '/portfolio' },
  { id: 'open_intelligence', label: '9. Ask Nubra / Explain My Order', to: '/intelligence' },
  { id: 'open_analytics', label: '10. Review Live Product Funnel & Guardrails', to: '/analytics' },
];

export function DemoControlsPage() {
  const {
    account,
    setDemoScenario,
    resetAccount,
    addSimulatedFunds,
    toggleGuidanceStep,
  } = useTradingStore();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">Demo &amp; Simulation Controls</h1>
            <SimulatedBadge label={`ACTIVE: ${account.demoScenario}`} />
          </div>
          <p className="text-xs text-muted mt-0.5">
            Switch deterministic edge-case scenarios without relying on randomness, or reset the isolated demo portfolio.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => addSimulatedFunds(50000)}
            className="inline-flex items-center gap-1.5 rounded border border-subtle bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium hover:border-blue-500"
          >
            <PlusCircle className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            Add +₹50,000 Demo Cash
          </button>
          <button
            type="button"
            onClick={resetAccount}
            className="inline-flex items-center gap-1.5 rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/20"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Demo Account
          </button>
        </div>
      </div>

      <div className="surface-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs">
        <div>
          <span className="text-muted">Available Demo Cash:</span>{' '}
          <strong className="tabular-nums text-sm">{formatCurrency(account.availableFunds)}</strong>
        </div>
        <div>
          <span className="text-muted">Orders in Session:</span>{' '}
          <strong className="tabular-nums">{account.orders.length}</strong>
        </div>
        <div>
          <span className="text-muted">Holdings:</span>{' '}
          <strong className="tabular-nums">{account.holdings.length}</strong>
        </div>
        <div>
          <span className="text-muted">Intraday Positions:</span>{' '}
          <strong className="tabular-nums">{account.positions.length}</strong>
        </div>
      </div>

      {/* 7 Deterministic Scenarios */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-1.5">
          <FlaskConical className="h-4 w-4 text-amber-500" aria-hidden="true" />
          Deterministic Order &amp; Risk Scenarios
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {SCENARIOS.map((sc) => {
            const active = account.demoScenario === sc.id;
            return (
              <div
                key={sc.id}
                className={`surface-card p-4 flex flex-col justify-between gap-3 ${
                  active ? 'border-blue-500 ring-1 ring-blue-500/40' : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{sc.title}</span>
                    {active && (
                      <span className="rounded bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                        ACTIVE
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted leading-relaxed">{sc.description}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setDemoScenario(sc.id)}
                    className={`rounded px-3 py-1.5 text-xs font-semibold ${
                      active
                        ? 'bg-[var(--bg-elevated)] text-muted'
                        : 'bg-blue-600 text-white hover:bg-blue-500'
                    }`}
                  >
                    {active ? 'Selected' : 'Activate'}
                  </button>
                  <Link
                    to={sc.suggestedRoute}
                    className="text-xs text-blue-500 hover:underline"
                  >
                    Test on Stock →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Guided Evaluator Journey */}
      <section className="surface-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Guided Evaluator Journey</h2>
          <span className="text-xs text-muted tabular-nums">
            {account.completedGuidanceSteps.length} / {GUIDED_JOURNEY.length} completed
          </span>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
          {GUIDED_JOURNEY.map((step) => {
            const done = account.completedGuidanceSteps.includes(step.id);
            return (
              <li
                key={step.id}
                className="surface-elevated p-2.5 flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => toggleGuidanceStep(step.id)}
                  className="flex items-center gap-2 text-left"
                >
                  {done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
                  ) : (
                    <Circle className="h-4 w-4 text-muted shrink-0" aria-hidden="true" />
                  )}
                  <span className={done ? 'line-through text-muted' : 'font-medium'}>
                    {step.label}
                  </span>
                </button>
                <Link to={step.to} className="text-blue-500 hover:underline shrink-0">
                  Go →
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* RISKOS Companion Platform */}
      <section className="surface-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-subtle pb-3">
          <div>
            <h2 className="text-sm font-medium">RISKOS — Companion Institutional Risk &amp; Quant Simulator</h2>
            <p className="text-xs text-muted mt-0.5">
              Our quantitative research and risk simulator that complements NUBRA TRADE DESK’s beginner stock-order journey
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <a
              href="https://riskos-psi.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-press inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 font-medium text-white hover:opacity-90"
            >
              Open RISKOS Live
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </a>
            <a
              href="https://github.com/Premchandyadav369/RISKOS"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-press inline-flex h-8 items-center gap-1.5 rounded-lg border border-subtle px-3 font-medium hover:border-[var(--accent)]"
            >
              RISKOS GitHub
              <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="surface-elevated p-3 space-y-1">
            <div className="font-medium">8 Trading Desks &amp; 75 Quant Labs</div>
            <p className="text-muted">
              Covers market regime detection (HMM, GARCH), Value-at-Risk / CVaR, Black-Litterman, Barra 6-factor risk, derivatives Greeks, and walk-forward backtesting.
            </p>
          </div>
          <div className="surface-elevated p-3 space-y-1">
            <div className="font-medium">4 Proprietary Engines &amp; L3 Terminal</div>
            <p className="text-muted">
              Includes HS-JAMM market making, SE-MicroPrice entropy filtering, F-Shrink factor covariance, DK-Shield drawdown guard, and C++20/Rust/WebGPU L3 order-book matching.
            </p>
          </div>
          <div className="surface-elevated p-3 space-y-1">
            <div className="font-medium">How it connects to Nubra Trade Desk</div>
            <p className="text-muted">
              RISKOS handles institutional risk science and 41-bot stress testing, while NUBRA TRADE DESK turns pre-trade validation, charges, and recovery into a calm beginner equity order flow.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
