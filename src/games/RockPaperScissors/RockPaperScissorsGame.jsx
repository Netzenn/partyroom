import { useEffect, useState, useRef } from 'react';
import { RotateCcw, Grid, LogOut, Clock, Trophy, CheckCircle2, HelpCircle } from 'lucide-react';
import GameHeader from '../../components/GameHeader';

const MOVES = {
  rock: { id: 'rock', label: 'Камінь', emoji: '✊' },
  fire: { id: 'fire', label: 'Вогонь', emoji: '🔥' },
  scissors: { id: 'scissors', label: 'Ножиці', emoji: '✌️' },
  sponge: { id: 'sponge', label: 'Губка', emoji: '🧽' },
  paper: { id: 'paper', label: 'Папір', emoji: '✋' },
  air: { id: 'air', label: 'Повітря', emoji: '💨' },
  water: { id: 'water', label: 'Вода', emoji: '🌊' },
  lizard: { id: 'lizard', label: 'Ящірка', emoji: '🦎' },
  spock: { id: 'spock', label: 'Спок', emoji: '🖖' },
};

// Таблиця перемог: WIN_RULES[переможець][переможений] = опис дії
const WIN_RULES = {
  rock: {
    scissors: 'Камінь ламає ножиці',
    lizard: 'Камінь розчавлює ящірку',
    fire: 'Камінь гасить вогонь',
    sponge: 'Камінь розчавлює губку',
  },
  fire: {
    scissors: 'Вогонь плавить ножиці',
    sponge: 'Вогонь спалює губку',
    paper: 'Вогонь спалює папір',
  },
  scissors: {
    paper: 'Ножиці ріжуть папір',
    lizard: 'Ножиці обезголовлюють ящірку',
    sponge: 'Ножиці ріжуть губку',
    air: 'Ножиці розрізають повітря',
  },
  sponge: {
    paper: 'Губка протирає папір',
    air: 'Губка поглинає повітря',
    water: 'Губка вбирає воду',
  },
  paper: {
    rock: 'Папір накриває камінь',
    spock: 'Папір спростовує Спока',
    air: 'Папір розганяє повітря',
    water: 'Папір вбирає воду',
  },
  air: {
    water: 'Повітря висушує воду',
    rock: 'Повітря обточує камінь',
    fire: 'Повітря задуває вогонь',
  },
  water: {
    rock: 'Вода точить камінь',
    fire: 'Вода гасить вогонь',
    scissors: 'Вода іржавить ножиці',
  },
  lizard: {
    spock: 'Ящірка отруює Спока',
    paper: 'Ящірка з’їдає папір',
  },
  spock: {
    scissors: 'Спок ламає ножиці',
    rock: 'Спок випаровує камінь',
  },
};

const resolveOutcome = (p1Move, p2Move, p1Id, p2Id) => {
  if (p1Move === p2Move) {
    return {
      winnerId: 'draw',
      reason: `Нічия! Обидва обрали «${MOVES[p1Move].label}»`,
    };
  }
  if (WIN_RULES[p1Move]?.[p2Move]) {
    return {
      winnerId: p1Id,
      reason: WIN_RULES[p1Move][p2Move],
    };
  }
  return {
    winnerId: p2Id,
    reason: WIN_RULES[p2Move][p1Move],
  };
};

