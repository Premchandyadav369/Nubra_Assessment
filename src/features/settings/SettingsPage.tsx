import { useEffect, useState } from 'react';
import { Monitor, Moon, RotateCcw, Sun } from 'lucide-react';
import { isSupabaseConfigured } from '@/integrations/supabaseClient';
import { useTradingStore } from '@/stores/useTradingStore';

type ThemeChoice = 'system' | 'dark' | 'light';

const STORAGE_KEY = 'nubra-color-scheme';

function readStoredTheme(): ThemeChoice {
  try {
    const val = localStorage.getItem(STORAGE_KEY);
    if (val === 'dark' || val === 'light') return val;
  } catch {
    // ignore
  }
  return 'system';
}

export function SettingsPage() {
  const { user, tariff, setExperienceMode, resetAccount } = useTradingStore();
  const [theme, setTheme] = useState<ThemeChoice>(() => readStoredTheme());
  const [systemDark, setSystemDark] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const next = readStoredTheme();
        setTheme(next);
        const meta = document.querySelector('meta[name="color-scheme"]');
        if (meta) meta.setAttribute('content', next === 'system' ? 'light dark' : next);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const applyTheme = (choice: ThemeChoice) => {
    setTheme(choice);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute('content', choice === 'system' ? 'light dark' : choice);
    }
    try {
      if (choice === 'system') {
        localStorage.removeItem(STORAGE_KEY);
      } else {
        localStorage.setItem(STORAGE_KEY, choice);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Settings &amp; Preferences</h1>
        <p className="text-xs text-muted mt-0.5">
          Customize explanation depth, display color scheme, and inspect simulated tariff schedules.
        </p>
      </div>

      {/* Profile & Isolation */}
      <section className="surface-card p-4 space-y-3 text-xs">
        <h2 className="text-sm font-semibold">Active Session Profile</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="surface-elevated p-3">
            <div className="text-muted">User</div>
            <div className="font-semibold mt-0.5">{user.fullName}</div>
          </div>
          <div className="surface-elevated p-3">
            <div className="text-muted">Email</div>
            <div className="font-semibold mt-0.5">{user.email}</div>
          </div>
          <div className="surface-elevated p-3">
            <div className="text-muted">Persistence Backend</div>
            <div className="font-semibold mt-0.5">
              {isSupabaseConfigured ? 'Supabase + Local Fallback' : 'Isolated Browser Persistence'}
            </div>
          </div>
        </div>
      </section>

      {/* Experience Mode */}
      <section className="surface-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Trading Guidance Mode</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <button
            type="button"
            onClick={() => setExperienceMode('BEGINNER')}
            className={`rounded border p-3 text-left ${
              user.experienceMode === 'BEGINNER'
                ? 'border-blue-500 bg-blue-500/10'
                : 'border-subtle'
            }`}
          >
            <div className="font-semibold">Beginner Mode (Recommended for New Investors)</div>
            <p className="text-muted mt-1">
              Plain-English explanations for Delivery vs Intraday, order types, charges, and recovery guidance.
            </p>
          </button>
          <button
            type="button"
            onClick={() => setExperienceMode('PRO')}
            className={`rounded border p-3 text-left ${
              user.experienceMode === 'PRO'
                ? 'border-blue-500 bg-blue-500/10'
                : 'border-subtle'
            }`}
          >
            <div className="font-semibold">Professional Mode</div>
            <p className="text-muted mt-1">
              Concise, high-density terminal summaries without introductory terminology copy.
            </p>
          </button>
        </div>
      </section>

      {/* Color Scheme (3-state settings control per modern-web-guidance) */}
      <section className="surface-card p-4 space-y-3">
        <h2 className="text-sm font-semibold">Color Scheme</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <button
            type="button"
            onClick={() => applyTheme('system')}
            className={`flex items-center gap-2 rounded border px-3 py-2.5 font-medium ${
              theme === 'system' ? 'border-blue-500 bg-blue-500/10' : 'border-subtle text-muted'
            }`}
          >
            <Monitor className="h-4 w-4" aria-hidden="true" />
            <span>System (Currently {systemDark ? 'dark' : 'light'})</span>
          </button>
          <button
            type="button"
            onClick={() => applyTheme('dark')}
            className={`flex items-center gap-2 rounded border px-3 py-2.5 font-medium ${
              theme === 'dark' ? 'border-blue-500 bg-blue-500/10' : 'border-subtle text-muted'
            }`}
          >
            <Moon className="h-4 w-4" aria-hidden="true" />
            <span>Dark Terminal</span>
          </button>
          <button
            type="button"
            onClick={() => applyTheme('light')}
            className={`flex items-center gap-2 rounded border px-3 py-2.5 font-medium ${
              theme === 'light' ? 'border-blue-500 bg-blue-500/10' : 'border-subtle text-muted'
            }`}
          >
            <Sun className="h-4 w-4" aria-hidden="true" />
            <span>Light Desk</span>
          </button>
        </div>
      </section>

      {/* Illustrative Tariff Transparency */}
      <section className="surface-card p-4 space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Illustrative Demo Tariff Configuration</h2>
          <span className="text-amber-500 font-medium">{tariff.label}</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 tabular-nums">
          <div className="surface-elevated p-2.5">
            <div className="text-muted">Delivery Brokerage</div>
            <div className="font-semibold">₹{tariff.deliveryBrokeragePct}</div>
          </div>
          <div className="surface-elevated p-2.5">
            <div className="text-muted">Intraday Brokerage</div>
            <div className="font-semibold">0.03% (cap ₹{tariff.intradayMaxBrokeragePerOrder})</div>
          </div>
          <div className="surface-elevated p-2.5">
            <div className="text-muted">Intraday Margin</div>
            <div className="font-semibold">20% (5x illustrative)</div>
          </div>
          <div className="surface-elevated p-2.5">
            <div className="text-muted">Delivery STT</div>
            <div className="font-semibold">0.10%</div>
          </div>
          <div className="surface-elevated p-2.5">
            <div className="text-muted">GST on Fee Base</div>
            <div className="font-semibold">18%</div>
          </div>
          <div className="surface-elevated p-2.5">
            <div className="text-muted">Buy Stamp Duty</div>
            <div className="font-semibold">0.015% (Delivery)</div>
          </div>
        </div>
      </section>

      {/* Account Reset */}
      <section className="surface-card p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div>
          <div className="font-semibold text-sm">Reset Simulated Portfolio</div>
          <p className="text-muted">
            Restores starting cash (₹1,00,000.00), clears orders/analytics, and resets scenario to Normal Market.
          </p>
        </div>
        <button
          type="button"
          onClick={resetAccount}
          className="inline-flex items-center gap-1.5 rounded border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 font-semibold text-rose-400 hover:bg-rose-500/20"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Reset Account
        </button>
      </section>
    </div>
  );
}
