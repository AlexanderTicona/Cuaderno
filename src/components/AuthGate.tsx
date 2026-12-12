import React, { useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import logoTiqalUrl from '../assets/logo-tiqal.png?inline';

interface AuthGateProps {
  onSignIn: (email: string, password: string) => Promise<{ error: string | null }>;
}

/**
 * Optional private single-user login screen activated only when
 * Supabase is configured AND VITE_REQUIRE_AUTH=true.
 */
export const AuthGate: React.FC<AuthGateProps> = ({ onSignIn }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await onSignIn(email, password);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
    }
  };

  return (
    <div className="flex min-h-dvh w-screen items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xl">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#078FF5] via-[#078FF5] to-[#FF9800]" />
        <div className="p-6">
          <div className="flex flex-col items-center text-center">
            <img
              src={logoTiqalUrl}
              alt="TiQAL"
              className="h-9 w-auto object-contain"
            />
            <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-[#EBF6FF] px-2.5 py-0.5 text-[11px] font-bold text-[#078FF5]">
              <Lock className="h-3 w-3" />
              Cuaderno Privado
            </span>
            <p className="mt-2 text-xs text-slate-500">
              Inicia sesión con tu cuenta autorizada de Supabase para acceder y
              sincronizar tus láminas técnicas.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Correo electrónico
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu-correo@tiqal.com"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#078FF5] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Contraseña
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#078FF5] focus:bg-white"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl bg-[#078FF5] py-2.5 text-sm font-semibold text-white shadow-sm shadow-[#078FF5]/25 transition hover:bg-[#0572C4] disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{submitting ? 'Verificando...' : 'Ingresar al Cuaderno'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
