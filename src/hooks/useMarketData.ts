import { useQuery } from '@tanstack/react-query';
import { getMarketDataProvider } from '@/services/marketDataProvider';

const provider = getMarketDataProvider();

export function useMarketSnapshot() {
  return useQuery({
    queryKey: ['market', 'snapshot'],
    queryFn: () => provider.getMarketSnapshot(),
    staleTime: 60_000,
  });
}

export function useInstrument(symbol: string) {
  return useQuery({
    queryKey: ['market', 'instrument', symbol],
    queryFn: () => provider.getInstrument(symbol),
    enabled: Boolean(symbol),
    staleTime: 60_000,
  });
}

export function useHistoricalPrices(
  symbol: string,
  range: '1D' | '1W' | '1M' | '3M' | '1Y',
) {
  return useQuery({
    queryKey: ['market', 'history', symbol, range],
    queryFn: () => provider.getHistoricalPrices(symbol, range),
    enabled: Boolean(symbol),
    staleTime: 60_000,
  });
}

export function useMarketDepth(symbol: string) {
  return useQuery({
    queryKey: ['market', 'depth', symbol],
    queryFn: () => provider.getMarketDepth(symbol),
    enabled: Boolean(symbol),
    staleTime: 60_000,
  });
}
