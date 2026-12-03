import type { BivariateMatrixCell } from '../../utils/legendHelpers';
import type { IndicatorDefinition } from '../../types/telemetry';

interface BivariateMatrixLegendProps {
  cells: BivariateMatrixCell[];
  primaryInd: IndicatorDefinition;
  secondaryInd: IndicatorDefinition;
  activeCells: string[];
  hoveredCell: string | null;
  compact?: boolean;
  onToggleCell?: (key: string) => void;
  onHoverCell?: (key: string | null) => void;
}

export function BivariateMatrixLegend({
  cells,
  primaryInd,
  secondaryInd,
  activeCells,
  hoveredCell,
  compact = false,
  onToggleCell,
  onHoverCell,
}: BivariateMatrixLegendProps) {
  const activeDescriptor =
    cells.find((c) => c.key === hoveredCell) ??
    cells.find((c) => activeCells.includes(c.key)) ??
    cells.find((c) => c.key === '2-0');

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2.5">
        {/* Vertical Axis: Elevation / Height */}
        <div className="flex flex-col items-center justify-between self-stretch py-0.5">
          <span className="font-mono text-[8px] font-semibold uppercase tracking-wider text-amber-300">
            ↑ Tinggi
          </span>
          <span className="max-w-[56px] text-center text-[9px] leading-tight text-slate-400">
            {primaryInd.shortLabel}
          </span>
          <span className="font-mono text-[8px] text-slate-500">Rendah</span>
        </div>

        {/* 3x3 Interactive Matrix Grid */}
        <div className="flex-1">
          <div
            role="group"
            aria-label={`Matriks Bivariat 3x3 ${primaryInd.shortLabel} dan ${secondaryInd.shortLabel}`}
            className="grid grid-cols-3 gap-1"
          >
            {cells.map((cell) => {
              const isSelected = activeCells.includes(cell.key);
              const isHovered = hoveredCell === cell.key;
              const isDimmed =
                activeCells.length > 0 && !isSelected && !isHovered;

              if (compact) {
                return (
                  <div
                    key={cell.key}
                    title={`${cell.shortTag}: ${cell.count} wilayah`}
                    className="flex h-6 items-center justify-center rounded font-mono text-[9px] font-semibold tabular-nums text-slate-950/90"
                    style={{ backgroundColor: cell.swatchCss }}
                  >
                    {cell.count}
                  </div>
                );
              }

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => onToggleCell?.(cell.key)}
                  onMouseEnter={() => onHoverCell?.(cell.key)}
                  onMouseLeave={() => onHoverCell?.(null)}
                  aria-pressed={isSelected}
                  aria-label={`${cell.shortTag} (${cell.label}): ${cell.count} wilayah`}
                  className={`flex min-h-[44px] flex-col items-center justify-center rounded-md border font-mono tabular-nums transition-all md:min-h-[30px] ${
                    isSelected
                      ? 'scale-[1.03] border-white ring-1 ring-white/80'
                      : isHovered
                        ? 'border-cyan-200'
                        : 'border-slate-950/50'
                  } ${isDimmed ? 'opacity-35' : 'opacity-100'}`}
                  style={{ backgroundColor: cell.swatchCss }}
                >
                  <span className="text-[11px] font-bold text-slate-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.35)]">
                    {cell.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Horizontal Axis: Color / Secondary */}
          <div className="mt-1 flex items-center justify-between font-mono text-[8px] text-slate-400">
            <span>Rendah</span>
            <span className="truncate px-1 text-[9px] text-cyan-300">
              {secondaryInd.shortLabel} →
            </span>
            <span>Tinggi</span>
          </div>
        </div>
      </div>

      {/* Live Semantic Cell Callout */}
      {activeDescriptor && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-slate-800/90 bg-slate-950/70 px-2 py-1 text-[10px]">
          <span className="flex min-w-0 items-center gap-1.5">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/20"
              style={{ backgroundColor: activeDescriptor.swatchCss }}
            />
            <span className="truncate font-medium text-slate-200">
              {activeDescriptor.shortTag}
            </span>
          </span>
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-cyan-300">
            {activeDescriptor.count} wil
          </span>
        </div>
      )}
    </div>
  );
}
