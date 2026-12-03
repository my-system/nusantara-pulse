import { AlertTriangle, Layers, RotateCcw } from 'lucide-react';

interface WebGLRecoveryModalProps {
  onRestore3D: () => void;
  onUse2D: () => void;
}

export function WebGLRecoveryModal({
  onRestore3D,
  onUse2D,
}: WebGLRecoveryModalProps) {
  return (
    <div
      role="alert"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060A12]/85 p-4"
    >
      <div className="hud-panel max-w-md rounded-xl p-6 text-center">
        <AlertTriangle className="mx-auto h-9 w-9 text-amber-400" />
        <h2 className="mt-3 text-base font-semibold text-slate-100">
          Konteks GPU WebGL Terputus
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          Driver grafis perangkat melakukan reset memori. Anda dapat
          memulihkan kanvas 3D atau beralih ke peta vektor 2D ringan tanpa
          kehilangan data analisis.
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onRestore3D}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Pulihkan Kanvas 3D
          </button>
          <button
            type="button"
            onClick={onUse2D}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500"
          >
            <Layers className="h-3.5 w-3.5" />
            Gunakan Mode 2D Ringan
          </button>
        </div>
      </div>
    </div>
  );
}
