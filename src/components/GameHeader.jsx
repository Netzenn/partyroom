import { ArrowLeft, LogOut, Trophy } from 'lucide-react';
import { GAMES } from '../config/games';

export default function GameHeader({ room, currentPlayer, onBackToLobby, onLeaveRoom, subtitle }) {
  const game = GAMES[room.selectedGame];

  return (
    <header className="w-full max-w-xl mx-auto p-4 pb-2 space-y-3">
      {/* Верхній рядок: навігація та назва */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBackToLobby}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-semibold transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Інша гра
        </button>

        <div className="text-center">
          <h1 className="font-bold text-sm sm:text-base">{game?.title}</h1>
          {subtitle && <p className="text-[11px] text-slate-400">{subtitle}</p>}
        </div>

        <button
          onClick={onLeaveRoom}
          title="Вийти з кімнати"
          className="p-2 rounded-xl bg-slate-900 hover:bg-rose-500/20 hover:text-rose-400 border border-slate-800 text-slate-400 transition cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      {/* Табло рахунку */}
      <div className="grid grid-cols-2 gap-2.5">
        {room.players.map((p) => {
          const isMe = p.id === currentPlayer?.id;
          return (
            <div
              key={p.id}
              className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border ${
                isMe
                  ? 'bg-slate-900 border-indigo-500/40'
                  : 'bg-slate-900/60 border-slate-800'
              }`}
            >
              <span className="text-sm font-medium truncate pr-2">
                {p.name} {isMe && <span className="text-xs text-slate-400">(Ви)</span>}
              </span>
              <span className="inline-flex items-center gap-1 font-mono font-extrabold text-lg text-amber-400">
                <Trophy className="w-3.5 h-3.5" />
                {p.score}
              </span>
            </div>
          );
        })}
      </div>
    </header>
  );
}