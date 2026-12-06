import { useMemo, useState } from 'react';
import { BookOpen, Calculator, Send } from 'lucide-react';
import { calculateChargesAndMargin, formatCurrency } from '@/domain/financialEngine';
import { useMarketSnapshot } from '@/hooks/useMarketData';
import { nubraIntelligence } from '@/services/intelligenceService';
import { useTradingStore } from '@/stores/useTradingStore';
import type { IntelligenceMessage, OrderSide, ProductType } from '@/types/trading';
import { SimulatedBadge } from '@/components/common/StatusBadge';

const STARTER_QUESTIONS = [
  'What is the difference between Delivery and Intraday?',
  'When should a beginner use a Limit order vs a Market order?',
  'How are brokerage, STT, stamp duty, and GST calculated?',
  'What should I do if my order shows Insufficient Funds?',
];

export function IntelligencePage() {
  const { user, account, tariff, setExperienceMode, recordAnalyticsEvent } = useTradingStore();
  const { data: snapshot = [] } = useMarketSnapshot();

  const equities = useMemo(() => snapshot.filter((i) => !i.isIndex), [snapshot]);

  const [messages, setMessages] = useState<IntelligenceMessage[]>([
    {
      id: 'msg_welcome',
      role: 'assistant',
      content:
        user.experienceMode === 'BEGINNER'
          ? 'Nubra Intelligence is ready. Ask about Delivery vs Intraday, Limit vs Market orders, charges, or select one of your orders for a plain-English breakdown.'
          : 'Nubra Intelligence active in Professional mode. Query order lifecycle states, illustrative tariff math, or margin constraints.',
      mode: user.experienceMode,
      source: 'deterministic',
      latencyMs: 1,
      timestamp: new Date().toISOString(),
    },
  ]);

  const [input, setInput] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState(account.orders[0]?.id ?? '');
  const [asking, setAsking] = useState(false);

  const [whatIfSymbol, setWhatIfSymbol] = useState('RELIANCE');
  const [whatIfSide, setWhatIfSide] = useState<OrderSide>('BUY');
  const [whatIfProduct, setWhatIfProduct] = useState<ProductType>('DELIVERY');
  const [whatIfQty, setWhatIfQty] = useState(10);
  const [whatIfPrice, setWhatIfPrice] = useState('1326.00');

  const whatIfCharges = useMemo(() => {
    try {
      return calculateChargesAndMargin({
        side: whatIfSide,
        product: whatIfProduct,
        quantity: Math.max(1, whatIfQty),
        executionPrice: Number(whatIfPrice) > 0 ? whatIfPrice : '100',
        tariff,
      });
    } catch {
      return null;
    }
  }, [whatIfSide, whatIfProduct, whatIfQty, whatIfPrice, tariff]);

  const sendQuestion = async (queryText: string, intent: 'ASK_NUBRA' | 'EXPLAIN_ORDER' = 'ASK_NUBRA') => {
    const clean = queryText.trim();
    if (!clean) return;
    setAsking(true);
    recordAnalyticsEvent('INTELLIGENCE_USED');

    const userMsg: IntelligenceMessage = {
      id: `u_${crypto.randomUUID().slice(0, 8)}`,
      role: 'user',
      content: clean,
      mode: user.experienceMode,
      source: 'deterministic',
      latencyMs: 0,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');

    const targetOrder = account.orders.find((o) => o.id === selectedOrderId);
    const res = await nubraIntelligence.ask({
      intent,
      query: clean,
      mode: user.experienceMode,
      context: {
        order: intent === 'EXPLAIN_ORDER' ? targetOrder : undefined,
        availableFunds: account.availableFunds,
      },
    });
    if (res.source === 'deterministic') {
      recordAnalyticsEvent('INTELLIGENCE_FALLBACK');
    }

    const reply: IntelligenceMessage = {
      id: `a_${crypto.randomUUID().slice(0, 8)}`,
      role: 'assistant',
      content: res.answer,
      mode: user.experienceMode,
      source: res.source,
      latencyMs: res.latencyMs,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, reply]);
    setAsking(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-medium tracking-tight">Nubra Intelligence</h1>
            <SimulatedBadge label="Read-only explanation layer" />
          </div>
          <p className="text-xs text-muted mt-1">
            Explains trading concepts, orders, and charges without touching execution or risk rules
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted">Tone:</span>
          <button
            type="button"
            onClick={() => setExperienceMode('BEGINNER')}
            className={`btn-press rounded-lg border h-8 px-3 font-medium ${
              user.experienceMode === 'BEGINNER'
                ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                : 'border-subtle text-muted'
            }`}
          >
            Beginner
          </button>
          <button
            type="button"
            onClick={() => setExperienceMode('PRO')}
            className={`btn-press rounded-lg border h-8 px-3 font-medium ${
              user.experienceMode === 'PRO'
                ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                : 'border-subtle text-muted'
            }`}
          >
            Professional
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Ask Nubra + Explain My Order */}
        <div className="lg:col-span-7 surface-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-subtle pb-3">
            <h2 className="text-sm font-medium flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} aria-hidden="true" />
              Ask Nubra
            </h2>
            {account.orders.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <select
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                  aria-label="Select order to explain"
                  className="h-8 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-2 text-xs"
                >
                  {account.orders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.symbol} ({o.status})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    sendQuestion(`Explain order ${selectedOrderId}`, 'EXPLAIN_ORDER')
                  }
                  className="btn-press h-8 rounded-lg bg-[var(--accent)] px-3 font-medium text-white hover:opacity-90"
                >
                  Explain my order
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendQuestion(q)}
                className="btn-press rounded-lg border border-subtle bg-[var(--bg-elevated)] px-3 py-1.5 text-xs text-muted hover:text-[var(--text-primary)]"
              >
                {q}
              </button>
            ))}
          </div>

          <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1" aria-live="polite">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-lg p-3 text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[var(--bg-elevated)] border border-[var(--accent)]/40 ml-8'
                    : 'surface-elevated mr-6'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-muted mb-1">
                  <span className="font-medium">
                    {m.role === 'user' ? 'You' : `Nubra Intelligence (${m.mode === 'BEGINNER' ? 'Beginner' : 'Pro'})`}
                  </span>
                  {m.role === 'assistant' && <span className="font-mono">{m.latencyMs}ms</span>}
                </div>
                <p className="whitespace-pre-line">{m.content}</p>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            className="flex gap-2 pt-2 border-t border-subtle"
          >
            <input
              type="text"
              name="question"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && e.nativeEvent.isComposing) {
                  e.preventDefault();
                }
              }}
              placeholder="Ask about order types, charges, margin, or order status"
              aria-label="Ask Nubra a question"
              className="flex-1 h-10 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-3 text-xs"
            />
            <button
              type="submit"
              disabled={asking || !input.trim()}
              className="btn-press inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
              Ask
            </button>
          </form>
        </div>

        {/* Right: Hypothetical What-If Scenario Explorer */}
        <div className="lg:col-span-5 surface-card p-5 space-y-4">
          <div className="border-b border-subtle pb-3">
            <h2 className="text-sm font-medium flex items-center gap-2">
              <Calculator className="h-4 w-4 text-amber-500" strokeWidth={1.5} aria-hidden="true" />
              What-if margin &amp; charges explorer
            </h2>
            <p className="text-xs text-amber-500 mt-1">
              Hypothetical calculator only — never submits or modifies an order
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label htmlFor="whatif-symbol" className="block text-muted mb-1">Stock</label>
              <select
                id="whatif-symbol"
                value={whatIfSymbol}
                onChange={(e) => {
                  const sym = e.target.value;
                  setWhatIfSymbol(sym);
                  const found = equities.find((i) => i.symbol === sym);
                  if (found) setWhatIfPrice(found.price.toFixed(2));
                }}
                className="w-full h-9 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-2.5"
              >
                {equities.map((eq) => (
                  <option key={eq.symbol} value={eq.symbol}>
                    {eq.symbol}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="whatif-side" className="block text-muted mb-1">Side</label>
              <select
                id="whatif-side"
                value={whatIfSide}
                onChange={(e) => setWhatIfSide(e.target.value as OrderSide)}
                className="w-full h-9 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-2.5"
              >
                <option value="BUY">BUY</option>
                <option value="SELL">SELL</option>
              </select>
            </div>
            <div>
              <label htmlFor="whatif-product" className="block text-muted mb-1">Product</label>
              <select
                id="whatif-product"
                value={whatIfProduct}
                onChange={(e) => setWhatIfProduct(e.target.value as ProductType)}
                className="w-full h-9 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-2.5"
              >
                <option value="DELIVERY">Delivery (100%)</option>
                <option value="INTRADAY">Intraday (20%)</option>
              </select>
            </div>
            <div>
              <label htmlFor="whatif-qty" className="block text-muted mb-1">Quantity</label>
              <input
                id="whatif-qty"
                type="number"
                inputMode="numeric"
                min={1}
                value={whatIfQty}
                onChange={(e) => setWhatIfQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-full h-9 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-2.5 tabular-nums"
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="whatif-price" className="block text-muted mb-1">Hypothetical price (₹)</label>
              <input
                id="whatif-price"
                type="number"
                inputMode="decimal"
                step="0.05"
                value={whatIfPrice}
                onChange={(e) => setWhatIfPrice(e.target.value)}
                className="w-full h-9 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-2.5 tabular-nums"
              />
            </div>
          </div>

          {whatIfCharges && (
            <div className="surface-elevated p-3 space-y-1.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-muted">Hypothetical order value</span>
                <span className="font-medium">{formatCurrency(whatIfCharges.orderValue)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Required margin ({whatIfCharges.leverageMultiplier})</span>
                <span className="font-medium">{formatCurrency(whatIfCharges.marginRequired)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted">Illustrative charges</span>
                <span>{formatCurrency(whatIfCharges.totalCharges)}</span>
              </div>
              <div className="flex justify-between border-t border-subtle pt-1.5 font-medium">
                <span>Total cash impact</span>
                <span>{formatCurrency(whatIfCharges.totalEstimatedCashRequired)}</span>
              </div>
              <div className="text-xs pt-1 text-muted">
                Simulated balance ({formatCurrency(account.availableFunds)}):{' '}
                {Number(account.availableFunds) >= Number(whatIfCharges.totalEstimatedCashRequired) ? (
                  <span className="text-pos font-medium">Sufficient</span>
                ) : (
                  <span className="text-neg font-medium">
                    Short by{' '}
                    {formatCurrency(
                      Number(whatIfCharges.totalEstimatedCashRequired) -
                        Number(account.availableFunds),
                    )}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
