import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { AppShell } from '@/components/layout/AppShell';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { MarketsPage } from '@/features/markets/MarketsPage';
import { StockDetailPage } from '@/features/instruments/StockDetailPage';
import { WatchlistsPage } from '@/features/watchlists/WatchlistsPage';
import { OrdersPage } from '@/features/orders/OrdersPage';
import { PositionsPage } from '@/features/portfolio/PositionsPage';
import { HoldingsPage } from '@/features/portfolio/HoldingsPage';
import { PortfolioPage } from '@/features/portfolio/PortfolioPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';

const IntelligencePage = lazy(() =>
  import('@/features/intelligence/IntelligencePage').then((m) => ({
    default: m.IntelligencePage,
  })),
);
const AnalyticsPage = lazy(() =>
  import('@/features/analytics/AnalyticsPage').then((m) => ({
    default: m.AnalyticsPage,
  })),
);
const DemoControlsPage = lazy(() =>
  import('@/features/demo/DemoControlsPage').then((m) => ({
    default: m.DemoControlsPage,
  })),
);
const ArchitecturePage = lazy(() =>
  import('@/features/architecture/ArchitecturePage').then((m) => ({
    default: m.ArchitecturePage,
  })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({
    default: m.SettingsPage,
  })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function PageLoader() {
  return (
    <div className="surface-card p-8 text-center text-xs text-muted">
      Loading workspace view...
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AppShell>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/markets" element={<MarketsPage />} />
                <Route path="/stocks/:symbol" element={<StockDetailPage />} />
                <Route path="/watchlists" element={<WatchlistsPage />} />
                <Route path="/orders" element={<OrdersPage />} />
                <Route path="/positions" element={<PositionsPage />} />
                <Route path="/holdings" element={<HoldingsPage />} />
                <Route path="/portfolio" element={<PortfolioPage />} />
                <Route path="/intelligence" element={<IntelligencePage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/demo" element={<DemoControlsPage />} />
                <Route path="/architecture" element={<ArchitecturePage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </AppShell>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
