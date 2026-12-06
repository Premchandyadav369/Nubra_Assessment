import type {
  ChargeBreakdown,
  ExperienceMode,
  Instrument,
  OrderRecord,
} from '@/types/trading';

export interface IntelligenceRequest {
  intent: 'ASK_NUBRA' | 'EXPLAIN_ORDER' | 'EXPLAIN_CHARGES' | 'EXPLAIN_MARGIN' | 'STOCK_BRIEF';
  query: string;
  mode: ExperienceMode;
  context: {
    instrument?: Instrument;
    order?: OrderRecord;
    charges?: ChargeBreakdown;
    availableFunds?: string;
    product?: string;
    orderType?: string;
    side?: string;
    quantity?: number;
  };
}

export interface IntelligenceResponse {
  answer: string;
  source: 'deterministic' | 'server';
  latencyMs: number;
  disclaimer: string;
}

export interface IntelligenceProvider {
  ask(req: IntelligenceRequest): Promise<IntelligenceResponse>;
}

const STANDARD_DISCLAIMER =
  'Nubra Intelligence explains simulated data and illustrative math. It cannot submit, modify, or cancel orders and does not provide investment advice.';

const FORBIDDEN_BRAND_PATTERNS = [
  /k2\s*think/gi,
  /\bifm\b/gi,
  /powered by/gi,
  /openai/gi,
  /anthropic/gi,
  /claude/gi,
  /gpt-?\d/gi,
  /gemini/gi,
];

export function sanitizeIntelligenceOutput(text: string): string {
  let clean = text;
  for (const pattern of FORBIDDEN_BRAND_PATTERNS) {
    clean = clean.replace(pattern, 'Nubra Intelligence');
  }
  return clean.trim();
}

