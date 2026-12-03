import {
  Box,
  Compass,
  Layers,
  Minus,
  Orbit,
  Plus,
  Tag,
} from 'lucide-react';
import type { CameraViewState } from '../../types/telemetry';

interface MapZoomToolbarProps {
  cameraViewState: CameraViewState;
  isAnalyticsLabOpen: boolean;
  showAtlasLabels: boolean;
  autoRotateEnabled: boolean;
  isAutoRotating: boolean;
  onZoomBy: (delta: number) => void;
  onTogglePitch3D: () => void;
  onResetCamera: () => void;
  onToggleAutoRotate: () => void;
  onToggleAtlasLabels: () => void;
  onSwitchTo2D: () => void;
}

export function MapZoomToolbar({
  cameraViewState,
  isAnalyticsLabOpen,
  showAtlasLabels,
  autoRotateEnabled,
  isAutoRotating,
  onZoomBy,
  onTogglePitch3D,
  onResetCamera,
  onToggleAutoRotate,
  onToggleAtlasLabels,
  onSwitchTo2D,
}: MapZoomToolbarProps) {
  const orbitTitle = isAutoRotating
    ? 'Auto-Rotate Aktif — Klik untuk menonaktifkan'
    : autoRotateEnabled
      ? 'Auto-Rotate Siaga (Aktif saat idle) — Klik untuk menonaktifkan'
      : 'Aktifkan Auto-Rotate Kamera Nusantara';

  return (
    <div
      className={`fixed right-3 z-20 flex flex-col items-end gap-2 transition-all duration-200 md:right-4 ${
        isAnalyticsLabOpen ? 'bottom-[348px] hidden md:flex' : 'bottom-24 md:bottom-10'
      }`}
    >
      <div className="hud-panel flex flex-col overflow-hidden rounded-lg">
        <button
          type="button"
          onClick={() => onZoomBy(0.8)}
          aria-label="Perbesar peta"
          title="Perbesar peta"
          className="flex h-11 w-11 items-center justify-center border-b border-slate-800/80 text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-cyan-300 md:h-9 md:w-9"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onZoomBy(-0.8)}
          aria-label="Perkecil peta"
          title="Perkecil peta"
          className="flex h-11 w-11 items-center justify-center border-b border-slate-800/80 text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-cyan-300 md:h-9 md:w-9"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onTogglePitch3D}
          aria-label="Ubah sudut kamera 2D dan 3D"
          title="Toggle 2D / 3D Pitch"
          className="flex h-11 w-11 items-center justify-center border-b border-slate-800/80 text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-cyan-300 md:h-9 md:w-9"
        >
          <Box className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onResetCamera}
          aria-label="Reset pandangan kamera Nusantara"
          title="Reset View Nusantara"
          className="flex h-11 w-11 items-center justify-center border-b border-slate-800/80 text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-cyan-300 md:h-9 md:w-9"
        >
          <Compass className="h-4 w-4" />
        </button>
        <button
          type="button"
          data-testid="toggle-auto-rotate"
          onClick={onToggleAutoRotate}
          aria-pressed={autoRotateEnabled}
          aria-label={orbitTitle}
          title={orbitTitle}
          className={`relative flex h-11 w-11 items-center justify-center border-b border-slate-800/80 transition-colors hover:bg-slate-800/70 md:h-9 md:w-9 ${
            isAutoRotating
              ? 'bg-cyan-500/12 text-cyan-300'
              : autoRotateEnabled
                ? 'text-cyan-400/80 hover:text-cyan-300'
                : 'text-slate-500 hover:text-slate-200'
          }`}
        >
          <Orbit
            className={`h-4 w-4 ${isAutoRotating ? 'animate-[spin_10s_linear_infinite]' : ''}`}
          />
          {isAutoRotating && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_6px_rgba(34,211,238,0.9)]"
            />
          )}
        </button>
        <button
          type="button"
          onClick={onToggleAtlasLabels}
          aria-pressed={showAtlasLabels}
          aria-label={showAtlasLabels ? 'Sembunyikan label peta' : 'Tampilkan label peta'}
          title={showAtlasLabels ? 'Sembunyikan Label Peta' : 'Tampilkan Label Peta'}
          className={`flex h-11 w-11 items-center justify-center border-b border-slate-800/80 transition-colors hover:bg-slate-800/70 md:h-9 md:w-9 ${
            showAtlasLabels
              ? 'text-cyan-300'
              : 'text-slate-500 hover:text-slate-200'
          }`}
        >
          <Tag className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onSwitchTo2D}
          aria-label="Beralih ke mode 2D ringan"
          title="Mode Peta 2D Ringan (Tanpa WebGL)"
          className="flex h-11 w-11 items-center justify-center text-slate-400 transition-colors hover:bg-slate-800/70 hover:text-amber-300 md:h-9 md:w-9"
        >
          <Layers className="h-4 w-4" />
        </button>
      </div>

      {/* Monospace Camera Telemetry Readout (Desktop) */}
      <div
        data-testid="camera-telemetry-readout"
        className="hud-panel hidden rounded-md px-2.5 py-1 font-mono text-[10px] text-slate-400 tabular-nums md:flex md:items-center md:gap-1.5"
      >
        {isAutoRotating && (
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.85)]"
          />
        )}
        <span>
          {cameraViewState.lat.toFixed(2)}° / {cameraViewState.lng.toFixed(2)}° · Z{' '}
          {cameraViewState.zoom.toFixed(1)} · P {Math.round(cameraViewState.pitch)}° · B{' '}
          {Math.round(cameraViewState.bearing)}°
        </span>
      </div>
    </div>
  );
}
