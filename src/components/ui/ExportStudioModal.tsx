import { useEffect, useRef, useState } from 'react';
import { Check, Download, Monitor, Smartphone, X } from 'lucide-react';
import {
  composeExportImage,
  type ExportAspectRatio,
} from '../../utils/studioExport';
import {
  downloadCanvasAsPng,
  slugifyRegionName,
} from '../../features/interactive/raporCanvasRenderer';
import { useTelemetryStore } from '../../store/useTelemetryStore';

export interface ExportStudioModalProps {
  open: boolean;
  onClose: () => void;
  sourceDataUrl: string;
  title: string;
  subtitle: string;
  year: number;
  sourceLabel: string;
  filenamePrefix?: string;
  defaultRatio?: ExportAspectRatio;
  contentBg?: string;
}

export function ExportStudioModal({
  open,
  onClose,
  sourceDataUrl,
  title,
  subtitle,
  year,
  sourceLabel,
  filenamePrefix = 'nusantara-pulse-export',
  defaultRatio = '16:9',
  contentBg = '#FFFFFF',
}: ExportStudioModalProps) {
  const isShowcaseMode = useTelemetryStore((s) => s.isShowcaseMode);
  const [aspectRatio, setAspectRatio] = useState<ExportAspectRatio>(defaultRatio);
  const [showWatermark, setShowWatermark] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string>('');
  const composedCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (open) {
      setAspectRatio(defaultRatio);
      setDownloaded(false);
    }
  }, [open, defaultRatio]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (useTelemetryStore.getState().isShowcaseMode) return;
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !sourceDataUrl) return;
    let active = true;
    setRendering(true);

    void composeExportImage({
      sourceDataUrl,
      aspectRatio,
      title,
      subtitle,
      year,
      sourceLabel,
      showWatermark,
      contentBg,
    }).then((canvas) => {
      if (!active) return;
      composedCanvasRef.current = canvas;
      try {
        setPreviewDataUrl(canvas.toDataURL('image/png'));
      } catch {
        setPreviewDataUrl('');
      }
      setRendering(false);
    });

    return () => {
      active = false;
    };
  }, [open, sourceDataUrl, aspectRatio, title, subtitle, year, sourceLabel, showWatermark, contentBg]);

  if (!open) return null;

  const handleDownload = async () => {
    const canvas = composedCanvasRef.current;
    if (!canvas) return;
    const ratioTag = aspectRatio === '16:9' ? '16x9-hd' : '9x16-hd';
    const slug = slugifyRegionName(filenamePrefix) || 'nusantara-export';
    await downloadCanvasAsPng(canvas, `${slug}-${year}-${ratioTag}.png`);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2200);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-studio-modal-title"
      data-testid="export-studio-modal"
      className={`fixed inset-0 flex items-center justify-center p-3 sm:p-5 ${
        isShowcaseMode ? 'z-[60] pb-[108px] pt-[60px]' : 'z-50'
      }`}
    >
      <button
        type="button"
        aria-label="Tutup Studio Export HD"
        onClick={onClose}
        className="absolute inset-0 bg-[#05080F]/68 backdrop-blur-[3px]"
      />

      <div
        className={`relative z-10 flex w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-[#E5E4DF] bg-white text-[#111111] shadow-2xl ${
          isShowcaseMode ? 'max-h-[calc(100dvh-172px)]' : 'max-h-[92dvh]'
        }`}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E4DF] px-5 py-4">
          <div className="min-w-0">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B8652B]">
              STUDIO EXPORT HD · PNG SIAP PRESENTASI &amp; KONTEN
            </div>
            <h2
              id="export-studio-modal-title"
              className="mt-0.5 truncate font-display text-base font-bold text-[#111111] sm:text-lg"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E5E4DF] bg-[#F7F6F3] text-[#52525B] transition-colors hover:border-[#111111] hover:text-[#111111]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 lg:grid-cols-12">
          {/* Controls (Left) */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-4">
            <div className="space-y-4">
              <div>
                <div className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#71717A]">
                  Format Rasio &amp; Resolusi
                </div>
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                  <button
                    type="button"
                    onClick={() => setAspectRatio('16:9')}
                    aria-pressed={aspectRatio === '16:9'}
                    className={`flex min-h-[52px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      aspectRatio === '16:9'
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#E5E4DF] bg-[#FAF9F6] text-[#111111] hover:border-[#111111]/40'
                    }`}
                  >
                    <Monitor className="h-4 w-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">16:9 Slide</div>
                      <div
                        className={`font-mono text-[10px] tabular-nums ${
                          aspectRatio === '16:9' ? 'text-white/75' : 'text-[#71717A]'
                        }`}
                      >
                        1920 × 1080 px
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    data-showcase-id="export-ratio-9x16-btn"
                    onClick={() => setAspectRatio('9:16')}
                    aria-pressed={aspectRatio === '9:16'}
                    className={`flex min-h-[52px] items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      aspectRatio === '9:16'
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#E5E4DF] bg-[#FAF9F6] text-[#111111] hover:border-[#111111]/40'
                    }`}
                  >
                    <Smartphone className="h-4 w-4 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">9:16 Vertical</div>
                      <div
                        className={`font-mono text-[10px] tabular-nums ${
                          aspectRatio === '9:16' ? 'text-white/75' : 'text-[#71717A]'
                        }`}
                      >
                        1080 × 1920 px
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] p-3.5">
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={showWatermark}
                    onChange={(e) => setShowWatermark(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-[#D4D1C9] accent-[#111111]"
                  />
                  <div className="text-xs">
                    <div className="font-semibold text-[#111111]">Sertakan Watermark Sumber</div>
                    <div className="mt-0.5 font-mono text-[10px] text-[#71717A]">
                      NUSANTARA PULSE 3D · nusantarapulse.vercel.app
                    </div>
                  </div>
                </label>
              </div>

              <div className="rounded-xl border border-[#E5E4DF] bg-[#FAF9F6] p-3.5 text-[11px] leading-relaxed text-[#52525B]">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#111111]">
                  Sitasi Otomatis
                </div>
                <p className="mt-1">{sourceLabel}</p>
              </div>
            </div>

            <button
              type="button"
              data-testid="export-studio-download-btn"
              disabled={rendering || !previewDataUrl}
              onClick={() => void handleDownload()}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#27272A] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {downloaded ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" />
                  <span>PNG HD Berhasil Diunduh</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4 text-[#E39A67]" />
                  <span>
                    Unduh PNG HD ({aspectRatio === '16:9' ? '1920×1080' : '1080×1920'})
                  </span>
                </>
              )}
            </button>
          </div>

          {/* Live Preview Stage (Right) */}
          <div className="flex flex-col items-center justify-center rounded-xl border border-[#E5E4DF] bg-[#F2F0EB] p-4 lg:col-span-8">
            {previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt={`Pratinjau Studio Export HD ${aspectRatio} — ${title}`}
                data-testid="export-studio-preview-img"
                className={`rounded-lg border border-[#111111]/15 shadow-lg ${
                  aspectRatio === '9:16'
                    ? 'max-h-[460px] w-auto object-contain'
                    : 'max-h-[420px] w-full object-contain'
                }`}
              />
            ) : (
              <div className="flex h-[320px] w-full items-center justify-center font-mono text-xs text-[#71717A]">
                Merender pratinjau kanvas HD...
              </div>
            )}
            <div className="mt-3 font-mono text-[10px] text-[#71717A] tabular-nums">
              {rendering
                ? 'Menyusun bingkai HD...'
                : `Pratinjau langsung · Output PNG tanpa kompresi (${
                    aspectRatio === '16:9' ? '1920 × 1080' : '1080 × 1920'
                  } px)`}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
