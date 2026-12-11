import { useEffect, useState, useRef } from 'react';
import {
  RotateCcw,
  Grid,
  LogOut,
  Clock,
  Trophy,
  CheckCircle2,
  HelpCircle,
  Shield,
  Target,
} from 'lucide-react';
import GameHeader from '../../components/GameHeader';

const ZONES = [
  { id: 'left', label: 'Ліворуч' },
  { id: 'center', label: 'По центру' },
  { id: 'right', label: 'Праворуч' },
];

// Перевірка переможця за футбольними правилами серії пенальті
const checkMatchWinner = (p1, p2, p1Kicks, p2Kicks, maxRounds) => {
  // Дострокова перемога в основній серії, якщо відставання вже не відіграти
  if (p1Kicks <= maxRounds && p2Kicks <= maxRounds) {
    const rem1 = maxRounds - p1Kicks;
    const rem2 = maxRounds - p2Kicks;
    if (p1.score + rem1 < p2.score) return p2.id;
    if (p2.score + rem2 < p1.score) return p1.id;
  }

  // Перевірка після рівної кількості ударів
  if (p1Kicks === p2Kicks && p1Kicks >= maxRounds) {
    if (p1.score > p2.score) return p1.id;
    if (p2.score > p1.score) return p2.id;
  }

  return null;
};

