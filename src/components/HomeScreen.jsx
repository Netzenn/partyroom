import { useState, useEffect } from 'react';
import { Sparkles, ArrowRight, Users, AlertCircle } from 'lucide-react';

export default function HomeScreen({
  savedName,
  inviteCode,
  error,
  loading,
  onCreateRoom,
  onJoinRoom,
}) {
  const [name, setName] = useState(savedName || '');
  const [code, setCode] = useState(inviteCode || '');

  useEffect(() => {
    if (inviteCode) setCode(inviteCode);
  }, [inviteCode]);

  const handleCreate = (e) => {
    e.preventDefault();
    if (!name.trim() || loading) return;
    onCreateRoom(name);
  };

  const handleJoin = (e) => {
    e.preventDefault();
    if (!name.trim() || !code.trim() || loading) return;
    onJoinRoom(code, name);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            Мініігри для компанії
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight">PartyRoom</h1>
          <p className="text-slate-400 text-sm">
            Створи кімнату, кинь посилання другу й обирайте гру
          </p>
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-5 shadow-xl space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
              Твоє ім&apos;я
            </label>
            <input
              type="text"
              maxLength={16}
              placeholder="Наприклад, Макс"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 focus:border-indigo-500 rounded-xl px-4 py-3 text-base outline-none transition"
            />
          </div>

          {inviteCode ? (
            <form onSubmit={handleJoin} className="space-y-3">
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm text-center">
                Тебе запросили в кімнату <span className="font-mono font-bold">{inviteCode}</span>
              </div>
              <button
                type="submit"
                disabled={!name.trim() || loading}
                className="w-full py-3.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 font-semibold flex items-center justify-center gap-2 transition active:scale-98 cursor-pointer"
              >
                {loading ? 'Підключення...' : 'Увійти в кімнату'}
                <ArrowRight className="w-5 h-5" />
              </button>
            </form>
          ) : (
            <>
              <button
                onClick={handleCreate}
                disabled={!name.trim() || loading}
                className="w-full py-3.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 font-semibold flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 transition active:scale-98 cursor-pointer"
              >
                <Users className="w-5 h-5" />
                {loading ? 'Створюємо...' : 'Створити нову кімнату'}
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-800" />
                <span className="flex-shrink mx-3 text-xs text-slate-500 uppercase">або за кодом</span>
                <div className="flex-grow border-t border-slate-800" />
              </div>

              <form onSubmit={handleJoin} className="flex gap-2">
                <input
                  type="text"
                  maxLength={4}
                  placeholder="КОД"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-28 bg-slate-950 border border-slate-700 focus:border-indigo-500 rounded-xl px-3 py-3 text-center font-mono text-lg uppercase tracking-widest outline-none transition"
                />
                <button
                  type="submit"
                  disabled={!name.trim() || code.trim().length < 4 || loading}
                  className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 font-semibold transition active:scale-98 cursor-pointer"
                >
                  Приєднатися
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}