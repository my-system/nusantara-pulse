import { useEffect, useRef } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import { useEChartsInstance } from '../../hooks/useEChartsInstance';

interface EChartsPanelProps {
  option: EChartsCoreOption;
  className?: string;
  height?: number;
  ariaLabel?: string;
  testId?: string;
  onPointClick?: (params: { data?: unknown; name?: string; seriesName?: string }) => void;
  onRegisterExport?: (exporter: (() => string | null) | null) => void;
}

export function EChartsPanel({
  option,
  className = '',
  height = 340,
  ariaLabel,
  testId,
  onPointClick,
  onRegisterExport,
}: EChartsPanelProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useEChartsInstance(containerRef);
  const clickHandlerRef = useRef(onPointClick);
  clickHandlerRef.current = onPointClick;

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed()) return;
    chart.setOption(option, { notMerge: true, lazyUpdate: true });
  }, [option, chartRef]);

  useEffect(() => {
    if (!onRegisterExport) return;
    onRegisterExport(() => {
      const chart = chartRef.current;
      if (!chart || chart.isDisposed()) return null;
      return chart.getDataURL({
        type: 'png',
        pixelRatio: 2,
        backgroundColor: '#FFFFFF',
      });
    });
    return () => {
      onRegisterExport(null);
    };
  }, [onRegisterExport, chartRef]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed()) return;

    const handleClick = (params: { data?: unknown; name?: string; seriesName?: string }) => {
      clickHandlerRef.current?.(params);
    };
    chart.on('click', handleClick);
    return () => {
      if (!chart.isDisposed()) {
        chart.off('click', handleClick);
      }
    };
  }, [chartRef]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      data-testid={testId}
      style={{ height: `${height}px` }}
      className={`w-full ${className}`}
    />
  );
}
