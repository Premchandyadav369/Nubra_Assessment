import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  Bookmark,
  Briefcase,
  Compass,
  Cpu,
  FlaskConical,
  LayoutDashboard,
  Layers,
  ListOrdered,
  LogIn,
  LogOut,
  Menu,
  Search,
  Settings,
  Wallet,
  X,
} from 'lucide-react';
import { formatCurrency } from '@/domain/financialEngine';
import { getMarketDataProvider } from '@/services/marketDataProvider';
import { useTradingStore } from '@/stores/useTradingStore';
import type { Instrument } from '@/types/trading';
import { AuthModal } from '@/components/authentication/AuthModal';
import { SimulatedBadge } from '@/components/common/StatusBadge';

const NAV_GROUPS = [
  {
    label: 'Trading desk',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/markets', label: 'Markets', icon: Compass },
      { to: '/stocks/RELIANCE', label: 'Stock detail', icon: Activity },
      { to: '/watchlists', label: 'Watchlists', icon: Bookmark },
      { to: '/orders', label: 'Orders', icon: ListOrdered },
    ],
  },
  {
    label: 'Portfolio',
    items: [
      { to: '/positions', label: 'Positions', icon: Layers },
      { to: '/holdings', label: 'Holdings', icon: Briefcase },
      { to: '/portfolio', label: 'Portfolio', icon: Wallet },
    ],
  },
  {
    label: 'Insights & telemetry',
    items: [
      { to: '/intelligence', label: 'Nubra Intelligence', icon: BookOpen },
      { to: '/notifications', label: 'Notifications', icon: Bell },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Evaluation & system',
    items: [
      { to: '/demo', label: 'Demo controls', icon: FlaskConical },
      { to: '/architecture', label: 'Architecture', icon: Cpu },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/markets': 'Markets',
  '/watchlists': 'Watchlists',
  '/orders': 'Orders',
  '/positions': 'Positions',
  '/holdings': 'Holdings',
  '/portfolio': 'Portfolio',
  '/intelligence': 'Nubra Intelligence',
  '/notifications': 'Notifications',
  '/analytics': 'Product Analytics',
  '/demo': 'Demo Controls',
  '/architecture': 'Architecture Explorer',
  '/settings': 'Settings',
};

function NubraMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-[var(--accent)]"
    >
      <rect x="3" y="13" width="4" height="8" rx="1" fill="currentColor" opacity="0.55" />
      <rect x="10" y="8" width="4" height="13" rx="1" fill="currentColor" opacity="0.8" />
      <rect x="17" y="3" width="4" height="18" rx="1" fill="currentColor" />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const { user, account, marketStatus, setExperienceMode, logoutToDemo } = useTradingStore();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Instrument[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);

  const unreadCount = account.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const path = location.pathname;
    if (path.startsWith('/stocks/')) {
      const sym = decodeURIComponent(path.replace('/stocks/', '')).toUpperCase();
      document.title = `${sym} | NUBRA TRADE DESK`;
    } else {
      const label = ROUTE_TITLES[path] ?? 'Trade Desk';
      document.title = `${label} | NUBRA TRADE DESK`;
    }
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    let active = true;
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    getMarketDataProvider()
      .searchInstruments(q)
      .then((res) => {
        if (active) setSearchResults(res.slice(0, 6));
      });
    return () => {
      active = false;
    };
  }, [searchQuery]);

  const handleSelectInstrument = (symbol: string) => {
    setSearchQuery('');
    setSearchResults([]);
    setSearchFocused(false);
    navigate(`/stocks/${encodeURIComponent(symbol)}`);
  };

  const renderSidebarLinks = (onNavigate?: () => void) => (
    <nav aria-label="Primary" className="px-3 py-3 space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <div className="px-2.5 pb-2 text-xs font-medium text-muted">
            {group.label}
          </div>
          <ul className="space-y-1">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/'}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      `btn-press flex h-9 items-center justify-between rounded-lg px-2.5 text-[13px] font-medium ${
                        isActive
                          ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-subtle shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]'
                          : 'text-secondary hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60 border border-transparent'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0 text-muted" strokeWidth={1.5} aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.to === '/notifications' && unreadCount > 0 && (
                      <span className="font-mono text-[11px] font-medium text-[var(--accent)] tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex flex-col">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      {/* Simulated Environment Disclosure Strip */}
      <div className="border-b border-subtle bg-[var(--bg-deepest)] px-4 py-1.5 text-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <SimulatedBadge label="Simulated trading environment" />
          <span className="text-muted">
            Quotes, tariffs, and fills are deterministic simulations for evaluation
          </span>
        </div>
        <Link to="/demo" className="font-medium text-[var(--accent)] hover:underline">
          Scenario: {account.demoScenario} · Evaluator guide →
        </Link>
      </div>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-[248px] lg:flex-col border-r border-subtle bg-[var(--bg-deepest)] shrink-0">
          <div className="flex items-center gap-2.5 border-b border-subtle px-4 h-14">
            <NubraMark />
            <Link to="/" className="flex flex-col leading-tight">
              <span className="text-sm font-semibold tracking-tight">NUBRA TRADE DESK</span>
              <span className="text-[11px] text-muted">Insight to execution</span>
            </Link>
          </div>
          <div className="flex-1 overflow-y-auto">{renderSidebarLinks()}</div>
          <div className="border-t border-subtle p-4 text-xs space-y-1.5">
            <div className="flex justify-between text-muted">
              <span>Available cash</span>
              <span className="font-medium text-[var(--text-primary)] tabular-nums">
                {formatCurrency(account.availableFunds)}
              </span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Session</span>
              <span className="font-medium text-[var(--text-primary)] truncate max-w-[120px]">
                {user.isDemo ? 'Demo account' : user.fullName}
              </span>
            </div>
            <div className="pt-2 border-t border-subtle flex items-center justify-between">
              <span className="text-muted">Quant companion</span>
              <a
                href="https://riskos-psi.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--accent)] hover:underline"
              >
                RISKOS ↗
              </a>
            </div>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/60"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 w-64 bg-[var(--bg-deepest)] border-r border-subtle flex flex-col h-full">
              <div className="flex items-center justify-between border-b border-subtle px-4 h-14">
                <div className="flex items-center gap-2">
                  <NubraMark />
                  <span className="text-sm font-semibold">NUBRA TRADE DESK</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted hover:bg-[var(--bg-elevated)]"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                {renderSidebarLinks(() => setMobileNavOpen(false))}
              </div>
            </div>
          </div>
        )}

        {/* Main Workspace Column */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Bar */}
          <header className="sticky top-0 z-30 border-b border-subtle bg-[var(--bg-surface)] px-4 min-h-14 py-2 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-1 min-w-[200px] max-w-md">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-subtle text-muted"
              >
                <Menu className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              </button>

              <search className="relative flex-1">
                <label htmlFor="global-stock-search" className="visually-hidden">
                  Search stocks
                </label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  id="global-stock-search"
                  name="q"
                  type="search"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search stocks"
                  className="w-full h-9 rounded-lg border border-subtle bg-[var(--bg-elevated)] pl-9 pr-9 text-xs"
                />
                <kbd
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-subtle bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px] text-muted"
                >
                  /
                </kbd>
                {searchFocused && searchResults.length > 0 && (
                  <ul className="absolute left-0 right-0 mt-1 rounded-lg border border-subtle bg-[var(--bg-surface)] shadow-xl z-50 divide-y divide-[var(--border-subtle)]">
                    {searchResults.map((inst) => (
                      <li key={inst.id}>
                        <button
                          type="button"
                          onMouseDown={() => handleSelectInstrument(inst.symbol)}
                          className="w-full flex items-center justify-between px-3 py-2.5 text-left text-xs hover:bg-[var(--bg-elevated)]"
                        >
                          <div>
                            <span className="font-semibold">{inst.symbol}</span>{' '}
                            <span className="text-muted">{inst.name}</span>
                          </div>
                          <span className="tabular-nums font-medium">₹{inst.price.toFixed(2)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </search>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Beginner / Pro Mode Toggle */}
              <div
                role="group"
                aria-label="Guidance mode"
                className="inline-flex rounded-lg border border-subtle bg-[var(--bg-elevated)] p-0.5 text-xs"
              >
                <button
                  type="button"
                  onClick={() => setExperienceMode('BEGINNER')}
                  aria-pressed={user.experienceMode === 'BEGINNER'}
                  className={`btn-press rounded-md px-2.5 py-1 font-medium ${
                    user.experienceMode === 'BEGINNER'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-muted hover:text-[var(--text-primary)]'
                  }`}
                >
                  Beginner
                </button>
                <button
                  type="button"
                  onClick={() => setExperienceMode('PRO')}
                  aria-pressed={user.experienceMode === 'PRO'}
                  className={`btn-press rounded-md px-2.5 py-1 font-medium ${
                    user.experienceMode === 'PRO'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-muted hover:text-[var(--text-primary)]'
                  }`}
                >
                  Pro
                </button>
              </div>

              {/* Market Status */}
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-subtle bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-secondary">
                <span
                  className={`h-2 w-2 rounded-full ${
                    marketStatus === 'OPEN' ? 'bg-[var(--pos)]' : 'bg-[var(--neg)]'
                  }`}
                  aria-hidden="true"
                />
                {marketStatus === 'OPEN' ? 'Sim NSE open' : 'Sim closed'}
              </span>

              {/* Notifications Link */}
              <Link
                to="/notifications"
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-subtle text-muted hover:text-[var(--text-primary)]"
              >
                <Bell className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 font-mono text-[10px] font-medium text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </Link>

              {/* Auth Control */}
              {user.isDemo ? (
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="btn-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-3 text-xs font-medium hover:border-[var(--accent)]"
                >
                  <LogIn className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  Sign in
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => logoutToDemo()}
                  className="btn-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-subtle bg-[var(--bg-elevated)] px-3 text-xs font-medium hover:border-[var(--neg)]"
                >
                  <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                  {user.fullName} (Sign out)
                </button>
              )}
            </div>
          </header>

          {/* Main Page Content */}
          <main
            id="main-content"
            tabIndex={-1}
            className="flex-1 p-4 md:p-6 max-w-[1440px] w-full mx-auto focus:outline-none"
          >
            {children}
          </main>
        </div>
      </div>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </div>
  );
}
