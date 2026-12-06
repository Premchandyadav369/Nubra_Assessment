# Nubra Product Management Intern — Take-Home Case Submission

**Selected Journey:** `01 — Stocks page & order journey`
**Companion Risk Simulator (RISKOS):** [https://riskos-psi.vercel.app/](https://riskos-psi.vercel.app/) | GitHub: [Premchandyadav369/RISKOS](https://github.com/Premchandyadav369/RISKOS)
**NUBRA TRADE DESK Repository:** [Premchandyadav369/Nubra_Assessment](https://github.com/Premchandyadav369/Nubra_Assessment)
**NUBRA TRADE DESK Live URL:** `[Paste your Vercel URL here after deploying Premchandyadav369/Nubra_Assessment]`

---

## 01 — One-Pager (480 words)

### Problem Statement
First-time retail investors arrive on a stock page intending to buy, yet many abandon the trade at the order screen. Once complexity hits—Delivery vs. Intraday, Market vs. Limit vs. Stop-Loss, margin requirements, and unexpected statutory taxes—beginners hesitate out of fear of making an irreversible financial mistake.

### Who the User Is & Where They Get Stuck
- **Target User:** Beginner Indian equity investors (ages 21–32) placing their first 1–10 stock orders on desktop or mobile web.
- **Drop-off Points:**
  1. **Stock Page Jargon:** Raw OHLC, VWAP, and circuit numbers appear without plain-English context on what the business does.
  2. **Order-Screen Paralysis:** Unexplained toggles force new users to guess whether to pick Delivery or Intraday, and Market or Limit.
  3. **Opaque Cost & Margin:** Users cannot see the exact cash required (order value plus brokerage, STT, stamp duty, exchange/SEBI fees, and GST) before hitting errors.
  4. **Dead-End Failures:** Rejections such as *Insufficient Funds* or *Market Closed* fail abruptly without showing how to fix the order.

### Why Nubra Should Solve It
Trust is won at execution. Previously, I engineered **RISKOS** ([riskos-psi.vercel.app](https://riskos-psi.vercel.app/)), an institutional quantitative risk and microstructure simulator. Building RISKOS showed me a clear gap: institutional desks enforce strict pre-trade risk invariants before routing orders, whereas retail beginners are left to decode errors after an order fails. By bringing deterministic pre-trade checks, plain-English cost breakdowns, and guided recovery to the retail stock page—without slowing down advanced traders—Nubra converts hesitant browsers into confident repeat investors and reduces failed-order support load.

### What Is In Scope
- Plain-English company summary paired with an interactive candlestick/area chart and 5-level market depth on the Stock Detail page.
- Dual-mode (**Beginner** default / **Pro**) Order Ticket supporting BUY/SELL, Delivery/Intraday, and Market/Limit/SL-Limit/SL-Market.
- Real-time 4-point Pre-Trade Risk Checklist, `decimal.js` illustrative Margin + Charges breakdown, and explicit Preview confirmation modal.
- Deterministic Order Lifecycle (`OPEN`, `PARTIALLY_FILLED`, `EXECUTED`, `REJECTED`, `CANCELLED`) with one-click recovery actions and **Explain My Order** / **Ask Nubra**.

### What Is Out of Scope
- Live exchange routing (NSE/BSE), real UPI/netbanking cash settlement, F&O option chains, and SEBI KYC document verification.

### Solution Space Considered
1. **5-Step Checkout Wizard:** Too slow for repeat trades and hides live price context while filling inputs.
2. **Pro-Only Dense Terminal:** Efficient for experts, high beginner abandonment.
3. **Chosen Solution — Progressive-Disclosure Terminal (`NUBRA TRADE DESK`):** Keep the chart, depth, and order ticket on one workspace; default to plain-English hints, a live risk checklist, and one-click recovery fixes in Beginner mode while letting experienced users switch to concise Pro mode.

---

## 02 — Design & Workflow

### End-to-End Order Flow (Entry Point to Confirmation)
1. **Entry (`Markets` / Global Search `/`):** User searches or selects a stock (e.g., `RELIANCE`) from Markets (`/markets`).
2. **Stock Evaluation (`Stock Detail` `/stocks/RELIANCE`):** User reads the plain-English business summary, inspects the `1D`–`1Y` chart and 5-level market depth, and can bookmark to a Watchlist.
3. **Order Ticket Configuration:** Defaults to `BUY` + `Delivery (Long-term)` + `Market`. User sets quantity (e.g., `5` shares).
4. **Pre-Trade Validation & Cost Transparency:** Live 4-item Pre-Trade Risk Checklist validates session, quantity, price/circuit band, and funds/holdings while displaying exact Order Value, Margin, and expandable Illustrative Charges.
5. **Preview & Explicit Confirmation:** User clicks **Review BUY order**, inspects the modal summary, and clicks **Confirm BUY order** (protected by an idempotency key against double clicks).
6. **Execution & Tracking:** Simulator transitions `DRAFT → VALIDATED → SUBMITTED → OPEN → EXECUTED`, updates cash and holdings, and surfaces **Explain my order** and **Track in orders** (`/orders`).

### Failure & Edge States (Testable via `/demo`)
1. **Failure State 1 — Insufficient Funds (Pre-Trade Block + Recovery):**
   - Triggered when required cash exceeds balance (or via the `INSUFFICIENT_FUNDS` demo scenario).
   - *Behavior:* Inputs stay intact; the checklist highlights the rupee shortfall in plain English and offers **Apply suggested fix** (adjusts quantity/product or guides top-up).
2. **Edge State 2 — Partial Execution & Remainder Cancellation:**
   - Triggered via `PARTIAL_EXECUTION` (e.g., `10` shares fills `4` immediately and leaves `6` `PARTIALLY_FILLED`).
   - *Behavior:* Holdings and funds update strictly for the `4` filled shares. In `/orders`, the user can **Fill** the remaining `6` shares or **Cancel** the remainder, releasing only unused margin while preserving execution history.
3. **Failure State 3 — Post-Submit Rejection or Market Closed:**
   - Triggered via `REJECTED_ORDER` or `MARKET_CLOSED`.
   - *Behavior:* Order transitions to `REJECTED` with an event-timeline reason, **Explain my order**, and **Recover & retry order →** back to the ticket.

---

## 03 — Key Metrics to Track & Review

- **North-Star Metric:** **Order Ticket Completion Rate** = `(Confirmed Executed Orders) / (Unique Sessions Opening Order Ticket)`
  - *Review cadence:* Daily during beta; weekly cohort trend review.
  - *Action trigger:* A drop greater than `3 percentage points` week-over-week triggers a funnel drop-off and top rejection-code audit.

- **Step-by-Step Funnel (Live in `/analytics`):**
  1. Dashboard Visit (`DASHBOARD_VISIT`)
  2. Instrument Discovery (`INSTRUMENT_DISCOVERY`)
  3. Stock Detail View (`STOCK_DETAIL_VIEW`)
  4. Order Ticket Opened (`ORDER_TICKET_OPENED`)
  5. Pre-Trade Validation Completed (`ORDER_VALIDATION_COMPLETED`)
  6. Order Preview Viewed (`ORDER_PREVIEW_VIEWED`)
  7. Order Submitted (`ORDER_SUBMITTED`)
  8. Order Executed (`ORDER_EXECUTED`)
  - *Review cadence:* Weekly; *Action trigger:* A drop exceeding `25%` between Validation and Preview triggers UX copy and suggested-fix iteration on the top blocking error codes.

- **Two Guardrails Not to Break:**
  1. **Duplicate Submission & Financial Precision Error Rate (`0` tolerance):** Enforced via idempotency keys and `decimal.js` arithmetic.
     - *Review cadence:* Real-time alerts + daily log check; *Action trigger:* Any single calculation mismatch or duplicate fill triggers an immediate hotfix/rollback.
  2. **Unrecovered Validation Failure Rate (`< 10%`):** Tracks sessions that hit `INSUFFICIENT_FUNDS` or `MARKET_CLOSED` and exit without retrying.
     - *Review cadence:* Twice weekly; *Action trigger:* Exceeding `10%` prompts better inline recovery defaults on the order ticket.

---

## 04 — Working Prototypes, RISKOS End-to-End & Prompts Used

### Prototype Links
- **NUBRA TRADE DESK (Assessment Prototype):**
  - GitHub: [https://github.com/Premchandyadav369/Nubra_Assessment](https://github.com/Premchandyadav369/Nubra_Assessment)
  - Live Vercel App: `[Deploy Premchandyadav369/Nubra_Assessment on Vercel and paste link here]`
- **RISKOS (Companion Institutional Risk & Quant Simulator):**
  - Live Vercel App: [https://riskos-psi.vercel.app/](https://riskos-psi.vercel.app/)
  - GitHub: [https://github.com/Premchandyadav369/RISKOS](https://github.com/Premchandyadav369/RISKOS)

### End-to-End Explanation of Our RISKOS (`https://riskos-psi.vercel.app/`)
**RISKOS** is an institutional quantitative risk, multi-asset derivatives, and high-frequency microstructure simulator engineered in **C++20, Rust, WebGPU, Python, and JavaScript/Web**. It operates like a flight simulator for global financial risk across five connected layers:

1. **Data & Security Master Tier:** Ingests live/cached feeds (NSE Direct, Yahoo/Google FX, news RSS, historical replay) normalized across 120+ multi-asset instruments with dual-currency INR/USD support and purged/embargoed cross-validation (`CPCV`) to prevent backtest leakage.
2. **8 Specialized Trading Desks (`app.html`, `portfolio_optimizer.html`):**
   - *Desk 1 (Market Intelligence):* 3-state Gaussian HMM regime detection, GARCH/EWMA volatility, correlation heatmaps.
   - *Desk 2 (Tail Risk & VaR):* Historical, Parametric, Monte Carlo, Cornish-Fisher, and Extreme Value Theory (`99.5%` Solvency II) + Basel Kupiec/Christoffersen model validation.
   - *Desk 3 (Systematic Signals):* Regime-conditioned signals, Kelly optimal sizing, and stop-loss guardrails.
   - *Desk 4 (Almgren-Chriss Slicer):* VWAP/TWAP slicing and optimal execution trajectories minimizing market impact.
   - *Desk 5 (Multi-Leg Derivatives):* Black-Scholes PDE, 1st/2nd-order Greeks, Hagan SABR volatility smiles, and WebGPU Monte Carlo pricing (`18.9M+ paths/sec`).
   - *Desk 6 (Quantitative Sandbox):* Walk-forward backtesting with Almgren-Chriss slippage, Indian STT, and 5% ADV liquidity ceilings.
   - *Desk 7 (AI Speculations):* Multi-quantile scenario forecasting (TimesFM 3.0, Prophet GAM, Merton Jump-Diffusion).
   - *Desk 8 (Portfolio Optimizer):* Black-Litterman Bayesian blending, Hierarchical Risk Parity (`HRP`), and Rockafellar-Uryasev `95% CVaR` linear optimization.
3. **4 Proprietary Quantitative Algorithms:**
   - **HS-JAMM:** Hawkes-Stoikov jump-aware market maker that widens quotes during self-exciting sell cascades.
   - **SE-MicroPrice:** Shannon-entropy Level-3 queue imbalance filter detecting hidden institutional iceberg flow.
   - **F-Shrink:** Factor-shrunk Ledoit-Wolf covariance regularization anchored to a Barra 6-factor structural prior.
   - **DK-Shield:** Hyperbolic tangent dynamic Kelly-CVaR drawdown shield throttling leverage smoothly before breaching maximum loss budgets.
4. **L3 Microstructure Terminal (`hft.html`) & 41-Bot Swarm (`fleet.html`):** Real-time Level-3 DOM ladder and Bookmap liquidity waterfall backed by a lock-free SPSC ring buffer and C++/Rust/WASM FIFO matching core, alongside 41 autonomous bots across Olympus, Valhalla, and Karnak pantheons with SEC Rule 15c3-5 kill-switches.
5. **75 Interactive Quant Labs (`learn.html`) & Invariant CI:** Interactive simulation labs pairing plain-English analogies with 34 formal mathematical proofs, verified by automated financial-law invariant tests (simplex weight sum, CVaR >= VaR, put-call parity, cash/inventory conservation).

**How RISKOS & NUBRA TRADE DESK Fit Together:** RISKOS proves institutional risk rigor at the back-end/quant layer; NUBRA TRADE DESK translates those same safety principles (deterministic pre-trade checks, transparent cost/margin math, and clear failure recovery) into an approachable retail order journey where beginners do not abandon at checkout.

### AI Prompts Used to Build NUBRA TRADE DESK
- Initial product framing & master prompt: *"people stop when complexity hits i want to give clear analysis in simple way i will deploy in vercel user is beginner nubra should solve — Master Build Prompt: NUBRA TRADE DESK (End-to-End Product Engineering, Architecture, Implementation, Testing and Delivery)"*
- Refinement & craft pass: *"use all your skills and modify it accordingly"* (applied UI/typography craft, keyboard/ARIA accessibility, and concise copy polish)
- Integration & case packaging: *"add link to my riskos and also explain about our riskos there end to end ... make this document"*