export default function PenaltyGame({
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

  const maxRounds = room.settings.kicks || 5;
  const turnTimer = room.settings.turnTimer || 0;

  // Ініціалізація 1-го удару (першим б'є хост, гість на воротах)
  useEffect(() => {
    if (!room.gameState && isHost && hostPlayer && guestPlayer) {
      patchRoom({
        gameState: {
          round: 1,
          shooterId: hostPlayer.id,
          keeperId: guestPlayer.id,
          phase: 'choosing', // 'choosing' | 'reveal'
          choices: {
            [hostPlayer.id]: null,
            [guestPlayer.id]: null,
          },
          history: [], // [{ shooterId, goal: boolean }]
          lastShotGoal: null,
          matchWinnerId: null,
          turnDeadline: turnTimer > 0 ? Date.now() + turnTimer * 1000 : null,
        },
      });
    }
  }, [room.gameState, isHost, hostPlayer, guestPlayer, patchRoom, turnTimer]);

  const gs = room.gameState || {
    round: 1,
    shooterId: hostPlayer?.id,
    keeperId: guestPlayer?.id,
    phase: 'choosing',
    choices: {},
    history: [],
    lastShotGoal: null,
    matchWinnerId: null,
    turnDeadline: null,
  };

  const isShooter = currentPlayer?.id === gs.shooterId;
  const shooterPlayer = room.players.find((p) => p.id === gs.shooterId);
  const keeperPlayer = room.players.find((p) => p.id === gs.keeperId);

  const myChoice = gs.choices?.[currentPlayer?.id] || null;
  const opponentChoice = opponent ? gs.choices?.[opponent.id] || null : null;

  const shotZone = gs.choices?.[gs.shooterId] || null;
  const keeperZone = gs.choices?.[gs.keeperId] || null;

  // Фіксація вибору гравця та розрахунок удару, коли обрали обидва
  const submitChoices = (movesMap) => {
    patchRoom((prev) => {
      const curGs = prev.gameState;
      if (!curGs || curGs.phase !== 'choosing' || prev.status !== 'playing') return {};

      const nextChoices = { ...curGs.choices, ...movesMap };
      const sChoice = nextChoices[curGs.shooterId];
      const kChoice = nextChoices[curGs.keeperId];

      // Чекаємо другого гравця
      if (!sChoice || !kChoice) {
        return {
          gameState: {
            ...curGs,
            choices: nextChoices,
          },
        };
      }

      // Обидва обрали: якщо кути не збіглися — ГОЛ!
      const isGoal = sChoice !== kChoice;
      const nextHistory = [...curGs.history, { shooterId: curGs.shooterId, goal: isGoal }];

      const updatedPlayers = prev.players.map((p) =>
        p.id === curGs.shooterId && isGoal ? { ...p, score: p.score + 1 } : p
      );

      const p1 = updatedPlayers[0];
      const p2 = updatedPlayers[1];
      const p1Kicks = nextHistory.filter((h) => h.shooterId === p1.id).length;
      const p2Kicks = nextHistory.filter((h) => h.shooterId === p2.id).length;

      const winnerId = checkMatchWinner(p1, p2, p1Kicks, p2Kicks, maxRounds);

      return {
        status: winnerId ? 'finished' : 'playing',
        players: updatedPlayers,
        gameState: {
          ...curGs,
          phase: 'reveal',
          choices: nextChoices,
          history: nextHistory,
          lastShotGoal: isGoal,
          matchWinnerId: winnerId,
          turnDeadline: null,
        },
      };
    });
  };

  const handleSelectZone = (zoneId) => {
    if (gs.phase !== 'choosing' || myChoice || room.status !== 'playing') return;
    submitChoices({ [currentPlayer.id]: zoneId });
  };

  // Синхронний таймер вибору
  useEffect(() => {
    if (!gs.turnDeadline || gs.phase !== 'choosing' || room.status !== 'playing') {
      setSecondsLeft(null);
      return;
    }

    const pickRandomZone = () => ZONES[Math.floor(Math.random() * ZONES.length)].id;

    const updateTimer = () => {
      const now = Date.now();
      const left = Math.max(0, Math.ceil((gs.turnDeadline - now) / 1000));
      setSecondsLeft(left);

      if (left === 0 && !myChoice && autoMovedDeadlineRef.current !== gs.turnDeadline) {
        autoMovedDeadlineRef.current = gs.turnDeadline;
        submitChoices({ [currentPlayer.id]: pickRandomZone() });
      }

      if (now > gs.turnDeadline + 600 && isHost) {
        const missing = {};
        room.players.forEach((p) => {
          if (!gs.choices?.[p.id]) {
            missing[p.id] = pickRandomZone();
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

  // Наступний удар: міняємо нападника та воротаря місцями
  const handleNextKick = () => {
    const nextShooterId = gs.keeperId;
    const nextKeeperId = gs.shooterId;
    const isNewRound = nextShooterId === hostPlayer.id;

    patchRoom({
      gameState: {
        ...gs,
        round: isNewRound ? gs.round + 1 : gs.round,
        shooterId: nextShooterId,
        keeperId: nextKeeperId,
        phase: 'choosing',
        choices: {
          [hostPlayer.id]: null,
          [guestPlayer.id]: null,
        },
        lastShotGoal: null,
        turnDeadline: turnTimer > 0 ? Date.now() + turnTimer * 1000 : null,
      },
    });
  };

  const matchWinner = room.players.find((p) => p.id === gs.matchWinnerId);
  const isSuddenDeath = gs.round > maxRounds || maxRounds === 1;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <GameHeader
        room={room}
        currentPlayer={currentPlayer}
        onBackToLobby={onBackToLobby}
        onLeaveRoom={onLeaveRoom}
        subtitle={
          isSuddenDeath
            ? `Раунд ${gs.round} • До першого промаху`
            : `Раунд ${gs.round} з ${maxRounds}`
        }
      />

      <main className="flex-1 flex flex-col items-center justify-center p-4 max-w-xl w-full mx-auto space-y-5">
        {/* Індикатор серії ударів (кружечки голів та сейвів) */}
        <div className="w-full grid grid-cols-2 gap-2.5">
          {room.players.map((p) => {
            const playerKicks = gs.history.filter((h) => h.shooterId === p.id);
            const totalSlots = Math.max(maxRounds, playerKicks.length);

            return (
              <div
                key={p.id}
                className="bg-slate-900/70 border border-slate-800/90 rounded-xl px-3 py-2 flex items-center justify-center gap-1.5"
              >
                {Array.from({ length: totalSlots }).map((_, i) => {
                  const kick = playerKicks[i];
                  return (
                    <span
                      key={i}
                      className={`w-3.5 h-3.5 rounded-full border ${
                        !kick
                          ? 'bg-slate-950 border-slate-700'
                          : kick.goal
                          ? 'bg-emerald-500 border-emerald-400 shadow-sm shadow-emerald-500/50'
                          : 'bg-rose-500 border-rose-400'
                      }`}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>

        {/* Верхня плашка ролі та таймера */}
        {room.status === 'playing' && gs.phase === 'choosing' && (
          <div className="w-full flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isShooter
                    ? 'bg-amber-500/15 text-amber-400'
                    : 'bg-cyan-500/15 text-cyan-400'
                }`}
              >
                {isShooter ? <Target className="w-5 h-5" /> : <Shield className="w-5 h-5" />}
              </div>
              <div>
                <div className="text-sm font-bold">
                  {isShooter ? 'Ти б’єш пенальті!' : 'Ти на воротах!'}
                </div>
                <div className="text-xs text-slate-400 flex items-center gap-1">
                  {opponentChoice ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 inline" />
                      <span>{opponent?.name} вже обрав кут</span>
                    </>
                  ) : (
                    <>
                      <HelpCircle className="w-3.5 h-3.5 text-amber-400 inline animate-pulse" />
                      <span>
                        {isShooter
                          ? `Воротар ${keeperPlayer?.name} готується...`
                          : `Нападник ${shooterPlayer?.name} прицілюється...`}
                      </span>
                    </>
                  )}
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
        )}

        {/* ВІЗУАЛЬНІ ВОРОТА (3 ЗОНИ) */}
        <div className="w-full">
          {/* Перекладина та стійки воріт */}
          <div className="relative bg-emerald-950/30 border-t-8 border-x-8 border-slate-200/90 rounded-t-3xl p-3 pt-4 shadow-2xl">
            <div className="grid grid-cols-3 gap-2.5 h-44 sm:h-52">
              {ZONES.map((zone) => {
                const isSelected = gs.phase === 'choosing' && myChoice === zone.id;
                const isDimmed = gs.phase === 'choosing' && Boolean(myChoice) && !isSelected;

                const hasBall = gs.phase === 'reveal' && shotZone === zone.id;
                const hasKeeper = gs.phase === 'reveal' && keeperZone === zone.id;
                const isSavedHere = hasBall && hasKeeper;

                return (
                  <button
                    key={zone.id}
                    disabled={gs.phase !== 'choosing' || Boolean(myChoice) || room.status !== 'playing'}
                    onClick={() => handleSelectZone(zone.id)}
                    className={`relative rounded-2xl border flex flex-col items-center justify-center gap-2 p-2 transition select-none ${
                      gs.phase === 'reveal'
                        ? isSavedHere
                          ? 'bg-amber-500/20 border-amber-400'
                          : hasBall
                          ? 'bg-emerald-500/20 border-emerald-400'
                          : hasKeeper
                          ? 'bg-cyan-500/15 border-cyan-500/50'
                          : 'bg-slate-900/40 border-slate-800/60'
                        : isSelected
                        ? 'bg-indigo-600/30 border-indigo-400 ring-2 ring-indigo-500/40'
                        : isDimmed
                        ? 'bg-slate-900/30 border-slate-800/50 opacity-40'
                        : 'bg-slate-900/70 border-slate-700/80 hover:border-indigo-400 hover:bg-slate-800/90 active:scale-95 cursor-pointer'
                    }`}
                  >
                    {/* Під час фази вибору */}
                    {gs.phase === 'choosing' && (
                      <>
                        <span className="text-2xl sm:text-3xl opacity-80">
                          {isSelected ? (isShooter ? '⚽' : '🧤') : isShooter ? '🎯' : '🛡️'}
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-slate-200">
                          {zone.label}
                        </span>
                      </>
                    )}

                    {/* Під час розкриття удару */}
                    {gs.phase === 'reveal' && (
                      <div className="flex flex-col items-center justify-center gap-1">
                        <div className="flex items-center justify-center gap-1 text-3xl sm:text-4xl leading-none">
                          {hasBall && <span>⚽</span>}
                          {hasKeeper && <span>🧤</span>}
                        </div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300 mt-1">
                          {isSavedHere
                            ? 'Сейв!'
                            : hasBall
                            ? 'Гол!'
                            : hasKeeper
                            ? 'Стрибок'
                            : zone.label}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          {/* Лінія газону */}
          <div className="h-2.5 w-full bg-emerald-600/40 rounded-b-xl border-x border-b border-emerald-500/30" />
        </div>

        {/* Баннер результату удару (якщо матч триває) */}
        {room.status === 'playing' && gs.phase === 'reveal' && (
          <div className="w-full bg-slate-900 border border-indigo-500/40 rounded-2xl p-4 text-center space-y-3">
            <div className="text-lg font-extrabold">
              {gs.lastShotGoal ? (
                <span className="text-emerald-400">
                  ГОЛ! {shooterPlayer?.name} переграв воротаря!
                </span>
              ) : (
                <span className="text-amber-400">
                  СЕЙВ! {keeperPlayer?.name} вгадав кут і врятував ворота!
                </span>
              )}
            </div>
            <button
              onClick={handleNextKick}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-sm transition active:scale-98 cursor-pointer"
            >
              Наступний удар (зміна ролей)
            </button>
          </div>
        )}

        {/* Фінальний екран перемоги в матчі */}
        {room.status === 'finished' && (
          <div className="w-full bg-slate-900 border border-amber-500/40 rounded-2xl p-5 text-center space-y-4 shadow-xl">
            <div className="text-xs text-slate-400">
              {gs.lastShotGoal
                ? `Вирішальний гол забив ${shooterPlayer?.name}!`
                : `Вирішальний сейв зробив ${keeperPlayer?.name}!`}
            </div>
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 mx-auto">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-amber-400 font-semibold">
                Перемога в серії пенальті!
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