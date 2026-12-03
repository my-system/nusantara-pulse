import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Terjadi kesalahan pada antarmuka visualisasi.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Error state is rendered gracefully in the UI
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-[100dvh] w-full items-center justify-center bg-[#060A12] p-6 text-slate-100">
          <div className="hud-panel max-w-md rounded-2xl p-6 text-center">
            <AlertTriangle className="mx-auto h-10 w-10 text-amber-400" />
            <h1 className="mt-3 text-base font-semibold">
              Nusantara Pulse 3D — Pemulihan Tampilan
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cyan-500 px-4 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <RotateCcw className="h-4 w-4" />
              Muat Ulang Aplikasi
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
