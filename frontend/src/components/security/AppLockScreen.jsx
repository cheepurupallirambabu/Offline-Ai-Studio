import { useState } from 'react';
import { Fingerprint, Lock, ShieldCheck } from 'lucide-react';
import { useSecurity } from '../../hooks/useSecurity.js';

export default function AppLockScreen() {
  const {
    locked,
    failedAttempts,
    webAuthnRegistered,
    unlockWithPin,
    unlockWithWebAuthn,
  } = useSecurity();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(null);

  if (!locked) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    const res = await unlockWithPin(pin);
    if (!res.ok) {
      setError(res.error);
      setPin('');
    }
  };

  const handleBiometric = async () => {
    setError(null);
    const res = await unlockWithWebAuthn();
    if (!res.ok) setError(res.error);
  };

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-[#060911]/95 p-4 backdrop-blur-2xl">
      <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-slate-950/90 p-7 text-center shadow-2xl">
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-blue-500/20 to-violet-500/20 text-blue-300">
          <Lock size={26} />
        </div>
        <h1 className="mb-1 text-lg font-semibold text-white">Offline AI Studio Locked</h1>
        <p className="mb-5 text-xs text-slate-400">
          Enter your local PIN or password to unlock conversations and tools.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="PIN or password"
            autoFocus
            aria-label="Unlock PIN or password"
            className="w-full rounded-xl border border-white/10 bg-slate-900 px-4 py-3 text-center text-sm text-white outline-none focus:border-blue-400"
          />
          <button
            type="submit"
            disabled={!pin}
            className="w-full rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 py-2.5 text-xs font-medium text-white hover:from-blue-500 hover:to-violet-500 disabled:opacity-45"
          >
            Unlock
          </button>
        </form>

        {webAuthnRegistered ? (
          <button
            type="button"
            onClick={handleBiometric}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] py-2.5 text-xs text-slate-200 hover:bg-white/10"
          >
            <Fingerprint size={15} />
            Unlock with biometrics
          </button>
        ) : null}

        {error ? (
          <p className="mt-3 text-xs text-rose-300">
            {error} {failedAttempts > 0 ? `(Attempts: ${failedAttempts})` : ''}
          </p>
        ) : null}

        <p className="mt-5 inline-flex items-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck size={12} className="text-emerald-400" />
          PBKDF2-SHA256 verified locally
        </p>
      </div>
    </div>
  );
}
