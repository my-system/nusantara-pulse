import { useMemo } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Radar } from 'lucide-react';
import { REGENCIES_DATA } from '../../data/regenciesSeed';
import { getArchetypeDistribution } from '../../engine/diagnosticEngine';
import { ARCHETYPE_TONE } from '../diagnostics/archetypeStyles';

interface NationalProblemRadarProps {
  year: number;
}

export function NationalProblemRadar({ year }: NationalProblemRadarProps) {
  const distribution = useMemo(() => {
    const all = getArchetypeDistribution(REGENCIES_DATA, year);
    // Highlight top 4 structural bottlenecks (non-balanced first, then fill up to 4)
    const bottlenecks = all.filter((item) => item.archetypeId !== 'balanced-growth' && item.count > 0);
    const balanced = all.find((item) => item.archetypeId === 'balanced-growth');
    const topFour = bottlenecks.slice(0, 4);
    if (topFour.length < 4 && balanced && balanced.count > 0) {
      topFour.push(balanced);
    }
    return {
      topFour,
      balancedCount: balanced?.count ?? 0,
      total: REGENCIES_DATA.length,
    };
  }, [year]);

  return (
    <section
      aria-label="Peta Masalah Nasional"
      data-testid="national-problem-radar"
      data-showcase-id="overview-radar-extractive"
      className="rounded-xl border border-[#E5E4DF] bg-white p-5 shadow-[0_1px_2px_rgba(17,17,17,0.03)]"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B8652B]">
            <Radar className="h-3.5 w-3.5" />
            <span>RADAR MASALAH NASIONAL · HRV GROWTH DIAGNOSTICS ({year})</span>
          </div>
          <h2 className="mt-1 font-display text-base font-bold tracking-tight text-[#111111]">
            Peta Masalah Struktural ({distribution.total} Kab/Kota)
          </h2>
          <p className="mt-0.5 text-xs text-[#71717A]">
            Klik arketipe hambatan utama untuk menyaring daerah terdampak beserta playbook aksinya.
          </p>
        </div>

        <Link
          to="/rankings"
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#E5E4DF] bg-[#FAF9F6] px-3 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111]"
        >
          <span>Lihat Semua 7 Arketipe</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {distribution.topFour.map((item) => {
          const tone = ARCHETYPE_TONE[item.archetypeId];
          return (
            <Link
              key={item.archetypeId}
              to={`/rankings?archetype=${item.archetypeId}`}
              data-testid={`radar-card-${item.archetypeId}`}
              className="group flex flex-col justify-between rounded-xl border border-[#ECEAE4] bg-[#FAF9F6] p-4 transition-all hover:border-[#111111]/40 hover:bg-white"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold ${tone.badgeBg} ${tone.badgeBorder} ${tone.badgeText}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${tone.dotBg}`} />
                    {item.shortLabel}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#A1A1AA] transition-transform group-hover:translate-x-0.5 group-hover:text-[#111111]" />
                </div>

                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <div className="font-mono text-2xl font-bold tracking-tight text-[#111111] tabular-nums">
                    {item.count}
                    <span className="ml-1 text-xs font-medium text-[#71717A]">daerah</span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-[#52525B] tabular-nums">
                    {item.sharePct.toFixed(1)}%
                  </span>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E5E4DF]">
                  <div
                    className={`h-full rounded-full ${tone.accentBar}`}
                    style={{ width: `${Math.max(6, Math.min(100, item.sharePct))}%` }}
                  />
                </div>
              </div>

              <div className="mt-2.5 truncate text-[11px] font-medium text-[#52525B] group-hover:text-[#111111]">
                {item.label}
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
