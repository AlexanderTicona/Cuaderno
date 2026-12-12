import React, { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  CheckCircle2,
  Cloud,
  HardDrive,
  History,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  cleanupOrphanedBinaryFiles,
  getLocalStorageStats,
  listSafetySnapshots,
  type LocalStorageStats,
  type NotebookSnapshot,
} from '../services/storage';
import { isSupabaseConfigured } from '../services/supabase';
import type { NotebookFull, SyncStatus } from '../types/notebook';

interface SyncModalProps {
  isOpen: boolean;
  activeNotebookId: string | null;
  cloudUser: User | null;
  syncStatus: SyncStatus;
  syncError: string | null;
  lastSavedAt: number | null;
  onClose: () => void;
  onSignIn: (email: string, password: string) => Promise<{ error: string | null }>;
  onSignOut: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onRestoreSnapshot: (snapshotNotebook: NotebookFull) => Promise<void>;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  isOpen,
  activeNotebookId,
  cloudUser,
  syncStatus,
  syncError,
  lastSavedAt,
  onClose,
  onSignIn,
  onSignOut,
  onSyncNow,
  onRestoreSnapshot,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [stats, setStats] = useState<LocalStorageStats | null>(null);
  const [snapshots, setSnapshots] = useState<NotebookSnapshot[]>([]);
  const [cleaning, setCleaning] = useState(false);
  const [cleanResult, setCleanResult] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCleanResult(null);
    void getLocalStorageStats().then(setStats);
    if (activeNotebookId) {
      void listSafetySnapshots(activeNotebookId).then(setSnapshots);
    } else {
      setSnapshots([]);
    }
  }, [isOpen, activeNotebookId]);

  if (!isOpen) return null;

  const handleCleanup = async () => {
    setCleaning(true);
    setCleanResult(null);
    try {
      const res = await cleanupOrphanedBinaryFiles();
      const updated = await getLocalStorageStats();
      setStats(updated);
      setCleanResult(
        res.removedCount > 0
          ? `Se liberaron ${res.removedCount} imágenes sin uso.`
          : 'Almacenamiento optimizado (sin archivos huérfanos).',
      );
    } finally {
      setCleaning(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setLocalError(null);
    const res = await onSignIn(email, password);
    setSubmitting(false);
    if (res.error) {
      setLocalError(res.error);
    } else {
      setPassword('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EBF6FF] text-[#078FF5]">
              {isSupabaseConfigured ? (
                <Cloud className="h-5 w-5" />
              ) : (
                <HardDrive className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Almacenamiento y Sincronización
              </h2>
              <p className="text-xs text-slate-500">
                IndexedDB local + nube opcional Supabase
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Local IndexedDB Status + Storage Diagnostics & Cleanup */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span>IndexedDB Local Activo</span>
              </div>
              <button
                type="button"
                disabled={cleaning}
                onClick={() => void handleCleanup()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-[#078FF5]/50 hover:text-[#078FF5] disabled:opacity-60"
              >
                <Sparkles className="h-3 w-3 text-[#FF9800]" />
                <span>{cleaning ? 'Limpiando...' : 'Optimizar'}</span>
              </button>
            </div>

            {stats && (
              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 text-center">
                  <div className="text-xs font-extrabold text-slate-900">
                    {stats.notebookCount}
                  </div>
                  <div className="text-[10px] text-slate-500">Cuadernos</div>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 text-center">
                  <div className="text-xs font-extrabold text-[#078FF5]">
                    {stats.storedImageCount}
                  </div>
                  <div className="text-[10px] text-slate-500">Imágenes</div>
                </div>
                <div className="rounded-lg border border-slate-200/80 bg-white px-2.5 py-1.5 text-center">
                  <div className="text-xs font-extrabold text-slate-900">
                    {stats.usageMB !== null ? `${stats.usageMB} MB` : 'OK'}
                  </div>
                  <div className="text-[10px] text-slate-500">En disco</div>
                </div>
              </div>
            )}

            {cleanResult && (
              <p className="text-[11px] font-medium text-emerald-700">
                {cleanResult}
              </p>
            )}

            {lastSavedAt && (
              <p className="text-[11px] font-medium text-slate-400">
                Último guardado local:{' '}
                {new Date(lastSavedAt).toLocaleTimeString('es-PE')}
              </p>
            )}
          </div>

          {!isSupabaseConfigured ? (
            <div className="rounded-xl border border-[#FF9800]/30 bg-[#FFF5E6]/70 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <ShieldCheck className="h-4 w-4 text-[#FF9800]" />
                <span>Sincronización PC ↔ iPad (Opcional)</span>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                Actualmente estás en modo 100% local offline. Para activar la
                sincronización en GitHub Pages o local:
              </p>
              <ol className="list-decimal pl-4 text-xs leading-relaxed text-slate-600 space-y-1">
                <li>
                  Ejecuta <code className="rounded bg-white px-1 py-0.5 text-[11px]">supabase/schema.sql</code> en tu proyecto Supabase.
                </li>
                <li>
                  Agrega <code className="rounded bg-white px-1 py-0.5 text-[11px]">VITE_SUPABASE_URL</code> y <code className="rounded bg-white px-1 py-0.5 text-[11px]">VITE_SUPABASE_ANON_KEY</code> en <code className="rounded bg-white px-1 py-0.5 text-[11px]">.env</code> o GitHub Secrets.
                </li>
                <li>Inicia sesión con tu cuenta privada aquí.</li>
              </ol>
            </div>
          ) : cloudUser ? (
            <div className="space-y-3">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <div className="text-xs font-bold text-emerald-900">
                  Sesión privada conectada
                </div>
                <div className="mt-0.5 text-xs text-emerald-700">
                  {cloudUser.email}
                </div>
              </div>

              {syncError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {syncError}
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={syncStatus === 'syncing'}
                  onClick={() => void onSyncNow()}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#078FF5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0572C4] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${
                      syncStatus === 'syncing' ? 'animate-spin' : ''
                    }`}
                  />
                  <span>
                    {syncStatus === 'syncing'
                      ? 'Sincronizando...'
                      : 'Sincronizar ahora'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-red-600"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Salir</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="text-xs font-semibold text-slate-700">
                Iniciar sesión privada (Supabase Auth)
              </div>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@tiqal.com"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#078FF5]"
              />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contraseña"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#078FF5]"
              />
              {localError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {localError}
                </div>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-[#078FF5] py-2.5 text-xs font-semibold text-white hover:bg-[#0572C4] disabled:opacity-60"
              >
                {submitting ? 'Conectando...' : 'Conectar y Sincronizar'}
              </button>
            </form>
          )}

          {/* Local Safety Recovery Snapshots */}
          {snapshots.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <History className="h-3.5 w-3.5 text-[#078FF5]" />
                <span>Copias de seguridad locales ({snapshots.length})</span>
              </div>
              <div className="max-h-36 space-y-1.5 overflow-y-auto custom-scrollbar">
                {snapshots.map((snap) => (
                  <div
                    key={snap.savedAt}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-semibold text-slate-800">
                        {new Date(snap.savedAt).toLocaleString('es-PE', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        • {snap.pageCount} pág.
                      </div>
                      <div className="truncate text-[10px] text-slate-500">
                        {snap.reason}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (
                          window.confirm(
                            '¿Restaurar esta copia de seguridad local en tu cuaderno y subirla a la nube?',
                          )
                        ) {
                          await onRestoreSnapshot(snap.notebook);
                          onClose();
                        }
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#EBF6FF] px-2 py-1 text-[10px] font-bold text-[#078FF5] hover:bg-[#078FF5] hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Restaurar</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
