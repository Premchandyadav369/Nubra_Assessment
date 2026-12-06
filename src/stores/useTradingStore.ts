import Decimal from 'decimal.js';
import { create } from 'zustand';
import { ILLUSTRATIVE_DEMO_TARIFF } from '@/config/tariffs';
import {
  cancelSimulatedOrder,
  fillRemainingSimulatedOrder,
  submitSimulatedOrder,
} from '@/domain/executionSimulator';
import { round2, toDecimal } from '@/domain/financialEngine';
import {
  getPersistedSessionUser,
  persistSessionUser,
  signOutToDemo,
} from '@/services/authService';
import type {
  AccountState,
  AnalyticsEvent,
  DemoScenario,
  ExperienceMode,
  Instrument,
  MarketStatusState,
  OrderInput,
  OrderRecord,
  TariffConfig,
  UserProfile,
  ValidationResult,
  Watchlist,
} from '@/types/trading';

function storageKeyForUser(userId: string): string {
  return `nubra_account_state_v1_${userId}`;
}

export function createInitialAccountState(userId: string, isDemo: boolean): AccountState {
  const now = new Date().toISOString();
  return {
    userId,
    availableFunds: '100000.00',
    openingFunds: '100000.00',
    blockedMargin: '0.00',
    realizedPnl: '0.00',
    orders: [],
    positions: [],
    holdings: isDemo
      ? [
          {
            id: 'hld_seed_itc',
            symbol: 'ITC',
            instrumentName: 'ITC Ltd.',
            quantity: 10,
            averagePrice: '468.00',
            updatedAt: now,
          },
        ]
      : [],
    watchlists: [
      {
        id: `wl_default_${userId}`,
        name: isDemo ? 'Core Bluechips' : 'My Watchlist',
        symbols: isDemo ? ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ETERNAL'] : ['RELIANCE', 'TCS'],
        isDefault: true,
        createdAt: now,
        updatedAt: now,
      },
    ],
    notifications: isDemo
      ? [
          {
            id: 'ntf_welcome',
            type: 'PORTFOLIO',
            title: 'Simulated Demo Desk Ready',
            message:
              'You start with ₹1,00,000.00 simulated cash and 10 ITC shares so you can test both BUY and SELL journeys safely.',
            symbol: 'ITC',
            read: false,
            createdAt: now,
          },
        ]
      : [],
    activities: [
      {
        id: 'act_init',
        category: 'AUTH',
        summary: isDemo ? 'Initialized isolated Demo Trade Desk' : 'Created isolated paper-trading portfolio',
        timestamp: now,
      },
    ],
    analyticsEvents: [],
    completedGuidanceSteps: [],
    demoScenario: 'NORMAL',
    lastUpdated: now,
  };
}

function loadAccountState(user: UserProfile): AccountState {
  try {
    const raw = localStorage.getItem(storageKeyForUser(user.id));
    if (raw) {
      return JSON.parse(raw) as AccountState;
    }
  } catch {
    // Fall through to clean initial state
  }
  const initial = createInitialAccountState(user.id, user.isDemo);
  saveAccountState(initial);
  return initial;
}

function saveAccountState(state: AccountState): void {
  try {
    localStorage.setItem(storageKeyForUser(state.userId), JSON.stringify(state));
  } catch {
    // Ignore storage quota issues
  }
}

export interface TradingStore {
  user: UserProfile;
  account: AccountState;
  tariff: TariffConfig;
  marketStatus: MarketStatusState;
  selectedWatchlistId: string;

  setUserSession: (user: UserProfile) => void;
  logoutToDemo: () => Promise<void>;
  setExperienceMode: (mode: ExperienceMode) => void;
  setDemoScenario: (scenario: DemoScenario) => void;
  resetAccount: () => void;
  addSimulatedFunds: (amount: number) => void;

