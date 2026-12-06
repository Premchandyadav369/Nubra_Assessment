# NUBRA TRADE DESK

> "From market insight to confident execution."

NUBRA TRADE DESK is a simulated equity trading platform prototype built with React, TypeScript, Tailwind CSS, Decimal.js, Lightweight Charts, Zustand, and optional Supabase + serverless intelligence routes. It focuses on reducing beginner drop-off on the **Stock Page & Order Journey** while preserving institutional-grade validation and state management.

---

## Capability Boundaries

| Category | Scope in This Build |
| :--- | :--- |
| **Implemented (Runs Out-of-the-Box)** | • 14 responsive views: Dashboard, Markets, Stock Detail, Watchlists, Orders, Positions, Holdings, Portfolio, Nubra Intelligence, Notifications, Analytics, Demo Controls, Architecture Explorer, Settings<br>• Decimal-authoritative margin & illustrative charge engine (`decimal.js`)<br>• Strict deterministic order state machine (`DRAFT → VALIDATED → SUBMITTED → OPEN → PARTIALLY_FILLED → EXECUTED \| REJECTED \| CANCELLED \| EXPIRED`)<br>• 7 reproducible demo scenarios + Demo Reset + isolated per-user local auth & storage<br>• Live session product funnel & guardrail telemetry |
| **Simulated Functionality** | • Market quotes, 5-level depth, and deterministic 250-day OHLCV candles (`DemoMarketProvider`)<br>• Illustrative brokerage, STT, stamp duty, exchange fee, SEBI fee, and GST tariff schedule (labelled as not Nubra's production rates)<br>• Simulated order fills, partial executions, rejections, and paper cash |
| **Credential-Gated (Optional)** | • Cloud persistence & PostgreSQL RLS (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`)<br>• Server-side intelligence endpoint (`INTELLIGENCE_API_URL`, `INTELLIGENCE_API_KEY`, `INTELLIGENCE_MODEL` in Vercel / Supabase Edge Functions; falls back to deterministic explanations when unset) |
| **Future Production Work** | • Licensed live exchange market data feed (`ExternalMarketProvider`)<br>• Production brokerage OMS/RMS, UPI/netbanking settlement, and CDSL/NSDL demat sync |

---

## Companion Project — RISKOS

- **Live Terminal:** [https://riskos-psi.vercel.app/](https://riskos-psi.vercel.app/)
- **Source Code:** [https://github.com/Premchandyadav369/RISKOS](https://github.com/Premchandyadav369/RISKOS)

RISKOS is an institutional quantitative risk, derivatives, and L3 microstructure simulator (8 desks, 41-bot swarm, 75 quant labs, C++20/Rust/WebGPU/Python). **NUBRA TRADE DESK** complements it by focusing specifically on beginner-friendly retail equity order clarity and pre-trade recovery.

---

## Local Setup

Requires Node.js `>= 20` and npm `>= 10`.

```bash
npm install
npm run dev
```

### Tests & Production Build
```bash
npm test
npm run build
```

---

## Deploying to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the project in Vercel with build command `npm run build` and output directory `dist`. `vercel.json` handles SPA rewrites for deep routes such as `/stocks/RELIANCE` and `/orders`.
3. Deploy with zero required environment variables for Demo Mode.

---

## Optional Supabase Setup

1. Run SQL migrations in order:
   - `supabase/migrations/0001_initial_schema.sql` (19 tables, indexes, constraints, and RLS)
   - `supabase/migrations/0002_atomic_order_rpc.sql` (atomic cancellation and audit log RPC)
2. Deploy Edge Functions from `supabase/functions/` (`create-order`, `validate-order`, `execute-simulation`, `cancel-order`, `explain-order`, `ask-nubra`, `get-market-data`, `get-portfolio`).
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to `.env.local` or Vercel Environment Variables.

---

## Optional Server-Side Intelligence Setup

Set `INTELLIGENCE_API_URL`, `INTELLIGENCE_API_KEY`, and `INTELLIGENCE_MODEL` in Vercel Environment Variables (never prefix secrets with `VITE_`). Customer-facing UI always presents this natively as **Nubra Intelligence** and strips any provider branding.

---

## Evaluator Demo Walkthrough

1. Launch the app: it opens in an isolated **Demo Account** (`₹1,00,000.00` simulated cash + `10 ITC` shares) in **Beginner Mode**.
2. Open **Markets** (`/markets`) and click **RELIANCE** (`/stocks/RELIANCE`).
3. Toggle **Delivery vs. Intraday** and **Market vs. Limit** in the **Order Ticket** to watch the Pre-Trade Risk Checklist and Illustrative Charges update live.
4. Click **Review BUY order** then **Confirm BUY order**, and inspect the execution in **Orders** (`/orders`) and **Portfolio** (`/portfolio`).
5. Open **Demo controls** (`/demo`) to switch scenarios (`Insufficient Funds`, `Open Limit Order`, `Partial Execution`, `Rejected Order`, `Market Closed`) and follow the Guided Evaluator Journey.

---

## Known Limitations

- Simulated market quotes are deterministic snapshots without live WebSocket exchange ticks.
- Local Auth without Supabase stores salted SHA-256 hashes per browser origin (`localStorage`) rather than across devices.
- Production brokerage OMS, KYC, and live bank settlement are out of scope.