export function buildDeterministicResponse(req: IntelligenceRequest): string {
  const { intent, query, mode, context } = req;
  const isBeginner = mode === 'BEGINNER';

  if (intent === 'EXPLAIN_ORDER' && context.order) {
    const o = context.order;
    const statusMap: Record<string, { b: string; p: string }> = {
      EXECUTED: {
        b: `Your ${o.side} order for ${o.quantity} shares of ${o.symbol} is complete. It filled at an average price of ₹${o.averagePrice ?? '—'} and is now reflected in your portfolio.`,
        p: `${o.id}: ${o.side} ${o.filledQuantity}/${o.quantity} ${o.symbol} (${o.product}/${o.orderType}) EXECUTED @ avg ₹${o.averagePrice ?? '—'}. Actual simulated charges: ₹${o.actualCharges?.totalCharges ?? o.estimatedCharges.totalCharges}.`,
      },
      OPEN: {
        b: `Your ${o.side} order for ${o.quantity} shares of ${o.symbol} is waiting in the order book (OPEN). Because you placed a ${o.orderType} order${o.limitPrice ? ` at ₹${o.limitPrice}` : ''}, it will only execute when the market reaches your price. You can cancel it anytime from Orders.`,
        p: `${o.id}: Resting OPEN (${o.product}/${o.orderType}, target ₹${o.limitPrice ?? o.triggerPrice ?? 'MKT'}). Margin/cash reserved; cancellable prior to match.`,
      },
      PARTIALLY_FILLED: {
        b: `${o.filledQuantity} out of ${o.quantity} shares of ${o.symbol} bought/sold so far at ₹${o.averagePrice ?? '—'}. The remaining ${o.remainingQuantity} shares are still open. Only the filled ${o.filledQuantity} shares affect your holdings right now. You can simulate filling the rest or cancel the remaining ${o.remainingQuantity} shares.`,
        p: `${o.id}: PARTIALLY_FILLED (${o.filledQuantity} filled @ ₹${o.averagePrice ?? '—'}, ${o.remainingQuantity} open). Portfolio & funds updated strictly for filled qty.`,
      },
      REJECTED: {
        b: `This order did not go through. Reason: ${o.rejectionReason ?? 'Validation guard blocked it.'}\n\nWhat you can do next: ${o.recoveryGuidance ?? 'Adjust your quantity, price, or product type and retry.'}`,
        p: `${o.id}: REJECTED [${o.rejectionCode ?? 'RMS_REJECT'}]. ${o.rejectionReason ?? ''} Recovery: ${o.recoveryGuidance ?? 'Review validation constraints.'}`,
      },
      CANCELLED: {
        b: `This order was cancelled. ${o.filledQuantity > 0 ? `The ${o.filledQuantity} shares filled before cancellation stay in your portfolio, and reserved funds for the cancelled ${o.remainingQuantity} shares have been returned.` : 'Any reserved cash has been returned to your Available Funds.'}`,
        p: `${o.id}: CANCELLED. Filled: ${o.filledQuantity}, Cancelled remainder: ${o.remainingQuantity}. Unused margin released.`,
      },
    };

    const entry = statusMap[o.status] ?? {
      b: `Order ${o.id} for ${o.symbol} is currently in state ${o.status}.`,
      p: `${o.id} state=${o.status} (${o.filledQuantity}/${o.quantity}).`,
    };
    return isBeginner ? entry.b : entry.p;
  }

  if (intent === 'EXPLAIN_CHARGES' && context.charges) {
    const c = context.charges;
    if (isBeginner) {
      return [
        `Here is why your total illustrative charges are ₹${c.totalCharges} on an order value of ₹${c.orderValue}:`,
        `• Brokerage (₹${c.brokerage}): Fee for executing the trade (₹0 for simulated Delivery, capped at ₹20 for Intraday).`,
        `• STT (₹${c.stt}): Securities Transaction Tax collected on stock trades (rounded to whole rupees).`,
        `• Exchange & SEBI fees (₹${(Number(c.exchangeTxnCharge) + Number(c.sebiTurnoverFee)).toFixed(2)}): Tiny regulatory/exchange pass-through fees.`,
        `• Stamp Duty (₹${c.stampDuty}): Government duty applied only when buying.`,
        `• GST (₹${c.gst}): 18% tax applied on brokerage and exchange/SEBI fees (not on STT or stamp duty).`,
        `Note: These use an illustrative demo tariff, not Nubra's production rates.`,
      ].join('\n');
    }
    return `Order Value ₹${c.orderValue} | Brokerage ₹${c.brokerage} | STT ₹${c.stt} | Exch+SEBI ₹${(Number(c.exchangeTxnCharge) + Number(c.sebiTurnoverFee)).toFixed(2)} | Stamp ₹${c.stampDuty} | GST (18% on fee base) ₹${c.gst} | Total ₹${c.totalCharges} [${c.tariffLabel}].`;
  }

  if (intent === 'EXPLAIN_MARGIN' && context.charges) {
    const c = context.charges;
    if (isBeginner) {
      return `To place this ${context.product ?? 'DELIVERY'} order worth ₹${c.orderValue}, you need ₹${c.marginRequired} in margin plus ₹${c.totalCharges} in illustrative charges = ₹${c.totalEstimatedCashRequired} total cash.\n\nWhy? ${context.product === 'INTRADAY' ? `Intraday trades use ${c.leverageMultiplier} illustrative leverage (you put up 20% upfront, and must square off the same day).` : 'Delivery trades require 100% of the share value upfront so you own the shares in your Holdings with no expiry.'}`;
    }
    return `Required Margin: ₹${c.marginRequired} (${c.leverageMultiplier} on ₹${c.orderValue} notional) + Est. Charges ₹${c.totalCharges} = ₹${c.totalEstimatedCashRequired}. Available cash: ₹${context.availableFunds ?? '—'}.`;
  }

  if (intent === 'STOCK_BRIEF' && context.instrument) {
    const s = context.instrument;
    const chg = s.price - s.prevClose;
    const pct = ((chg / s.prevClose) * 100).toFixed(2);
    if (isBeginner) {
      return `${s.name} (${s.symbol}) is trading at ₹${s.price.toFixed(2)} (${chg >= 0 ? '+' : ''}${pct}% today in simulated feed).\n\nWhat it does: ${s.beginnerSummary}\n\nKey beginner checks:\n• 52-Week Range: ₹${s.week52Low.toFixed(2)} – ₹${s.week52High.toFixed(2)}\n• P/E Ratio: ${s.peRatio}x (how much investors pay per ₹1 of earnings)\n• Circuit Band today: ₹${s.lowerCircuit.toFixed(2)} – ₹${s.upperCircuit.toFixed(2)}`;
    }
    return `${s.symbol} (${s.exchange}) LTP ₹${s.price.toFixed(2)} (${chg >= 0 ? '+' : ''}${pct}%) | VWAP ₹${s.vwap.toFixed(2)} | Bid/Ask ₹${s.bid.toFixed(2)}/₹${s.ask.toFixed(2)} | P/E ${s.peRatio} | MCap ₹${s.marketCapCr.toLocaleString('en-IN')} Cr | Band ₹${s.lowerCircuit.toFixed(2)}–₹${s.upperCircuit.toFixed(2)}.`;
  }

  // General ASK_NUBRA Q&A
  const q = query.toLowerCase();
  if (q.includes('delivery') || q.includes('intraday')) {
    return isBeginner
      ? `Delivery vs. Intraday explained simply:\n• Delivery (Long-term): You pay 100% of the share price and keep the shares in your Holdings for days, months, or years.\n• Intraday (Same-day): You trade within the same market day using lower upfront margin (20% in this demo). Positions are meant to be closed the same day, which carries higher risk.`
      : `DELIVERY: 100% cash/margin, settles to Holdings, ₹0 simulated brokerage. INTRADAY: 20% margin (5x illustrative), square-off same session, 0.03% capped ₹20 simulated brokerage.`;
  }
  if (q.includes('limit') || q.includes('market') || q.includes('stop')) {
    return isBeginner
      ? `Order types made simple:\n• Market Order: Buys/sells right away at the best current price. Fastest, but price can shift slightly.\n• Limit Order: You pick your exact price (e.g., "buy only at ₹1,300 or lower"). Safer price control, but waits until the market reaches it.\n• Stop-Loss (SL-Limit / SL-Market): A safety tripwire that triggers an order if a stock drops/rises past your trigger price.`
      : `MARKET: Immediate fill at best bid/ask. LIMIT: Price-protected resting order until price <= limit (BUY) or >= limit (SELL). SL_LIMIT/SL_MARKET: Conditional trigger orders within circuit limits.`;
  }
  if (q.includes('charge') || q.includes('stt') || q.includes('gst') || q.includes('brokerage')) {
    return isBeginner
      ? `Every stock order has two parts: the share cost itself + small transaction charges (Brokerage, STT, Exchange fee, SEBI fee, Stamp Duty on buys, and 18% GST on fees). Nubra shows every single rupee upfront in the Order Preview before you confirm—and labels demo rates clearly as illustrative.`
      : `Charges = Brokerage + STT (whole rupee rounded) + Exchange Txn + SEBI Turnover + Stamp Duty (BUY only) + 18% GST on (Brokerage + Exch + SEBI). Computed with Decimal.js.`;
  }
  if (q.includes('margin') || q.includes('insufficient') || q.includes('fund')) {
    return isBeginner
      ? `Margin is the cash needed to cover your trade plus estimated charges. If you see "Insufficient Funds", you can either lower the number of shares, use a Limit order at a lower price, or switch from Delivery to Intraday (which uses 20% margin, though intraday carries higher risk).`
      : `Margin validation enforces availableFunds >= (marginRequired + totalCharges) deterministically before order acceptance. Reduce qty, adjust limit, or top up demo balance.`;
  }

  return isBeginner
    ? `Here is how Nubra Trade Desk guides an order:\n1. Pick a stock on Markets or from search.\n2. Read the plain-English summary and price chart.\n3. In the Order Ticket, choose BUY/SELL, Delivery (keep shares) or Intraday (same day), and Market or Limit.\n4. Review your upfront Margin + Charges checklist, then click Confirm.\n\nTry asking about "Delivery vs Intraday", "Limit vs Market", "charges", or click "Explain my order" on any order.`
    : `Nubra Intelligence ready. Ask about order lifecycle states, illustrative tariff calculations, margin rules, or instrument fundamentals. Execution and risk checks remain deterministic.`;
}

