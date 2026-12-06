import { useEffect, useRef, useState } from 'react';
import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  type IChartApi,
} from 'lightweight-charts';
import type { HistoricalCandle } from '@/types/trading';

interface PriceChartProps {
  candles: HistoricalCandle[];
  symbol: string;
  height?: number;
  mode?: 'candlestick' | 'area';
  positive?: boolean;
}

export function PriceChart({
  candles,
  symbol,
  height = 320,
  mode = 'candlestick',
  positive = true,
}: PriceChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [hoverCandle, setHoverCandle] = useState<HistoricalCandle | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || candles.length === 0) return;

    const isDark =
      document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') === 'dark' ||
      (document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') !== 'light' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    const textColor = isDark ? '#94a3b8' : '#475569';
    const gridColor = isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.07)';

    const chart = createChart(container, {
      width: container.clientWidth,
      height,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor,
        fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
      },
      grid: {
        vertLines: { color: gridColor },
        horzLines: { color: gridColor },
      },
      rightPriceScale: {
        borderColor: gridColor,
      },
      timeScale: {
        borderColor: gridColor,
        timeVisible: true,
      },
      crosshair: {
        mode: 1,
      },
    });

    chartRef.current = chart;

    if (mode === 'candlestick') {
      const series = chart.addSeries(CandlestickSeries, {
        upColor: '#10b981',
        downColor: '#ef4444',
        borderVisible: false,
        wickUpColor: '#10b981',
        wickDownColor: '#ef4444',
      });
      series.setData(
        candles.map((c) => ({
          time: c.time,
          open: c.open,
          high: c.high,
          low: c.low,
          close: c.close,
        })),
      );
    } else {
      const lineColor = positive ? '#10b981' : '#ef4444';
      const areaSeries = chart.addSeries(AreaSeries, {
        lineColor,
        topColor: positive ? 'rgba(16, 185, 129, 0.28)' : 'rgba(239, 68, 68, 0.28)',
        bottomColor: 'rgba(0, 0, 0, 0)',
        lineWidth: 2,
      });
      areaSeries.setData(candles.map((c) => ({ time: c.time, value: c.close })));
    }

    const volumeSeries = chart.addSeries(HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: '',
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });
    volumeSeries.setData(
      candles.map((c) => ({
        time: c.time,
        value: c.volume,
        color:
          c.close >= c.open
            ? 'rgba(16, 185, 129, 0.25)'
            : 'rgba(239, 68, 68, 0.25)',
      })),
    );

    chart.timeScale().fitContent();

    chart.subscribeCrosshairMove((param) => {
      if (!param.time) {
        setHoverCandle(null);
        return;
      }
      const match = candles.find((c) => c.time === String(param.time));
      setHoverCandle(match ?? null);
    });

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        chart.applyOptions({ width: Math.floor(entry.contentRect.width) });
      }
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      chart.remove();
      chartRef.current = null;
    };
  }, [candles, height, mode, positive]);

  const active = hoverCandle ?? candles[candles.length - 1];

  if (candles.length === 0) {
    return (
      <div
        className="flex items-center justify-center rounded border border-subtle text-sm text-muted"
        style={{ height }}
      >
        No historical chart data available for {symbol}.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {active && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted tabular-nums">
          <span className="font-semibold text-[var(--text-primary)]">{active.time}</span>
          <span>O: ₹{active.open.toFixed(2)}</span>
          <span>H: ₹{active.high.toFixed(2)}</span>
          <span>L: ₹{active.low.toFixed(2)}</span>
          <span>C: ₹{active.close.toFixed(2)}</span>
          <span>Vol: {active.volume.toLocaleString('en-IN')}</span>
        </div>
      )}
      <div
        ref={containerRef}
        className="w-full"
        aria-label={`${symbol} simulated historical price chart`}
      />
    </div>
  );
}
