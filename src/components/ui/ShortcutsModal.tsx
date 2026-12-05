import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Navigasi Global',
    items: [
      { keys: ['⌘K', 'Ctrl+K'], desc: 'Buka Command Palette (cari wilayah, metrik, halaman)' },
      { keys: ['?'], desc: 'Tampilkan atau tutup daftar pintasan keyboard ini' },
      { keys: ['Z'], desc: 'Toggle Zen Mode (sembunyikan bilah navigasi kiri)' },
      { keys: ['Esc'], desc: 'Tutup modal, drawer, atau keluar dari mode aktif' },
    ],
  },
  {
    title: '3D Geospatial Explorer (/explorer)',
    items: [
      { keys: ['/'], desc: 'Fokus cepat pencarian wilayah pada Top Telemetry Bar' },
      { keys: ['Drag'], desc: 'Geser (pan) kamera peta 3D Nusantara' },
      { keys: ['Ctrl+Drag'], desc: 'Putar bearing & ubah sudut pitch 3D kamera' },
      { keys: ['Scroll'], desc: 'Zoom in / zoom out lintas Level-of-Detail' },
    ],
  },
  {
    title: "Showcase Director's Cut (9 Babak)",
    items: [
      { keys: ['Space'], desc: 'Jeda / Lanjutkan narasi & eksplorasi bebas (Safe Manual Takeover)' },
      { keys: ['←', '→'], desc: 'Lompat ke babak narasi sebelumnya / berikutnya (01–09)' },
      { keys: ['1–9'], desc: 'Lompat langsung ke babak tertentu (01 Command s.d. 09 Finale)' },
      { keys: ['H'], desc: 'Sembunyikan / tampilkan HUD overlay (Clean Screen)' },
      { keys: ['M'], desc: 'Mute / Unmute audio voice-over' },
    ],
  },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      data-testid="shortcuts-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Pintasan Keyboard Nusantara Pulse 3D"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="hud-panel w-full max-w-[600px] overflow-hidden rounded-2xl border border-slate-700/80 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800/90 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/12 text-cyan-300">
              <Keyboard className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-100">
                Pintasan Keyboard & Navigasi Cepat
              </h2>
              <p className="font-mono text-[10px] text-slate-400">
                Nusantara Pulse 3D v2.0 · Telemetry Observatory
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan pintasan"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70dvh] space-y-5 overflow-y-auto p-5">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title}>
              <h3 className="mb-2.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                {group.title}
              </h3>
              <div className="divide-y divide-slate-800/70 rounded-xl border border-slate-800/80 bg-slate-900/50">
                {group.items.map((item) => (
                  <div
                    key={item.desc}
                    className="flex items-center justify-between gap-4 px-3.5 py-2.5"
                  >
                    <span className="text-xs text-slate-300">{item.desc}</span>
                    <div className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="rounded-md border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[11px] font-medium text-cyan-200"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