class NubraIntelligenceService implements IntelligenceProvider {
  private lastCallAt = 0;

  async ask(req: IntelligenceRequest): Promise<IntelligenceResponse> {
    const start = performance.now();

    // Lightweight client rate-limit guard (300ms)
    const now = Date.now();
    if (now - this.lastCallAt < 250) {
      const fallback = buildDeterministicResponse(req);
      return {
        answer: sanitizeIntelligenceOutput(fallback),
        source: 'deterministic',
        latencyMs: Math.max(1, Math.round(performance.now() - start)),
        disclaimer: STANDARD_DISCLAIMER,
      };
    }
    this.lastCallAt = now;

    // Attempt server-side endpoint (/api/intelligence) with short timeout; fall back gracefully
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch('/api/intelligence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          intent: req.intent,
          query: req.query,
          mode: req.mode,
          contextSummary: {
            symbol: req.context.instrument?.symbol,
            price: req.context.instrument?.price,
            orderStatus: req.context.order?.status,
            rejectionReason: req.context.order?.rejectionReason,
            chargesTotal: req.context.charges?.totalCharges,
            marginRequired: req.context.charges?.marginRequired,
            product: req.context.product,
            orderType: req.context.orderType,
          },
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = (await res.json()) as { answer?: string; configured?: boolean };
        if (data.configured && data.answer && data.answer.trim().length > 0) {
          return {
            answer: sanitizeIntelligenceOutput(data.answer),
            source: 'server',
            latencyMs: Math.max(1, Math.round(performance.now() - start)),
            disclaimer: STANDARD_DISCLAIMER,
          };
        }
      }
    } catch {
      // Server endpoint unconfigured or offline in local static preview -> seamless deterministic fallback
    }

    const answer = buildDeterministicResponse(req);
    return {
      answer: sanitizeIntelligenceOutput(answer),
      source: 'deterministic',
      latencyMs: Math.max(1, Math.round(performance.now() - start)),
      disclaimer: STANDARD_DISCLAIMER,
    };
  }
}

export const nubraIntelligence = new NubraIntelligenceService();
