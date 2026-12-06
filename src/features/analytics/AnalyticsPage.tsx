import { useMemo, useState } from 'react';
import { BarChart3, ShieldAlert } from 'lucide-react';
import { useTradingStore } from '@/stores/useTradingStore';
import type { FunnelStep } from '@/types/trading';
import { SimulatedBadge } from '@/components/common/StatusBadge';

const FUNNEL_STEPS: { key: FunnelStep; label: string }[] = [
  { key: 'DASHBOARD_VISIT', label: '1. Dashboard Visit' },
  { key: 'INSTRUMENT_DISCOVERY', label: '2. Instrument Discovery' },
  { key: 'STOCK_DETAIL_VIEW', label: '3. Stock Detail View' },
  { key: 'ORDER_TICKET_OPENED', label: '4. Order Ticket Opened' },
  { key: 'ORDER_VALIDATION_COMPLETED', label: '5. Validation Completed' },
  { key: 'ORDER_PREVIEW_VIEWED', label: '6. Order Preview Viewed' },
  { key: 'ORDER_SUBMITTED', label: '7. Order Submitted' },
  { key: 'ORDER_EXECUTED', label: '8. Order Executed' },
];

export function AnalyticsPage() {
  const { account } = useTradingStore();
  const [windowFilter, setWindowFilter] = useState<'ALL' | 'TODAY'>('ALL');

  const events = useMemo(() => {
    if (windowFilter === 'ALL') return account.analyticsEvents;
    const today = new Date().toISOString().slice(0, 10);
    return account.analyticsEvents.filter((e) => e.timestamp.startsWith(today));
  }, [account.analyticsEvents, windowFilter]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of events) {
      map[e.eventType] = (map[e.eventType] ?? 0) + 1;
    }
    return map;
  }, [events]);

  const ticketOpened = counts['ORDER_TICKET_OPENED'] ?? 0;
  const executed = counts['ORDER_EXECUTED'] ?? 0;
  const submitted = counts['ORDER_SUBMITTED'] ?? 0;
  const validationFailed = counts['VALIDATION_FAILED'] ?? 0;
  const rejected = counts['ORDER_REJECTED'] ?? 0;
  const partial = counts['ORDER_PARTIALLY_FILLED'] ?? 0;
  const cancelled = counts['ORDER_CANCELLED'] ?? 0;
  const recovered = counts['ORDER_RECOVERED'] ?? 0;
  const duplicatesBlocked = counts['DUPLICATE_ORDER_PREVENTED'] ?? 0;
  const intelUsed = counts['INTELLIGENCE_USED'] ?? 0;
  const intelFallback = counts['INTELLIGENCE_FALLBACK'] ?? 0;

  const northStarPct =
    ticketOpened > 0 ? ((executed / ticketOpened) * 100).toFixed(1) : '0.0';

  const maxFunnelCount = Math.max(
    1,
    ...FUNNEL_STEPS.map((s) => counts[s.key] ?? 0),
  );

  const avgSubmitSeconds = useMemo(() => {
    const timed = events.filter((e) => typeof e.durationMs === 'number' && e.durationMs > 0);
    if (timed.length === 0) return '—';
    const avgMs = timed.reduce((s, e) => s + (e.durationMs ?? 0), 0) / timed.length;
    return `${(avgMs / 1000).toFixed(1)}s`;
  }, [events]);

  const cashNonNegative = Number(account.availableFunds) >= 0 && Number(account.blockedMargin) >= 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight">Product Analytics &amp; Measurement</h1>
            <SimulatedBadge label="SESSION TELEMETRY (NO FABRICATED PROD DATA)" />
          </div>
          <p className="text-xs text-muted mt-0.5">
            Live funnel, conversion, and guardrail metrics derived strictly from your actual interactions in this simulated session.
          </p>
        </div>
        <div className="flex gap-1.5 text-xs">
          {(['ALL', 'TODAY'] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWindowFilter(w)}
              className={`rounded border px-3 py-1.5 font-medium ${
                windowFilter === w
                  ? 'border-blue-500 bg-blue-600/15 text-blue-500'
                  : 'border-subtle text-muted'
              }`}
            >
              {w === 'ALL' ? 'All Session Events' : 'Today'}
            </button>
          ))}
        </div>
      </div>

      {/* North-Star + Supporting Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="surface-card p-4 border-l-4 border-l-blue-500">
          <div className="text-xs text-muted">North-Star Metric</div>
          <div className="mt-1 text-2xl font-bold tabular-nums">{northStarPct}%</div>
          <div className="mt-1 text-[11px] text-muted">
            Simulated Order Completion Rate ({executed} executed / {ticketOpened} ticket opens)
          </div>
        </div>
        <div className="surface-card p-4">
          <div className="text-xs text-muted">Validation &amp; Rejection Events</div>
          <div className="mt-1 text-2xl font-bold tabular-nums">
            {validationFailed} / {rejected}
          </div>
          <div className="mt-1 text-[11px] text-muted">
            Blocked pre-trade vs rejected post-submit · Recovered: {recovered}
          </div>
        </div>
        <div className="surface-card p-4">
          <div className="text-xs text-muted">Avg Time to Submit</div>
          <div className="mt-1 text-2xl font-bold tabular-nums">{avgSubmitSeconds}</div>
          <div className="mt-1 text-[11px] text-muted">
            Partial fills: {partial} · Cancelled: {cancelled} · Submitted: {submitted}
          </div>
        </div>
        <div className="surface-card p-4">
          <div className="text-xs text-muted">Nubra Intelligence Usage</div>
          <div className="mt-1 text-2xl font-bold tabular-nums">{intelUsed}</div>
          <div className="mt-1 text-[11px] text-muted">
            Deterministic fallback invocations: {intelFallback}
          </div>
        </div>
      </div>

      {/* 8-Step Funnel + Guardrails */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 surface-card p-4 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-1.5">
            <BarChart3 className="h-4 w-4 text-blue-500" aria-hidden="true" />
            End-to-End Stock Order Funnel (8 Steps)
          </h2>
          <div className="space-y-2.5 text-xs">
            {FUNNEL_STEPS.map((step) => {
              const c = counts[step.key] ?? 0;
              const widthPct = Math.round((c / maxFunnelCount) * 100);
              return (
                <div key={step.key} className="space-y-1">
                  <div className="flex justify-between tabular-nums">
                    <span className="font-medium">{step.label}</span>
                    <span className="font-semibold">{c}</span>
                  </div>
                  <div className="h-2.5 w-full rounded bg-[var(--bg-elevated)] overflow-hidden">
                    <div
                      className="h-full bg-blue-600 transition-all"
                      style={{ width: `${c > 0 ? Math.max(4, widthPct) : 0}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 surface-card p-4 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-1.5">
            <ShieldAlert className="h-4 w-4 text-emerald-500" aria-hidden="true" />
            Reliability &amp; Financial Guardrails
          </h2>
          <ul className="space-y-2 text-xs">
            <li className="surface-elevated p-2.5 flex justify-between">
              <span>Duplicate Order Attempts Blocked</span>
              <strong className="tabular-nums">{duplicatesBlocked}</strong>
            </li>
            <li className="surface-elevated p-2.5 flex justify-between">
              <span>Pre-Trade Validation Blocks</span>
              <strong className="tabular-nums">{validationFailed}</strong>
            </li>
            <li className="surface-elevated p-2.5 flex justify-between">
              <span>Decimal Precision Guards Passed</span>
              <strong className="tabular-nums text-emerald-500">
                {counts['PRECISION_GUARD_PASS'] ?? 0}
              </strong>
            </li>
            <li className="surface-elevated p-2.5 flex justify-between">
              <span>Unauthorized Access Attempts</span>
              <strong className="tabular-nums">{counts['UNAUTHORIZED_ATTEMPT'] ?? 0}</strong>
            </li>
            <li className="surface-elevated p-2.5 flex justify-between">
              <span>Portfolio Balance Consistency</span>
              <strong className={cashNonNegative ? 'text-emerald-500' : 'text-rose-500'}>
                {cashNonNegative ? 'INVARIANT OK' : 'CHECK NEEDED'}
              </strong>
            </li>
          </ul>
          <p className="text-[11px] text-muted pt-1">
            Cadence recommendation: Review Funnel drop-offs daily during beta and Guardrails continuously via automated alerts.
          </p>
        </div>
      </div>

      {/* Recent Telemetry Events */}
      <div className="surface-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Recent Session Telemetry Events ({events.length})</h2>
        {events.length === 0 ? (
          <p className="text-xs text-muted py-4">
            Interact with Dashboard, Markets, Stock Detail, and Orders to populate live session events.
          </p>
        ) : (
          <div className="nubra-table-wrap max-h-64">
            <table className="nubra-table">
              <thead>
                <tr>
                  <th scope="col">Event</th>
                  <th scope="col">Symbol</th>
                  <th scope="col">Order ID</th>
                  <th scope="col">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {[...events].reverse().slice(0, 25).map((ev) => (
                  <tr key={ev.id}>
                    <td className="font-mono text-xs">{ev.eventType}</td>
                    <td className="text-xs">{ev.symbol ?? '—'}</td>
                    <td className="font-mono text-xs text-muted">{ev.orderId ?? '—'}</td>
                    <td className="text-xs text-muted tabular-nums">
                      {new Date(ev.timestamp).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
