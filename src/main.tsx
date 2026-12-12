import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import './index.css';

// Register PWA Service Worker with silent automatic updates for iPadOS / Windows
registerSW({
  immediate: true,
  onOfflineReady() {
    console.info('[Cuaderno TiQAL] PWA lista para uso 100% offline.');
  },
});

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-white p-6 text-center text-slate-800">
          <div className="max-w-md rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 shadow-sm">
            <h1 className="text-base font-bold text-slate-900">
              Ocurrió un error inesperado en Cuaderno TiQAL
            </h1>
            <p className="mt-2 rounded-lg bg-red-50 p-3 font-mono text-xs text-red-700 break-words">
              {this.state.error.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-xl bg-[#078FF5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0572C4]"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>,
);
