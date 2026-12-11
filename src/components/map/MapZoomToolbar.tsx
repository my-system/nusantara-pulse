import {
  Box,
  Compass,
  Layers,
  Minus,
  Mountain,
  Orbit,
  Plus,
  Tag,
} from 'lucide-react';
import type {
  CameraViewState,
  GeographicLodTier,
  MapSurfaceMode,
} from '../../types/telemetry';
import { getLodTierLabel } from '../../utils/geographicLod';

interface MapZoomToolbarProps {
  cameraViewState: CameraViewState;
  isAnalyticsLabOpen: boolean;
  isRegionDrawerOpen?: boolean;
  showAtlasLabels: boolean;
  autoRotateEnabled: boolean;
  isAutoRotating: boolean;
  mapSurfaceMode?: MapSurfaceMode;
  lodTier?: GeographicLodTier;
  onZoomBy: (delta: number) => void;
  onTogglePitch3D: () => void;
  onResetCamera: () => void;
  onToggleAutoRotate: () => void;
  onToggleAtlasLabels: () => void;
  onToggleTerrainMode?: () => void;
  onSwitchTo2D: () => void;
}

export function MapZoomToolbar({
  cameraViewState,
  isAnalyticsLabOpen,
  isRegionDrawerOpen = false,
  showAtlasLabels,
  autoRotateEnabled,
  isAutoRotating,
  mapSurfaceMode = 'auto',
  lodTier = 'macro',
  onZoomBy,
  onTogglePitch3D,
  onResetCamera,
  onToggleAutoRotate,
  onToggleAtlasLabels,
  onToggleTerrainMode,
  onSwitchTo2D,
}: MapZoomToolbarProps) {
  const orbitTitle = isAutoRotating
    ? 'Auto-Rotate Aktif — Klik untuk menonaktifkan'
    : autoRotateEnabled
      ? 'Auto-Rotate Siaga (Aktif saat idle) — Klik untuk menonaktifkan'
      : 'Aktifkan Auto-Rotate Kamera Nusantara';

  return (
    <div
      className={`fixed z-20 flex flex-col items-end gap-2 transition-all duration-200 ${
        isRegionDrawerOpen ? 'right-3 md:right-[412px]' : 'right-3 md:right-4'
      } ${
        isAnalyticsLabOpen ? 'bottom-[348px] hidden md:flex' : 'bottom-[124px] md:bottom-10'
      }`}
    >
      <div className="hud-panel flex flex-col overflow-hidden rounded-lg">
        <button
          type="button"
          onClick={() => onZoomBy(0.8)}
          aria-label="Perbesar peta"
          title="Perbesar peta"
          className="flex h-11 w-11 items-center justify-center border-b border-[#E5E4DF] text-[#52525B] transition-colors hover:bg-[#F2F0EB] hover:text-[#111111] md:h-9 md:w-9"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onZoomBy(-0.8)}
          aria-label="Perkecil peta"
          title="Perkecil peta"
          className="flex h-11 w-11 items-center justify-center border-b border-[#E5E4DF] text-[#52525B] transition-colors hover:bg-[#F2F0EB] hover:text-[#111111] md:h-9 md:w-9"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onTogglePitch3D}
          aria-label="Ubah sudut kamera 2D dan 3D"
          title="Toggle 2D / 3D Pitch"
          className="flex h-11 w-11 items-center justify-center border-b border-[#E5E4DF] text-[#52525B] transition-colors hover:bg-[#F2F0EB] hover:text-[#111111] md:h-9 md:w-9"
        >
          <Box className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onResetCamera}
          aria-label="Reset pandangan kamera Nusantara"
          title="Reset View Nusantara"
          className="flex h-11 w-11 items-center justify-center border-b border-[#E5E4DF] text-[#52525B] transition-colors hover:bg-[#F2F0EB] hover:text-[#111111] md:h-9 md:w-9"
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
          className={`relative flex h-11 w-11 items-center justify-center border-b border-[#E5E4DF] transition-colors hover:bg-[#F2F0EB] md:h-9 md:w-9 ${
            isAutoRotating
              ? 'bg-[#B8652B]/12 text-[#B8652B]'
              : autoRotateEnabled
                ? 'text-[#B8652B] hover:text-[#9A4E1C]'
                : 'text-[#8A8A94] hover:text-[#111111]'
          }`}
        >
          <Orbit
            className={`h-4 w-4 ${isAutoRotating ? 'animate-[spin_10s_linear_infinite]' : ''}`}
          />
          {isAutoRotating && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#B8652B]"
            />
          )}
        </button>
        <button
          type="button"
          onClick={onToggleAtlasLabels}
          aria-pressed={showAtlasLabels}
          aria-label={showAtlasLabels ? 'Sembunyikan label peta' : 'Tampilkan label peta'}
          title={showAtlasLabels ? 'Sembunyikan Label Peta' : 'Tampilkan Label Peta'}
          className={`flex h-11 w-11 items-center justify-center border-b border-[#E5E4DF] transition-colors hover:bg-[#F2F0EB] md:h-9 md:w-9 ${
            showAtlasLabels
              ? 'text-[#111111]'
              : 'text-[#8A8A94] hover:text-[#111111]'
          }`}
        >
          <Tag className="h-4 w-4" />
        </button>
        {onToggleTerrainMode && (
          <button
            type="button"
            data-testid="toggle-terrain-mode"
            onClick={onToggleTerrainMode}
            aria-pressed={mapSurfaceMode === 'terrain'}
            aria-label={
              mapSurfaceMode === 'terrain'
                ? 'Nonaktifkan Topografi 3D & Hillshade'
                : 'Aktifkan Topografi 3D & Hillshade'
            }
            title="Toggle Topografi 3D & Hillshade"
            className={`relative flex h-11 w-11 items-center justify-center border-b border-[#E5E4DF] transition-colors hover:bg-[#F2F0EB] md:h-9 md:w-9 ${
              mapSurfaceMode === 'terrain'
                ? 'bg-[#B8652B]/12 text-[#B8652B]'
                : 'text-[#52525B] hover:text-[#111111]'
            }`}
          >
            <Mountain className="h-4 w-4" />
            {mapSurfaceMode === 'terrain' && (
              <span
                aria-hidden="true"
                className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-[#B8652B]"
              />
            )}
          </button>
        )}
        <button
          type="button"
          onClick={onSwitchTo2D}
          aria-label="Beralih ke mode 2D ringan"
          title="Mode Peta 2D Ringan (Tanpa WebGL)"
          className="flex h-11 w-11 items-center justify-center text-[#52525B] transition-colors hover:bg-[#F2F0EB] hover:text-[#B8652B] md:h-9 md:w-9"
        >
          <Layers className="h-4 w-4" />
        </button>
      </div>

      {/* Monospace Camera Telemetry Readout (Desktop) */}
      <div
        data-testid="camera-telemetry-readout"
        className="hud-panel hidden rounded-md px-2.5 py-1 font-mono text-[10px] text-[#52525B] tabular-nums md:flex md:items-center md:gap-1.5"
      >
        {isAutoRotating && (
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-[#B8652B]"
          />
        )}
        <span
          data-testid="lod-tier-badge"
          className={`font-semibold tracking-wide ${
            lodTier !== 'macro' ? 'text-[#B8652B]' : 'text-[#111111]'
          }`}
        >
          {getLodTierLabel(lodTier)}
        </span>
        <span aria-hidden="true" className="text-[#A1A1AA]">
          ·
        </span>
        <span>
          {isRegionDrawerOpen
            ? `Z ${cameraViewState.zoom.toFixed(1)}`
            : `${cameraViewState.lat.toFixed(2)}° / ${cameraViewState.lng.toFixed(2)}° · Z ${cameraViewState.zoom.toFixed(1)} · P ${Math.round(cameraViewState.pitch)}° · B ${Math.round(cameraViewState.bearing)}°`}
        </span>
      </div>
    </div>
  );
}
