import { useState } from 'react';
import { Crown, Copy, Check, LogOut, Play, Eye, Sliders } from 'lucide-react';
import { GAMES, GAMES_LIST } from '../config/games';

export default function LobbyScreen({
  room,
  currentPlayer,
  isHost,
  onSelectGame,
  onUpdateSetting,
  onToggleReady,
  onStartGame,
  onLeaveRoom,
}) {
  const [copied, setCopied] = useState(false);

  const activeGame = GAMES[room.selectedGame] || GAMES.ttt;
  const guest = room.players.find((p) => !p.isHost);
  const canStart = isHost && guest && guest.ready;

  const handleCopyInvite = () => {
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${room.id}`;
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-28">
      <div className="max-w-xl mx-auto p-4 space-y-5">
        {/* Верхня панель кімнати */}
        <header className="flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl p-3.5">
          <div>
            <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
              Код кімнати
            </span>
            <span className="font-mono text-2xl font-extrabold tracking-widest text-indigo-400">
              {room.id}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyInvite}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 text-indigo-300 text-sm font-medium transition active:scale-95 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Скопійовано!' : 'Посилання'}
            </button>

            <button
              onClick={onLeaveRoom}
              title="Вийти з кімнати"
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-rose-500/20 hover:text-rose-400 text-slate-400 transition cursor-pointer"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Список гравців */}
        <section className="grid grid-cols-2 gap-3">
          {room.players.map((player) => (
            <div
              key={player.id}
              className={`p-3.5 rounded-2xl border transition ${
                player.id === currentPlayer?.id
                  ? 'bg-slate-900 border-indigo-500/50'
                  : 'bg-slate-900/60 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold truncate pr-2">
                  {player.name} {player.id === currentPlayer?.id && '(Ви)'}
                </span>
                {player.isHost && <Crown className="w-4 h-4 text-amber-400 shrink-0" />}
              </div>
              <span
                className={`inline-block text-xs px-2 py-0.5 rounded-md font-medium ${
                  player.isHost
                    ? 'bg-amber-500/10 text-amber-300'
                    : player.ready
                    ? 'bg-emerald-500/15 text-emerald-400'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {player.isHost ? 'Обирає гру' : player.ready ? 'Готовий' : 'Очікує...'}
              </span>
            </div>
          ))}

          {/* Слот очікування другого гравця */}
          {room.players.length < room.maxPlayers && (
            <div className="p-3.5 rounded-2xl border border-dashed border-slate-700 bg-slate-900/30 flex flex-col justify-center items-center text-center">
              <span className="text-xs text-slate-400">Очікуємо друга...</span>
              <span className="text-[11px] text-slate-500 mt-0.5">Надішли посилання зверху</span>
            </div>
          )}
        </section>

        {/* Вибір гри */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
              Оберіть гру
            </h2>
            {!isHost && (
              <span className="inline-flex items-center gap-1 text-xs text-amber-300/90 bg-amber-500/10 px-2.5 py-1 rounded-full">
                <Eye className="w-3.5 h-3.5" />
                Обирає хост
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {GAMES_LIST.map((game) => {
              const isSelected = room.selectedGame === game.id;
              return (
                <button
                  key={game.id}
                  disabled={!isHost}
                  onClick={() => onSelectGame(game.id)}
                  className={`text-left p-4 rounded-2xl border transition relative overflow-hidden ${
                    isSelected
                      ? 'bg-slate-900 border-indigo-500 ring-2 ring-indigo-500/30'
                      : 'bg-slate-900/50 border-slate-800 opacity-75 hover:opacity-100'
                  } ${isHost ? 'cursor-pointer active:scale-98' : 'cursor-default'}`}
                >
                  <div className={`h-1.5 w-12 rounded-full bg-gradient-to-r ${game.accent} mb-2.5`} />
                  <div className="font-bold text-base mb-1">{game.title}</div>
                  <p className="text-xs text-slate-400 leading-relaxed">{game.shortDesc}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Живі налаштування обраної гри */}
        <section className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-indigo-400" />
              <h3 className="font-semibold text-sm">
                Налаштування: <span className="text-indigo-300">{activeGame.title}</span>
              </h3>
            </div>
            {!isHost && <span className="text-[11px] text-slate-500">Тільки перегляд</span>}
          </div>

          <div className="space-y-3.5">
            {activeGame.settingsSchema.map((field) => (
              <div key={field.key} className="space-y-1.5">
                <label className="text-xs text-slate-400 block">{field.label}</label>
                <div className="flex flex-wrap gap-2">
                  {field.options.map((opt) => {
                    const active = room.settings[field.key] === opt.value;
                    return (
                      <button
                        key={String(opt.value)}
                        disabled={!isHost}
                        onClick={() => onUpdateSetting(field.key, opt.value)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                          active
                            ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                            : 'bg-slate-950 border-slate-800 text-slate-400'
                        } ${isHost ? 'cursor-pointer hover:border-slate-600' : 'cursor-default'}`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Нижня фіксована кнопка дії (зручно для великого пальця на телефоні) */}
      <div className="fixed bottom-0 inset-x-0 p-4 bg-slate-950/90 backdrop-blur border-t border-slate-800/80">
        <div className="max-w-xl mx-auto">
          {isHost ? (
            <button
              disabled={!canStart}
              onClick={onStartGame}
              className="w-full py-3.5 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-500 font-bold text-base flex items-center justify-center gap-2 transition active:scale-98 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              {!guest
                ? 'Очікуємо другого гравця...'
                : !guest.ready
                ? `Чекаємо, поки ${guest.name} натисне «Готовий»`
                : 'Почати гру!'}
            </button>
          ) : (
            <button
              onClick={onToggleReady}
              className={`w-full py-3.5 px-6 rounded-xl font-bold text-base transition active:scale-98 cursor-pointer ${
                currentPlayer?.ready
                  ? 'bg-slate-800 text-emerald-400 border border-emerald-500/40'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {currentPlayer?.ready ? '✓ Ви готові (натисніть, щоб скасувати)' : 'Я готовий грати!'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}