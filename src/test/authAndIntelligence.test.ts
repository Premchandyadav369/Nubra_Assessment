import { beforeEach, describe, expect, it } from 'vitest';
import { signInUser, signUpUser } from '@/services/authService';
import { nubraIntelligence, sanitizeIntelligenceOutput } from '@/services/intelligenceService';
import { useTradingStore } from '@/stores/useTradingStore';
import { DemoMarketProvider } from '@/services/marketDataProvider';

describe('Journey 7 & 8: User Isolation & Intelligence Fallback', () => {
  beforeEach(() => {
    localStorage.clear();
    useTradingStore.getState().resetAccount();
  });

  it('Journey 7: Isolated user signup & login keeps portfolios strictly separated from demo', async () => {
    const signup = await signUpUser('alice@example.com', 'StrongPass1!', 'Alice');
    expect(signup.user).toBeDefined();
    expect(signup.user?.isDemo).toBe(false);

    useTradingStore.getState().setUserSession(signup.user!);
    const provider = new DemoMarketProvider();
    const tcs = (await provider.getInstrument('TCS'))!;

    useTradingStore.getState().submitOrder(
      {
        symbol: 'TCS',
        side: 'BUY',
        product: 'DELIVERY',
        orderType: 'MARKET',
        quantity: 2,
        idempotencyKey: 'alice-order-1',
      },
      tcs,
    );

    expect(useTradingStore.getState().account.holdings.find((h) => h.symbol === 'TCS')?.quantity).toBe(2);

    await useTradingStore.getState().logoutToDemo();
    const demoState = useTradingStore.getState();
    expect(demoState.user.isDemo).toBe(true);
    expect(demoState.account.holdings.find((h) => h.symbol === 'TCS')).toBeUndefined();

    // Sign back in as Alice and verify TCS holding persists
    const login = await signInUser('alice@example.com', 'StrongPass1!');
    expect(login.user).toBeDefined();
    useTradingStore.getState().setUserSession(login.user!);
    expect(useTradingStore.getState().account.holdings.find((h) => h.symbol === 'TCS')?.quantity).toBe(2);
  });

  it('Journey 8: Intelligence works via deterministic fallback and strips forbidden brand names', async () => {
    const res = await nubraIntelligence.ask({
      intent: 'ASK_NUBRA',
      query: 'Explain Delivery vs Intraday',
      mode: 'BEGINNER',
      context: {},
    });

    expect(res.source).toBe('deterministic');
    expect(res.answer).toContain('Delivery');
    expect(res.answer).toContain('Intraday');

    const sanitized = sanitizeIntelligenceOutput(
      'Powered by K2 Think V2 and IFM / OpenAI GPT-4',
    );
    expect(sanitized).not.toMatch(/K2\s*Think/i);
    expect(sanitized).not.toMatch(/\bIFM\b/i);
    expect(sanitized).not.toMatch(/OpenAI/i);
    expect(sanitized).not.toMatch(/Powered by/i);
  });
});
