import { useMemo } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Award, GitCompareArrows } from 'lucide-react';
import { getMetricValue } from '../../engine/analyticsEngine';
import { DEFAULT_PEER_METRIC_IDS, findStatisticalPeers } from '../../engine/peerMatcher';
import type { DiagnosticReport } from '../../types/diagnostics';
import type { RegionRecord } from '../../types/telemetry';

interface PeerSuccessBridgeProps {
  record: RegionRecord;
  levelRecords: RegionRecord[];
  report: DiagnosticReport;
  year: number;
}

export function PeerSuccessBridge({
  record,
  levelRecords,
  report,
  year,
}: PeerSuccessBridgeProps) {
  const benchmark = useMemo(() => {
    const targetIpm = getMetricValue(record, 'ipm', year);
    const targetPov = getMetricValue(record, 'kemiskinan', year);
    const targetPdrb = getMetricValue(record, 'pdrb_per_kapita', year);
    const targetConn = getMetricValue(record, 'konektivitas', year);

    // 1. Prefer curated benchmark peer when available and in same level
    let peerRecord = report.peerBenchmarkCode
      ? levelRecords.find(
          (r) => r.bpsCode === report.peerBenchmarkCode && r.bpsCode !== record.bpsCode,
        )
      : undefined;
    let similarityScore: number | null = null;
    let reason = report.peerBenchmarkReason ?? '';

    // 2. Otherwise search top 15 statistical peers for one with higher IPM or lower poverty
    const statisticalPeers = findStatisticalPeers(
      levelRecords,
      record.bpsCode,
      DEFAULT_PEER_METRIC_IDS,
      year,
      15,
    );

    if (peerRecord) {
      const matched = statisticalPeers.find((p) => p.record.bpsCode === peerRecord!.bpsCode);
      similarityScore = matched ? matched.similarityScore : null;
    } else {
      const stronger =
        statisticalPeers.find((p) => {
          const pIpm = p.metricValues.ipm ?? 0;
          const pPov = p.metricValues.kemiskinan ?? 100;
          return pIpm > targetIpm + 0.5 || pPov < targetPov - 1.0;
        }) ?? statisticalPeers[0];

      if (stronger) {
        peerRecord = stronger.record;
        similarityScore = stronger.similarityScore;
        reason = `Memiliki profil makro mirip (${stronger.similarityScore.toFixed(0)}% kesamaan Z-score), namun mencatat konversi kualitas manusia dan pengentasan kemiskinan lebih unggul.`;
      }
    }

    if (!peerRecord) return null;

    const peerIpm = getMetricValue(peerRecord, 'ipm', year);
    const peerPov = getMetricValue(peerRecord, 'kemiskinan', year);
    const peerPdrb = getMetricValue(peerRecord, 'pdrb_per_kapita', year);
    const peerConn = getMetricValue(peerRecord, 'konektivitas', year);

    return {
      peerRecord,
      similarityScore,
      reason,
      deltas: [
        {
          label: 'IPM',
          target: targetIpm.toFixed(2),
          peer: peerIpm.toFixed(2),
          diff: peerIpm - targetIpm,
          diffText: `${peerIpm - targetIpm >= 0 ? '+' : ''}${(peerIpm - targetIpm).toFixed(2)} pt`,
          peerBetter: peerIpm >= targetIpm,
        },
        {
          label: 'Kemiskinan',
          target: `${targetPov.toFixed(1)}%`,
          peer: `${peerPov.toFixed(1)}%`,
          diff: peerPov - targetPov,
          diffText: `${peerPov - targetPov >= 0 ? '+' : ''}${(peerPov - targetPov).toFixed(1)} pp`,
          peerBetter: peerPov <= targetPov,
        },
        {
          label: 'Konektivitas',
          target: targetConn.toFixed(1),
          peer: peerConn.toFixed(1),
          diff: peerConn - targetConn,
          diffText: `${peerConn - targetConn >= 0 ? '+' : ''}${(peerConn - targetConn).toFixed(1)}`,
          peerBetter: peerConn >= targetConn,
        },
        {
          label: 'PDRB / Kapita',
          target: `${targetPdrb.toFixed(1)} Jt`,
          peer: `${peerPdrb.toFixed(1)} Jt`,
          diff: peerPdrb - targetPdrb,
          diffText: `${peerPdrb - targetPdrb >= 0 ? '+' : ''}${(peerPdrb - targetPdrb).toFixed(1)} Jt`,
          peerBetter: peerPdrb >= targetPdrb,
        },
      ],
    };
  }, [record, levelRecords, report.peerBenchmarkCode, report.peerBenchmarkReason, year]);

  if (!benchmark) return null;

  const { peerRecord, similarityScore, reason, deltas } = benchmark;

  return (
    <div
      data-testid="peer-success-bridge"
      data-showcase-id="dossier-peer-bridge"
      className="break-inside-avoid rounded-2xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
            <Award className="h-3.5 w-3.5" />
            <span>BELAJAR DARI DAERAH KEMBARAN (PEER SUKSES)</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-bold text-[#111111]">
              Benchmark: {peerRecord.name}
            </h3>
            <span className="rounded-md border border-[#E5E4DF] bg-[#F7F6F3] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#52525B] tabular-nums">
              BPS {peerRecord.bpsCode} · {peerRecord.provinceName}
            </span>
            {similarityScore !== null && (
              <span className="rounded-md border border-[#99F6E4] bg-[#F0FDFA] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#0F766E] tabular-nums">
                Kemiripan {similarityScore.toFixed(0)}%
              </span>
            )}
          </div>
          <p className="mt-1.5 max-w-3xl text-xs leading-relaxed text-[#52525B]">{reason}</p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <Link
            to={`/compare?codes=${record.bpsCode},${peerRecord.bpsCode}`}
            data-testid="peer-bridge-compare-link"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#111111] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#27272A]"
          >
            <GitCompareArrows className="h-3.5 w-3.5" />
            <span>Bandingkan Head-to-Head</span>
          </Link>
          <Link
            to={`/region/${peerRecord.bpsCode}`}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] px-3.5 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111]/40"
          >
            <span>Dossier Peer</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Numeric Gap Strip */}
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {deltas.map((d) => (
          <div
            key={d.label}
            className="rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-3"
          >
            <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
              {d.label}
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-1 font-mono text-xs tabular-nums">
              <span className="text-[#52525B]">{d.target}</span>
              <span className="text-[#A1A1AA]">→</span>
              <span className="font-bold text-[#111111]">{d.peer}</span>
            </div>
            <div
              className={`mt-1 font-mono text-[10px] font-semibold tabular-nums ${
                d.peerBetter ? 'text-[#047857]' : 'text-[#71717A]'
              }`}
            >
              Selisih Peer: {d.diffText}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