  submitOrder: (
    input: OrderInput,
    instrument: Instrument | undefined,
  ) => { accepted: boolean; order: OrderRecord; validation: ValidationResult };
  cancelOrder: (orderId: string) => { cancelled: boolean; error?: string };
  fillRemainingOrder: (orderId: string, instrument: Instrument) => void;

  selectWatchlist: (id: string) => void;
  createWatchlist: (name: string) => Watchlist;
  renameWatchlist: (id: string, name: string) => void;
  deleteWatchlist: (id: string) => void;
  addSymbolToWatchlist: (watchlistId: string, symbol: string) => boolean;
  removeSymbolFromWatchlist: (watchlistId: string, symbol: string) => void;
  moveSymbolInWatchlist: (watchlistId: string, symbol: string, direction: 'up' | 'down') => void;

  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  recordAnalyticsEvent: (
    eventType: AnalyticsEvent['eventType'],
    symbol?: string,
    orderId?: string,
    durationMs?: number,
    metadata?: Record<string, string | number | boolean>,
  ) => void;
  toggleGuidanceStep: (stepId: string, forceDone?: boolean) => void;
}

const initialUser = getPersistedSessionUser();
const initialAccount = loadAccountState(initialUser);

export const useTradingStore = create<TradingStore>((set, get) => ({
  user: initialUser,
  account: initialAccount,
  tariff: ILLUSTRATIVE_DEMO_TARIFF,
  marketStatus: initialAccount.demoScenario === 'MARKET_CLOSED' ? 'CLOSED' : 'OPEN',
  selectedWatchlistId: initialAccount.watchlists[0]?.id ?? '',

  setUserSession: (user) => {
    persistSessionUser(user);
    const loaded = loadAccountState(user);
    set({
      user,
      account: loaded,
      marketStatus: loaded.demoScenario === 'MARKET_CLOSED' ? 'CLOSED' : 'OPEN',
      selectedWatchlistId: loaded.watchlists[0]?.id ?? '',
    });
  },

  logoutToDemo: async () => {
    const demoUser = await signOutToDemo();
    const loaded = loadAccountState(demoUser);
    set({
      user: demoUser,
      account: loaded,
      marketStatus: loaded.demoScenario === 'MARKET_CLOSED' ? 'CLOSED' : 'OPEN',
      selectedWatchlistId: loaded.watchlists[0]?.id ?? '',
    });
  },

  setExperienceMode: (mode) => {
    set((state) => {
      const nextUser = { ...state.user, experienceMode: mode };
      persistSessionUser(nextUser);
      return { user: nextUser };
    });
  },

  setDemoScenario: (scenario) => {
    set((state) => {
      const now = new Date().toISOString();
      const nextAccount: AccountState = {
        ...state.account,
        demoScenario: scenario,
        activities: [
          {
            id: `act_${crypto.randomUUID().slice(0, 8)}`,
            category: 'DEMO',
            summary: `Switched simulation scenario to ${scenario}`,
            timestamp: now,
          },
          ...state.account.activities,
        ],
        lastUpdated: now,
      };
      saveAccountState(nextAccount);
      return {
        account: nextAccount,
        marketStatus: scenario === 'MARKET_CLOSED' ? 'CLOSED' : 'OPEN',
      };
    });
  },

  resetAccount: () => {
    const { user } = get();
    const fresh = createInitialAccountState(user.id, user.isDemo);
    saveAccountState(fresh);
    set({
      account: fresh,
      marketStatus: 'OPEN',
      selectedWatchlistId: fresh.watchlists[0]?.id ?? '',
    });
  },

  addSimulatedFunds: (amount) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    set((state) => {
      const now = new Date().toISOString();
      const nextAvail = round2(toDecimal(state.account.availableFunds).plus(new Decimal(amount))).toFixed(2);
      const nextAccount: AccountState = {
        ...state.account,
        availableFunds: nextAvail,
        notifications: [
          {
            id: `ntf_${crypto.randomUUID().slice(0, 8)}`,
            type: 'PORTFOLIO',
            title: 'Simulated Funds Added',
            message: `Added ₹${amount.toLocaleString('en-IN')} simulated cash. Available balance: ₹${Number(nextAvail).toLocaleString('en-IN')}.`,
            read: false,
            createdAt: now,
          },
          ...state.account.notifications,
        ],
        activities: [
          {
            id: `act_${crypto.randomUUID().slice(0, 8)}`,
            category: 'PORTFOLIO',
            summary: `Topped up simulated cash by ₹${amount.toLocaleString('en-IN')}`,
            timestamp: now,
          },
          ...state.account.activities,
        ],
        lastUpdated: now,
      };
      saveAccountState(nextAccount);
      return { account: nextAccount };
    });
  },

  submitOrder: (input, instrument) => {
    const { account, marketStatus, tariff } = get();
    const outcome = submitSimulatedOrder(input, account, instrument, marketStatus, tariff);
    saveAccountState(outcome.nextAccountState);
    set({ account: outcome.nextAccountState });
    return {
      accepted: outcome.accepted,
      order: outcome.order,
      validation: outcome.validation,
    };
  },

  cancelOrder: (orderId) => {
    const { account, tariff } = get();
    const result = cancelSimulatedOrder(orderId, account, tariff);
    if (result.cancelled) {
      saveAccountState(result.nextAccountState);
      set({ account: result.nextAccountState });
    }
    return { cancelled: result.cancelled, error: result.error };
  },

  fillRemainingOrder: (orderId, instrument) => {
    const { account, tariff } = get();
    const next = fillRemainingSimulatedOrder(orderId, account, instrument, tariff);
    saveAccountState(next);
    set({ account: next });
  },

  selectWatchlist: (id) => set({ selectedWatchlistId: id }),

  createWatchlist: (name) => {
    const now = new Date().toISOString();
    const clean = name.trim() || 'Untitled Watchlist';
    const created: Watchlist = {
      id: `wl_${crypto.randomUUID().slice(0, 8)}`,
      name: clean,
      symbols: [],
      createdAt: now,
      updatedAt: now,
    };
    set((state) => {
      const nextAccount: AccountState = {
        ...state.account,
        watchlists: [...state.account.watchlists, created],
        analyticsEvents: [
          ...state.account.analyticsEvents,
          {
            id: `ana_${crypto.randomUUID().slice(0, 8)}`,
            eventType: 'WATCHLIST_CREATED',
            metadata: { name: clean },
            timestamp: now,
          },
        ],
        lastUpdated: now,
      };
      saveAccountState(nextAccount);
      return { account: nextAccount, selectedWatchlistId: created.id };
    });
    return created;
  },

  renameWatchlist: (id, name) => {
    const clean = name.trim();
    if (!clean) return;
    set((state) => {
      const now = new Date().toISOString();
      const nextAccount: AccountState = {
        ...state.account,
        watchlists: state.account.watchlists.map((w) =>
          w.id === id ? { ...w, name: clean, updatedAt: now } : w,
        ),
        lastUpdated: now,
      };
      saveAccountState(nextAccount);
      return { account: nextAccount };
    });
  },

  deleteWatchlist: (id) => {
    set((state) => {
      if (state.account.watchlists.length <= 1) return state;
      const now = new Date().toISOString();
      const remaining = state.account.watchlists.filter((w) => w.id !== id);
      const nextAccount: AccountState = {
        ...state.account,
        watchlists: remaining,
        lastUpdated: now,
      };
      saveAccountState(nextAccount);
      return {
        account: nextAccount,
        selectedWatchlistId:
          state.selectedWatchlistId === id ? remaining[0]?.id ?? '' : state.selectedWatchlistId,
      };
    });
  },

  addSymbolToWatchlist: (watchlistId, symbol) => {
    const norm = symbol.trim().toUpperCase();
    const target = get().account.watchlists.find((w) => w.id === watchlistId);
    if (!target || target.symbols.includes(norm)) return false;

    set((state) => {
      const now = new Date().toISOString();
      const nextAccount: AccountState = {
        ...state.account,
        watchlists: state.account.watchlists.map((w) =>
          w.id === watchlistId
            ? { ...w, symbols: [...w.symbols, norm], updatedAt: now }
            : w,
        ),
        analyticsEvents: [
          ...state.account.analyticsEvents,
          {
            id: `ana_${crypto.randomUUID().slice(0, 8)}`,
            eventType: 'WATCHLIST_UPDATED',
            symbol: norm,
            metadata: { action: 'add' },
            timestamp: now,
          },
        ],
        lastUpdated: now,
      };
      saveAccountState(nextAccount);
      return { account: nextAccount };
    });
    return true;
  },

  removeSymbolFromWatchlist: (watchlistId, symbol) => {
    const norm = symbol.trim().toUpperCase();
    set((state) => {
      const now = new Date().toISOString();
      const nextAccount: AccountState = {
        ...state.account,
        watchlists: state.account.watchlists.map((w) =>
          w.id === watchlistId
            ? { ...w, symbols: w.symbols.filter((s) => s !== norm), updatedAt: now }
            : w,
        ),
        lastUpdated: now,
      };
      saveAccountState(nextAccount);
      return { account: nextAccount };
    });
  },

  moveSymbolInWatchlist: (watchlistId, symbol, direction) => {
    set((state) => {
      const wl = state.account.watchlists.find((w) => w.id === watchlistId);
      if (!wl) return state;
      const idx = wl.symbols.indexOf(symbol);
      if (idx < 0) return state;
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= wl.symbols.length) return state;
      const nextSymbols = [...wl.symbols];
      [nextSymbols[idx], nextSymbols[targetIdx]] = [nextSymbols[targetIdx], nextSymbols[idx]];
      const now = new Date().toISOString();
      const nextAccount: AccountState = {
        ...state.account,
        watchlists: state.account.watchlists.map((w) =>
          w.id === watchlistId ? { ...w, symbols: nextSymbols, updatedAt: now } : w,
        ),
        lastUpdated: now,
      };
      saveAccountState(nextAccount);
      return { account: nextAccount };
    });
  },

  markNotificationRead: (id) => {
    set((state) => {
      const nextAccount: AccountState = {
        ...state.account,
        notifications: state.account.notifications.map((n) =>
          n.id === id ? { ...n, read: true } : n,
        ),
      };
      saveAccountState(nextAccount);
      return { account: nextAccount };
    });
  },

  markAllNotificationsRead: () => {
    set((state) => {
      const nextAccount: AccountState = {
        ...state.account,
        notifications: state.account.notifications.map((n) => ({ ...n, read: true })),
      };
      saveAccountState(nextAccount);
      return { account: nextAccount };
    });
  },

  recordAnalyticsEvent: (eventType, symbol, orderId, durationMs, metadata) => {
    set((state) => {
      const now = new Date().toISOString();
      const evt: AnalyticsEvent = {
        id: `ana_${crypto.randomUUID().slice(0, 8)}`,
        eventType,
        symbol,
        orderId,
        durationMs,
        metadata,
        timestamp: now,
      };
      const nextAccount: AccountState = {
        ...state.account,
        analyticsEvents: [...state.account.analyticsEvents, evt].slice(-500),
      };
      saveAccountState(nextAccount);
      return { account: nextAccount };
    });
  },

  toggleGuidanceStep: (stepId, forceDone) => {
    set((state) => {
      const exists = state.account.completedGuidanceSteps.includes(stepId);
      const shouldBeDone = forceDone ?? !exists;
      if (shouldBeDone === exists) return state;
      const nextSteps = shouldBeDone
        ? [...state.account.completedGuidanceSteps, stepId]
        : state.account.completedGuidanceSteps.filter((s) => s !== stepId);
      const nextAccount: AccountState = {
        ...state.account,
        completedGuidanceSteps: nextSteps,
      };
      saveAccountState(nextAccount);
      return { account: nextAccount };
    });
  },
}));
