import { useEffect, useState, useRef } from 'react';
import { RotateCcw, Grid, LogOut, Clock, Trophy } from 'lucide-react';
import GameHeader from '../../components/GameHeader';

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // рядки
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // стовпці
  [0, 4, 8], [2, 4, 6],            // діагоналі
];

const getWinningLine = (moves) => {
  if (moves.length < 3) return null;
  const set = new Set(moves);
  return WIN_LINES.find((line) => line.every((idx) => set.has(idx))) || null;
};

export default function TicTacToeGame({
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
  const turnTimer = room.settings.turnTimer || 0;
  const winTarget = room.settings.winTarget || 3;

  // Ініціалізація 1-го раунду: першим за X грає хост
  useEffect(() => {
    if (!room.gameState && isHost && hostPlayer) {
      patchRoom({
        gameState: {
          round: 1,
          xPlayerId: hostPlayer.id,
          turn: 'X',
          xMoves: [],
          oMoves: [],
          winningLine: null,
          roundWinnerId: null,
          matchWinnerId: null,
          turnDeadline: turnTimer > 0 ? Date.now() + turnTimer * 1000 : null,
        },
      });
    }
  }, [room.gameState, isHost, hostPlayer, patchRoom, turnTimer]);

  const gs = room.gameState || {
    round: 1,
    xPlayerId: hostPlayer?.id,
    turn: 'X',
    xMoves: [],
    oMoves: [],
    winningLine: null,
    roundWinnerId: null,
    matchWinnerId: null,
    turnDeadline: null,
  };

  // Визначаємо, хто в поточному раунді грає за X, а хто за O
  const myMark = currentPlayer?.id === gs.xPlayerId ? 'X' : 'O';
  const xPlayer = room.players.find((p) => p.id === gs.xPlayerId) || hostPlayer;
  const oPlayer = room.players.find((p) => p.id !== gs.xPlayerId) || guestPlayer;
  const activeTurnPlayer = gs.turn === 'X' ? xPlayer : oPlayer;

  const isMyTurn = gs.turn === myMark && !gs.roundWinnerId && room.status === 'playing';
  const occupied = new Set([...gs.xMoves, ...gs.oMoves]);

  // Підсвічуємо фігуру, яка зникне наступною
  const vanishingIndex =
    !gs.roundWinnerId && gs.turn === 'X' && gs.xMoves.length === 3
      ? gs.xMoves[0]
      : !gs.roundWinnerId && gs.turn === 'O' && gs.oMoves.length === 3
      ? gs.oMoves[0]
      : null;

  const handleCellClick = (index) => {
    if (!isMyTurn || occupied.has(index)) return;

    const nextXMoves =
      myMark === 'X'
        ? gs.xMoves.length >= 3
          ? [...gs.xMoves.slice(1), index]
          : [...gs.xMoves, index]
        : gs.xMoves;

    const nextOMoves =
      myMark === 'O'
        ? gs.oMoves.length >= 3
          ? [...gs.oMoves.slice(1), index]
          : [...gs.oMoves, index]
        : gs.oMoves;

    const activeMoves = myMark === 'X' ? nextXMoves : nextOMoves;
    const winningLine = getWinningLine(activeMoves);

    if (winningLine) {
      const updatedPlayers = room.players.map((p) =>
        p.id === currentPlayer.id ? { ...p, score: p.score + 1 } : p
      );
      const winnerObj = updatedPlayers.find((p) => p.id === currentPlayer.id);
      const isMatchOver = winnerObj.score >= winTarget;

      patchRoom({
        status: isMatchOver ? 'finished' : 'playing',
        players: updatedPlayers,
        gameState: {
          ...gs,
          xMoves: nextXMoves,
          oMoves: nextOMoves,
          winningLine,
          roundWinnerId: currentPlayer.id,
          matchWinnerId: isMatchOver ? currentPlayer.id : null,
          turnDeadline: null,
        },
      });
    } else {
      const nextTurn = myMark === 'X' ? 'O' : 'X';
      patchRoom({
        gameState: {
          ...gs,
          xMoves: nextXMoves,
          oMoves: nextOMoves,
          turn: nextTurn,
          turnDeadline: turnTimer > 0 ? Date.now() + turnTimer * 1000 : null,
        },
      });
    }
  };

  // Синхронний таймер ходу
  useEffect(() => {
    if (!gs.turnDeadline || gs.roundWinnerId || room.status !== 'playing') {
      setSecondsLeft(null);
      return;
    }

    const updateTimer = () => {
      const left = Math.max(0, Math.ceil((gs.turnDeadline - Date.now()) / 1000));
      setSecondsLeft(left);

      if (left === 0 && isMyTurn && autoMovedDeadlineRef.current !== gs.turnDeadline) {
        autoMovedDeadlineRef.current = gs.turnDeadline;
        const freeCells = [0, 1, 2, 3, 4, 5, 6, 7, 8].filter((i) => !occupied.has(i));
        if (freeCells.length > 0) {
          const randomCell = freeCells[Math.floor(Math.random() * freeCells.length)];
          handleCellClick(randomCell);
        }
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 200);
    return () => clearInterval(interval);
  });

  // Наступний раунд: передаємо X іншому гравцю, і він ходить першим
  const handleNextRound = () => {
    const nextXPlayerId =
      gs.xPlayerId === hostPlayer?.id ? guestPlayer?.id : hostPlayer?.id;

    patchRoom({
      gameState: {
        round: gs.round + 1,
        xPlayerId: nextXPlayerId,
        turn: 'X',
        xMoves: [],
        oMoves: [],
        winningLine: null,
        roundWinnerId: null,
        matchWinnerId: null,
        turnDeadline: turnTimer > 0 ? Date.now() + turnTimer * 1000 : null,
      },
    });
  };

  const roundWinner = room.players.find((p) => p.id === gs.roundWinnerId);
  const matchWinner = room.players.find((p) => p.id === gs.matchWinnerId);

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
        {/* Індикатор черги та таймера */}
        {room.status === 'playing' && !roundWinner && (
          <div className="w-full flex items-center justify-between bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center font-extrabold text-lg ${
                  gs.turn === 'X'
                    ? 'bg-cyan-500/20 text-cyan-400'
                    : 'bg-rose-500/20 text-rose-400'
                }`}
              >
                {gs.turn}
              </span>
              <div>
                <div className="text-sm font-bold">
                  {isMyTurn ? 'Твій хід!' : `Хід суперника (${activeTurnPlayer?.name})`}
                </div>
                <div className="text-xs text-slate-400">
                  У цьому раунді ти граєш за{' '}
                  <strong className={myMark === 'X' ? 'text-cyan-400' : 'text-rose-400'}>
                    {myMark}
                  </strong>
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

        {/* Статичне ігрове поле 3x3 */}
        <div className="w-full max-w-[330px] aspect-square grid grid-cols-3 grid-rows-3 gap-2.5 bg-slate-900/80 p-3 rounded-3xl border border-slate-800 shadow-2xl">
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => {
            const isX = gs.xMoves.includes(idx);
            const isO = gs.oMoves.includes(idx);
            const mark = isX ? 'X' : isO ? 'O' : null;
            const isVanishing = idx === vanishingIndex;
            const isWinCell = gs.winningLine?.includes(idx);

            return (
              <button
                key={idx}
                disabled={!isMyTurn || Boolean(mark)}
                onClick={() => handleCellClick(idx)}
                className={`relative w-full h-full min-w-0 min-h-0 overflow-hidden rounded-2xl flex items-center justify-center transition select-none ${
                  isWinCell
                    ? 'bg-emerald-500/25 border-2 border-emerald-400 scale-[1.02]'
                    : 'bg-slate-950 border border-slate-800/90'
                } ${
                  isMyTurn && !mark
                    ? 'hover:bg-slate-900 hover:border-indigo-500/50 active:scale-95 cursor-pointer'
                    : 'cursor-default'
                }`}
              >
                {mark && (
                  <span
                    className={`text-5xl font-black leading-none transition-all ${
                      mark === 'X' ? 'text-cyan-400' : 'text-rose-400'
                    } ${isVanishing ? 'opacity-40 scale-90 animate-pulse' : 'opacity-100'}`}
                  >
                    {mark}
                  </span>
                )}

                {isVanishing && (
                  <span className="absolute bottom-1.5 inset-x-0 text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-none">
                    зникне
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Підказка правила під полем */}
        {room.status === 'playing' && !roundWinner && (
          <p className="text-xs text-slate-500 text-center">
            Максимум 3 фігури на полі (4-й хід стирає найстарішу)
          </p>
        )}

        {/* Баннер завершення окремого раунду */}
        {room.status === 'playing' && roundWinner && (
          <div className="w-full bg-slate-900 border border-indigo-500/40 rounded-2xl p-4 text-center space-y-3">
            <div className="text-base font-bold">
              Раунд забрав <span className="text-indigo-400">{roundWinner.name}</span>!
            </div>
            <button
              onClick={handleNextRound}
              className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-sm transition active:scale-98 cursor-pointer"
            >
              Наступний раунд
            </button>
          </div>
        )}

        {/* Фінальний екран перемоги в матчі */}
        {room.status === 'finished' && (
          <div className="w-full bg-slate-900 border border-amber-500/40 rounded-2xl p-5 text-center space-y-4 shadow-xl">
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