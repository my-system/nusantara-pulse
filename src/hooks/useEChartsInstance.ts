import { useEffect, useRef, type RefObject } from 'react';
import type { ECharts } from 'echarts/core';
import { echarts } from '../utils/echartsSetup';

/**
 * Shared ECharts lifecycle hook eliminating init/resize/dispose boilerplate
 * across Scatter, Histogram, Radar, and Sparkline components.
 */
export function useEChartsInstance(
  containerRef: RefObject<HTMLDivElement | null>,
): RefObject<ECharts | null> {
  const chartRef = useRef<ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el);
    chartRef.current = chart;

    const handleResize = () => {
      if (!chart.isDisposed()) {
        chart.resize();
      }
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(handleResize);
      ro.observe(el);
    }
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      ro?.disconnect();
      if (!chart.isDisposed()) {
        chart.dispose();
      }
      chartRef.current = null;
    };
  }, [containerRef]);

  return chartRef;
}
