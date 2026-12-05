import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { ArrowLeft, ArrowUpRight, BookOpen } from 'lucide-react';
import { getScrollyArticle, SCROLLY_ARTICLES } from '../data/scrollyArticles';
import { PROVINCES_DATA } from '../data/provincesSeed';
import { findRecordByCode } from '../data/indonesiaGeo';
import { BASELINE_HISTORICAL_YEAR, getIndicator } from '../data/indicators';
import { computeRegionStats, getMetricValue } from '../engine/analyticsEngine';
import { interpolateRamp, valueToPerceptualRatio } from '../utils/colorScales';
import { useEChartsInstance } from '../hooks/useEChartsInstance';
import { VectorIndonesiaMap } from '../components/map/VectorIndonesiaMap';
import { smoothScrollElement, useShowcaseAction } from '../utils/showcaseBridge';

export function StoryReaderPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();

  const article = useMemo(
    () => (slug ? getScrollyArticle(slug) : SCROLLY_ARTICLES[0]),
    [slug],
  );

  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const stepRefs = useRef<(HTMLElement | null)[]>([]);
  const chartRef = useRef<HTMLDivElement | null>(null);
  const chartInstanceRef = useEChartsInstance(chartRef);

  const year = BASELINE_HISTORICAL_YEAR;

  useEffect(() => {
    setActiveStepIdx(0);
  }, [slug]);

  useShowcaseAction((event) => {
    if (event.type !== 'story:scroll-step' || !article) return;
    const clamped = Math.max(0, Math.min(article.steps.length - 1, event.stepIndex));
    setActiveStepIdx(clamped);
    smoothScrollElement(stepRefs.current[clamped], 'center');
  });

  // IntersectionObserver syncs narrative scroll steps with sticky SVG map & ECharts stage
  useEffect(() => {
    if (!article || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.stepIndex);
            if (Number.isFinite(idx)) {
              setActiveStepIdx(idx);
            }
          }
        }
      },
      { rootMargin: '-30% 0px -45% 0px', threshold: 0.15 },
    );

    stepRefs.current.forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, [article]);

  const activeStep = article?.steps[activeStepIdx] ?? article?.steps[0];

  const fillByProvinceCode = useMemo(() => {
    if (!activeStep) return {};
    const ind = getIndicator(activeStep.mapMetricId);
    const stats = computeRegionStats(PROVINCES_DATA, activeStep.mapMetricId, year);
    const map: Record<string, string> = {};
    for (const p of PROVINCES_DATA) {
      const val = getMetricValue(p, activeStep.mapMetricId, year);
      const t = valueToPerceptualRatio(val, stats);
      const [r, g, b] = interpolateRamp(t, ind.polarity, 200, 'standard');
      map[p.bpsCode] = `rgba(${r},${g},${b},0.68)`;
    }
    return map;
  }, [activeStep, year]);

  // Reactive ECharts step bar chart
  useEffect(() => {
    const chart = chartInstanceRef.current;
    if (!chart || !activeStep) return;

    const ind = getIndicator(activeStep.chartMetricId);
    const records = activeStep.chartRegionCodes
      .map((c) => findRecordByCode(c, 'regency') ?? findRecordByCode(c, 'province'))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));

    chart.setOption(
      {
        animationDuration: 360,
        grid: { left: 46, right: 14, top: 24, bottom: 44 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: '#0B1120',
          borderColor: '#334155',
          textStyle: { color: '#E2E8F0', fontSize: 11, fontFamily: 'JetBrains Mono' },
        },
        xAxis: {
          type: 'category',
          data: records.map((r) =>
            r.name.replace(/^Kabupaten\s+/i, 'Kab. ').replace(/^Kota\s+/i, ''),
          ),
          axisLine: { lineStyle: { color: '#334155' } },
          axisLabel: { color: '#CBD5E1', fontSize: 10, rotate: 14 },
        },
        yAxis: {
          type: 'value',
          name: ind.unit,
          nameTextStyle: { color: '#64748B', fontSize: 9, fontFamily: 'JetBrains Mono' },
          splitLine: { lineStyle: { color: 'rgba(148,163,184,0.1)' } },
          axisLabel: { color: '#94A3B8', fontSize: 10, fontFamily: 'JetBrains Mono' },
        },
        series: [
          {
            type: 'bar',
            barMaxWidth: 34,
            data: records.map((r, i) => ({
              value: Number(getMetricValue(r, activeStep.chartMetricId, year).toFixed(2)),
              itemStyle: {
                color: i === 0 ? '#22D3EE' : i === 1 ? '#F59E0B' : '#64748B',
                borderRadius: [5, 5, 0, 0],
              },
            })),
          },
        ],
      },
      true,
    );
  }, [activeStep, year, chartInstanceRef]);

  if (!article || !activeStep) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="font-display text-xl font-bold text-slate-100">
          Esai Tidak Ditemukan
        </h1>
        <Link
          to="/stories"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-950"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Daftar Esai
        </Link>
      </div>
    );
  }

  const mapInd = getIndicator(activeStep.mapMetricId);
  const chartInd = getIndicator(activeStep.chartMetricId);

  return (
    <div
      data-testid="story-reader-page"
      className="bg-carto-grid min-h-[100dvh] w-full"
    >
      <div className="mx-auto max-w-[1360px] px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Article Header */}
        <header className="mb-6 border-b border-slate-800/80 pb-5">
          <Link
            to="/stories"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-400 hover:text-cyan-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Semua Esai Data</span>
          </Link>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span
              className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${article.accentClass}`}
            >
              {article.kicker}
            </span>
            <span className="font-mono text-[10px] text-slate-500">
              {article.readingTimeMin} MENIT BACA · 0 WEBGL2 STAGE
            </span>
          </div>

          <h1 className="mt-2 max-w-3xl font-display text-2xl font-bold leading-tight text-slate-50 sm:text-3xl">
            {article.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">{article.subtitle}</p>

          {/* Interactive Chapter Jump Bar */}
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {article.steps.map((st, idx) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setActiveStepIdx(idx);
                  stepRefs.current[idx]?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                  });
                }}
                className={`min-h-[34px] rounded-lg border px-2.5 font-mono text-[11px] transition-colors ${
                  idx === activeStepIdx
                    ? 'border-cyan-400/70 bg-cyan-500/15 font-semibold text-cyan-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
                }`}
              >
                0{idx + 1}
              </button>
            ))}
          </div>
        </header>

        {/* SPLIT SCROLLYTELLING LAYOUT */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* STICKY VISUAL STAGE (Top-pinned on mobile, Right-sticky on desktop) */}
          <aside
            data-showcase-id="story-sticky-stage"
            className="sticky top-2 z-20 order-1 space-y-3 lg:sticky lg:top-6 lg:order-2 lg:col-span-7"
          >
            <div className="tactical-card rounded-2xl p-3.5 sm:p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-cyan-400">
                    {activeStep.chapterLabel} · Peta {mapInd.shortLabel}
                  </div>
                  <div className="text-xs font-semibold text-slate-200">
                    {activeStep.takeawayMetric.label}:{' '}
                    <span className="font-mono text-cyan-300">
                      {activeStep.takeawayMetric.value}
                    </span>
                  </div>
                </div>
                <BookOpen className="h-4 w-4 text-slate-500" />
              </div>

              <div className="overflow-hidden rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] p-1.5">
                <VectorIndonesiaMap
                  fillByProvinceCode={fillByProvinceCode}
                  highlightedCodes={activeStep.highlightProvinces}
                  beacons={activeStep.beacons}
                  onBeaconClick={(code) => navigate(`/region/${code}`)}
                  className="aspect-[16/7.6] w-full max-h-[26dvh] lg:max-h-[300px]"
                />
              </div>

              {/* Reactive Step ECharts Bar */}
              <div className="mt-3 hidden border-t border-slate-800/80 pt-3 sm:block">
                <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-slate-400">
                  <span>BUKTI DATA: {chartInd.label.toUpperCase()} ({year})</span>
                  <span>{chartInd.unit}</span>
                </div>
                <div ref={chartRef} className="h-[195px] w-full" />
              </div>
            </div>
          </aside>

          {/* NARRATIVE SCROLL STEPS (Left Column on Desktop) */}
          <div className="order-2 space-y-5 pb-16 lg:order-1 lg:col-span-5">
            {article.steps.map((step, idx) => {
              const isActive = idx === activeStepIdx;
              return (
                <article
                  key={step.id}
                  ref={(el) => {
                    stepRefs.current[idx] = el;
                  }}
                  data-step-index={idx}
                  data-showcase-id={`story-step-${idx}`}
                  onClick={() => setActiveStepIdx(idx)}
                  className={`cursor-pointer rounded-2xl border p-5 transition-all duration-200 ${
                    isActive
                      ? 'border-cyan-400/70 bg-slate-900/95 shadow-[0_0_28px_rgba(34,211,238,0.12)]'
                      : 'border-slate-800/80 bg-slate-950/60 opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="font-semibold text-cyan-300">
                      {step.chapterLabel}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 ${
                        step.takeawayMetric.tone === 'amber'
                          ? 'bg-amber-500/15 text-amber-300'
                          : step.takeawayMetric.tone === 'emerald'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : step.takeawayMetric.tone === 'rose'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-cyan-500/15 text-cyan-300'
                      }`}
                    >
                      {step.takeawayMetric.value}
                    </span>
                  </div>

                  <h2 className="mt-2 font-display text-lg font-bold leading-snug text-slate-100">
                    {step.headline}
                  </h2>

                  <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                    {step.body}
                  </p>

                  {step.cta && (
                    <div className="mt-4 pt-2">
                      <Link
                        to={step.cta.to}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-300"
                      >
                        <span>{step.cta.label}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default StoryReaderPage;
