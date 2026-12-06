# NUBRA TRADE DESK — Technical Architecture

This document describes the implemented architecture of NUBRA TRADE DESK as built in the repository. An interactive visual explorer of all 11 subsystems is also built directly into the application at `/architecture`.

---

## 1. Directory Structure

```text
api/
  intelligence.ts                 # Vercel serverless endpoint for server-side intelligence
src/
  components/
    authentication/AuthModal.tsx  # Sign in, sign up, forgot password (local isolated + Supabase)
    common/                       # ErrorBoundary, ModalDialog (<dialog>), PriceChart, StatusBadge
    layout/AppShell.tsx           # Sidebar, mobile drawer, global search, Beginner/Pro switch
    trading/OrderTicket.tsx       # Core stock order journey + pre-trade checklist + preview
  config/tariffs.ts               # Illustrative configurable demo tariff rates
  domain/
    financialEngine.ts            # Decimal.js authoritative margin, charges, and P&L math
    orderStateMachine.ts          # Strict state transitions + immutable OrderEvent generator
    orderValidator.ts             # Pre-trade risk, circuit band, funds, holdings, idempotency
    executionSimulator.ts         # Deterministic scenario simulator & atomic portfolio updates
  features/
    analytics/                    # North-star, 8-step funnel, guardrails, session telemetry
    architecture/                 # In-app 11-diagram Architecture Explorer
    dashboard/                    # Portfolio KPIs, indices, gainers/losers, recent activity
    demo/                         # 7 deterministic demo scenarios + guided evaluator checklist
    instruments/                  # Stock Detail page (chart, depth, beginner brief, ticket)
    intelligence/                 # Ask Nubra, Explain My Order, What-If calculator
    markets/                      # Searchable/sortable market discovery universe
    notifications/                # Persistent inbox & activity timeline
    orders/                       # Order book, lifecycle timeline, cancel/complete-fill/recover
    portfolio/                    # Positions, Holdings, Portfolio allocation & MTM P&L
    settings/                     # Theme (System/Dark/Light), Beginner/Pro mode, tariff view
    watchlists/                   # Multi-watchlist CRUD with duplicate guard
  hooks/useMarketData.ts          # TanStack Query wrappers around MarketDataProvider
  integrations/supabaseClient.ts  # Optional Supabase client initialization
  services/
    authService.ts                # Isolated local auth + Supabase Auth bridge
    intelligenceService.ts        # Read-only explanation layer + output sanitizer + fallback
    marketDataProvider.ts         # DemoMarketProvider + ExternalMarketProvider interface
  stores/useTradingStore.ts       # Per-user isolated persisted state store
  types/trading.ts                # Strict TypeScript domain contracts
supabase/
  migrations/
    0001_initial_schema.sql       # 19 PostgreSQL tables, indexes, constraints, RLS
    0002_atomic_order_rpc.sql     # Atomic cancel & audit log RPC
  functions/                      # Edge functions + _shared CORS helper
```

---

## 2. Authoritative Design Principles

1. **No Float Math for Money**: `src/domain/financialEngine.ts` uses `decimal.js` (`ROUND_HALF_UP`, 20-digit precision) for order value, margin, brokerage, STT, stamp duty, exchange/SEBI fees, GST, weighted average cost, and P&L.
2. **Strict State Machine**: `src/domain/orderStateMachine.ts` enforces legal transitions (`DRAFT → VALIDATED → SUBMITTED → OPEN → PARTIALLY_FILLED → EXECUTED` and terminal states `REJECTED`, `CANCELLED`, `EXPIRED`) and throws `IllegalStateTransitionError` on invalid transitions.
3. **Idempotent Order Submission**: Every ticket carries a unique `idempotencyKey`. Duplicate keys return the existing order and increment the `DUPLICATE_ORDER_PREVENTED` guardrail without double-filling or double-deducting funds.
4. **Deterministic AI Boundaries**: `src/services/intelligenceService.ts` only receives verified context to explain terminology, order states, charges, and margin. It cannot submit, modify, or cancel orders, override validation, or fabricate market prices, and always falls back to deterministic explanations if unconfigured or timed out.
5. **User Isolation**: Demo Account (`demo_user`) and authenticated user accounts persist under distinct storage keys (`nubra_account_state_v1_<userId>`) locally and under `auth.uid()` RLS policies in PostgreSQL.