export default function RockPaperScissorsGame({
  room,
  currentPlayer,
  isHost,
  patchRoom,
  onStartGame,
  onBackToLobby,
  onLeaveRoom,
}) {
  const [secondsLeft, setSecondsLeft] = useState(null);
  const autoMovedDeadlineRef = useRef(null);

  const hostPlayer = room.players[0];
  const guestPlayer = room.players[1];
  const opponent = room.players.find((p) => p.id !== currentPlayer?.id);

  const mode = room.settings.mode || 'classic';
  const winTarget = room.settings.winTarget || 5;
  const turnTimer = room.settings.turnTimer || 0;

  const availableMoves =
    mode === 'elements7'
      ? [
          MOVES.rock,
          MOVES.fire,
          MOVES.scissors,
          MOVES.sponge,
          MOVES.paper,
          MOVES.air,
          MOVES.water,
        ]
      : mode === 'spock'
      ? [MOVES.rock, MOVES.scissors, MOVES.paper, MOVES.lizard, MOVES.spock]
      : [MOVES.rock, MOVES.scissors, MOVES.paper];

  // Ініціалізація 1-го раунду хостом
  useEffect(() => {
    if (!room.gameState && isHost && hostPlayer && guestPlayer) {
      patchRoom({
        gameState: {
          round: 1,
          phase: 'choosing',
          choices: {
            [hostPlayer.id]: null,
            [guestPlayer.id]: null,
          },
          roundWinnerId: null,
          winReason: '',
          matchWinnerId: null,
          turnDeadline: turnTimer > 0 ? Date.now() + turnTimer * 1000 : null,
        },
      });
    }
  }, [room.gameState, isHost, hostPlayer, guestPlayer, patchRoom, turnTimer]);

  const gs = room.gameState || {
    round: 1,
    phase: 'choosing',
    choices: {},
    roundWinnerId: null,
    winReason: '',
    matchWinnerId: null,
    turnDeadline: null,
  };

  const myChoice = gs.choices?.[currentPlayer?.id] || null;
  const opponentChoice = opponent ? gs.choices?.[opponent.id] || null : null;

  // Запис вибору та миттєве розкриття, якщо обрали обидва
  const submitChoices = (movesMap) => {
    patchRoom((prev) => {
      const curGs = prev.gameState;
      if (!curGs || curGs.phase !== 'choosing' || prev.status !== 'playing') return {};

      const nextChoices = { ...curGs.choices, ...movesMap };
      const p1 = prev.players[0];
      const p2 = prev.players[1];
      const p1Move = nextChoices[p1.id];
      const p2Move = nextChoices[p2.id];

      if (!p1Move || !p2Move) {
        return {
          gameState: {
            ...curGs,
            choices: nextChoices,
          },
        };
      }

      const outcome = resolveOutcome(p1Move, p2Move, p1.id, p2.id);
      const updatedPlayers = prev.players.map((p) =>
        p.id === outcome.winnerId ? { ...p, score: p.score + 1 } : p
      );
      const winnerObj = updatedPlayers.find((p) => p.id === outcome.winnerId);
      const isMatchOver = Boolean(winnerObj && winnerObj.score >= winTarget);

      return {
        status: isMatchOver ? 'finished' : 'playing',
        players: updatedPlayers,
        gameState: {
          ...curGs,
          phase: 'reveal',
          choices: nextChoices,
          roundWinnerId: outcome.winnerId,
          winReason: outcome.reason,
          matchWinnerId: isMatchOver ? outcome.winnerId : null,
          turnDeadline: null,
        },
      };
    });
  };

  const handleSelectMove = (moveId) => {
    if (gs.phase !== 'choosing' || myChoice || room.status !== 'playing') return;
    submitChoices({ [currentPlayer.id]: moveId });
  };

  // Синхронний таймер раунду
  useEffect(() => {
    if (!gs.turnDeadline || gs.phase !== 'choosing' || room.status !== 'playing') {
      setSecondsLeft(null);
      return;
    }

    const pickRandom = () =>
      availableMoves[Math.floor(Math.random() * availableMoves.length)].id;

    const updateTimer = () => {
      const now = Date.now();
      const left = Math.max(0, Math.ceil((gs.turnDeadline - now) / 1000));
      setSecondsLeft(left);

      if (left === 0 && !myChoice && autoMovedDeadlineRef.current !== gs.turnDeadline) {
        autoMovedDeadlineRef.current = gs.turnDeadline;
        submitChoices({ [currentPlayer.id]: pickRandom() });
      }

      if (now > gs.turnDeadline + 600 && isHost) {
        const missing = {};
        room.players.forEach((p) => {
          if (!gs.choices?.[p.id]) {
            missing[p.id] = pickRandom();
          }
        });
        if (Object.keys(missing).length > 0) {
          submitChoices(missing);
        }
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 200);
    return () => clearInterval(interval);
  });

  // Запуск наступного раунду
  const handleNextRound = () => {
    patchRoom({
      gameState: {
        round: gs.round + 1,
        phase: 'choosing',
        choices: {
          [hostPlayer.id]: null,
          [guestPlayer.id]: null,
        },
        roundWinnerId: null,
        winReason: '',
        matchWinnerId: null,
        turnDeadline: turnTimer > 0 ? Date.now() + turnTimer * 1000 : null,
      },
    });
  };

  const roundWinner = room.players.find((p) => p.id === gs.roundWinnerId);
  const matchWinner = room.players.find((p) => p.id === gs.matchWinnerId);

  const gridColsClass =
    mode === 'elements7'
      ? 'grid-cols-3 sm:grid-cols-4'
      : mode === 'spock'
      ? 'grid-cols-2 sm:grid-cols-3'
      : 'grid-cols-3';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <GameHeader
        room={room}
        currentPlayer={currentPlayer}
        onBackToLobby={onBackToLobby}
        onLeaveRoom={onLeaveRoom}
        subtitle={`Раунд ${gs.round} • До ${winTarget} перемог`}
      />

      <main className="flex-1 flex flex-col items-center justify-center p-4 max-w-xl w-full mx-auto space-y-5">
        {/* ФАЗА 1: ТАЄМНИЙ ВИБІР */}
        {gs.phase === 'choosing' && room.status === 'playing' && (
          <>
            {/* Статус суперника та таймер */}
            <div className="w-full flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3">
              <div className="flex items-center gap-2.5">
                {opponentChoice ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : (
                  <HelpCircle className="w-5 h-5 text-amber-400 animate-pulse shrink-0" />
                )}
                <div>
                  <div className="text-sm font-bold">
                    {opponentChoice
                      ? `${opponent?.name} вже зробив вибір!`
                      : `${opponent?.name} обирає...`}
                  </div>
                  <div className="text-xs text-slate-400">
                    {myChoice
                      ? 'Твій хід зафіксовано, чекаємо розкриття'
                      : 'Обери свій варіант нижче'}
                  </div>
                </div>
              </div>

              {secondsLeft !== null && (
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-mono font-bold text-sm ${
                    secondsLeft <= 3
                      ? 'bg-rose-500/20 text-rose-400 animate-pulse'
                      : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  {secondsLeft}с
                </div>
              )}
            </div>

            {/* Кнопки вибору */}
            <div className={`w-full grid gap-2.5 ${gridColsClass}`}>
              {availableMoves.map((item) => {
                const isSelected = myChoice === item.id;
                const isDimmed = Boolean(myChoice) && !isSelected;

                return (
                  <button
                    key={item.id}
                    disabled={Boolean(myChoice)}
                    onClick={() => handleSelectMove(item.id)}
                    className={`p-3.5 sm:p-4 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition select-none ${
                      isSelected
                        ? 'bg-indigo-600/25 border-indigo-400 ring-2 ring-indigo-500/40 scale-[1.02]'
                        : isDimmed
                        ? 'bg-slate-900/40 border-slate-800/60 opacity-40'
                        : 'bg-slate-900 border-slate-800 hover:border-indigo-500/60 hover:bg-slate-800/80 active:scale-95 cursor-pointer'
                    }`}
                  >
                    <span className="text-3xl sm:text-4xl leading-none">{item.emoji}</span>
                    <span className="text-xs sm:text-sm font-bold">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Шпаргалка для режиму Ящірка-Спок */}
            {mode === 'spock' && (
              <div className="w-full bg-slate-900/60 border border-slate-800/80 rounded-xl p-3 text-[11px] text-slate-400 text-center leading-relaxed">
                <strong>Підказка:</strong> Ножиці ріжуть папір і ящірку • Папір накриває камінь і
                спростовує Спока • Камінь ламає ножиці і ящірку • Ящірка отруює Спока і їсть папір
                • Спок ламає ножиці і випаровує камінь
              </div>
            )}

            {/* Шпаргалка для режиму 7 стихій */}
            {mode === 'elements7' && (
              <div className="w-full bg-slate-900/60 border border-slate-800/80 rounded-xl p-3 text-[11px] text-slate-400 space-y-1 leading-relaxed">
                <div className="font-semibold text-slate-300 text-center mb-1">
                  Кожен знак б&apos;є 3 наступні по колу:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5">
                  <span>✊ <strong>Камінь</strong> → вогонь, ножиці, губка</span>
                  <span>🔥 <strong>Вогонь</strong> → ножиці, губка, папір</span>
                  <span>✌️ <strong>Ножиці</strong> → губка, папір, повітря</span>
                  <span>🧽 <strong>Губка</strong> → папір, повітря, вода</span>
                  <span>✋ <strong>Папір</strong> → повітря, вода, камінь</span>
                  <span>💨 <strong>Повітря</strong> → вода, камінь, вогонь</span>
                  <span>🌊 <strong>Вода</strong> → камінь, вогонь, ножиці</span>
                </div>
              </div>
            )}
          </>
        )}

        {/* ФАЗА 2: РОЗКРИТТЯ ВИБОРУ */}
        {gs.phase === 'reveal' && (
          <div className="w-full space-y-5">
            <div className="grid grid-cols-2 gap-3">
              {[currentPlayer, opponent].map((player) => {
                if (!player) return null;
                const moveId = gs.choices?.[player.id];
                const moveObj = MOVES[moveId];
                const isWinner = gs.roundWinnerId === player.id;
                const isMe = player.id === currentPlayer?.id;

                return (
                  <div
                    key={player.id}
                    className={`p-5 rounded-3xl border text-center space-y-2 transition ${
                      isWinner
                        ? 'bg-emerald-500/15 border-emerald-400 shadow-lg shadow-emerald-500/10'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-400 truncate">
                      {player.name} {isMe && '(Ви)'}
                    </div>
                    <div className="text-6xl py-2 leading-none">{moveObj?.emoji}</div>
                    <div className="font-bold text-base">{moveObj?.label}</div>
                  </div>
                );
              })}
            </div>

            {room.status === 'playing' && (
              <div className="w-full bg-slate-900 border border-indigo-500/40 rounded-2xl p-4 text-center space-y-3">
                <div className="text-xs text-slate-400">{gs.winReason}</div>
                <div className="text-lg font-extrabold">
                  {gs.roundWinnerId === 'draw' ? (
                    <span className="text-amber-400">Нічия — очки не нараховано</span>
                  ) : (
                    <>
                      Очко забирає <span className="text-indigo-400">{roundWinner?.name}</span>!
                    </>
                  )}
                </div>
                <button
                  onClick={handleNextRound}
                  className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-sm transition active:scale-98 cursor-pointer"
                >
                  Наступний раунд
                </button>
              </div>
            )}
          </div>
        )}

        {/* ФІНАЛЬНИЙ ЕКРАН ПЕРЕМОГИ В МАТЧІ */}
        {room.status === 'finished' && (
          <div className="w-full bg-slate-900 border border-amber-500/40 rounded-2xl p-5 text-center space-y-4 shadow-xl">
            <div className="text-xs text-slate-400">{gs.winReason}</div>
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 mx-auto">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-amber-400 font-semibold">
                Перемога в матчі!
              </div>
              <h2 className="text-2xl font-extrabold mt-0.5">{matchWinner?.name}</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                onClick={onStartGame}
                className="py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Зіграти ще раз
              </button>
              <button
                onClick={onBackToLobby}
                className="py-3 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Grid className="w-4 h-4" />
                Інша гра
              </button>
              <button
                onClick={onLeaveRoom}
                className="py-3 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Вийти
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}