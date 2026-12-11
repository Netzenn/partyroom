import { useEffect, useState } from 'react';
import {
  RotateCcw,
  Grid,
  LogOut,
  Trophy,
  CheckCircle2,
  HelpCircle,
  Coins,
  Lock,
} from 'lucide-react';
import GameHeader from '../../components/GameHeader';

export default function BluffAuctionGame({
  room,
  currentPlayer,
  isHost,
  patchRoom,
  onStartGame,
  onBackToLobby,
  onLeaveRoom,
}) {
  const [bidInput, setBidInput] = useState(0);

  const hostPlayer = room.players[0];
  const guestPlayer = room.players[1];
  const opponent = room.players.find((p) => p.id !== currentPlayer?.id);

  const maxRounds = room.settings.rounds || 5;
  const startCoins = room.settings.startCoins || 100;

  // Ініціалізація 1-го раунду хостом
  useEffect(() => {
    if (!room.gameState && isHost && hostPlayer && guestPlayer) {
      patchRoom({
        gameState: {
          round: 1,
          phase: 'choosing', // 'choosing' | 'reveal'
          coins: {
            [hostPlayer.id]: startCoins,
            [guestPlayer.id]: startCoins,
          },
          bids: {
            [hostPlayer.id]: null,
            [guestPlayer.id]: null,
          },
          history: [],
          roundWinnerId: null,
          roundSummary: '',
          matchWinnerId: null,
          matchSummary: '',
        },
      });
    }
  }, [room.gameState, isHost, hostPlayer, guestPlayer, patchRoom, startCoins]);

  const gs = room.gameState || {
    round: 1,
    phase: 'choosing',
    coins: {
      [hostPlayer?.id]: startCoins,
      [guestPlayer?.id]: startCoins,
    },
    bids: {},
    history: [],
    roundWinnerId: null,
    roundSummary: '',
    matchWinnerId: null,
    matchSummary: '',
  };

  const myCoins = gs.coins?.[currentPlayer?.id] ?? startCoins;
  const opponentCoins = opponent ? gs.coins?.[opponent.id] ?? startCoins : startCoins;

  const myLockedBid = gs.bids?.[currentPlayer?.id] ?? null;
  const opponentLockedBid = opponent ? gs.bids?.[opponent.id] ?? null : null;

  // Скидаємо повзунок ставки на початку кожного нового раунду або при зміні ролі в тесті
  useEffect(() => {
    setBidInput(Math.min(10, myCoins));
  }, [gs.round, currentPlayer?.id, myCoins]);

  const clampBid = (val) => Math.max(0, Math.min(myCoins, Number(val) || 0));

  const handleLockBid = () => {
    if (gs.phase !== 'choosing' || myLockedBid !== null || room.status !== 'playing') return;
    const safeBid = clampBid(bidInput);

    patchRoom((prev) => {
      const curGs = prev.gameState;
      if (!curGs || curGs.phase !== 'choosing' || prev.status !== 'playing') return {};

      const nextBids = { ...curGs.bids, [currentPlayer.id]: safeBid };
      const p1 = prev.players[0];
      const p2 = prev.players[1];
      const p1Bid = nextBids[p1.id];
      const p2Bid = nextBids[p2.id];

      // Чекаємо, поки другий гравець зробить ставку
      if (p1Bid === null || p1Bid === undefined || p2Bid === null || p2Bid === undefined) {
        return {
          gameState: {
            ...curGs,
            bids: nextBids,
          },
        };
      }

      // Обидва зробили ставки — списуємо монети в обох
      const nextCoins = {
        [p1.id]: Math.max(0, (curGs.coins[p1.id] ?? startCoins) - p1Bid),
        [p2.id]: Math.max(0, (curGs.coins[p2.id] ?? startCoins) - p2Bid),
      };

      let roundWinnerId = 'draw';
      let roundSummary = `Нічия! Обидва поставили по ${p1Bid} монет`;

      if (p1Bid > p2Bid) {
        roundWinnerId = p1.id;
        roundSummary = `${p1.name} перебиває ставку (${p1Bid} проти ${p2Bid})`;
      } else if (p2Bid > p1Bid) {
        roundWinnerId = p2.id;
        roundSummary = `${p2.name} перебиває ставку (${p2Bid} проти ${p1Bid})`;
      }

      const updatedPlayers = prev.players.map((p) =>
        p.id === roundWinnerId ? { ...p, score: p.score + 1 } : p
      );

      const up1 = updatedPlayers[0];
      const up2 = updatedPlayers[1];
      const remainingRounds = maxRounds - curGs.round;

      let matchWinnerId = null;
      let matchSummary = roundSummary;

      // Дострокова перемога, якщо суперник уже не наздожене за раундами
      if (up1.score > up2.score + remainingRounds) {
        matchWinnerId = up1.id;
        matchSummary = `Дострокова перемога за рахунком ${up1.score}:${up2.score}`;
      } else if (up2.score > up1.score + remainingRounds) {
        matchWinnerId = up2.id;
        matchSummary = `Дострокова перемога за рахунком ${up2.score}:${up1.score}`;
      } else if (curGs.round >= maxRounds) {
        // Завершився останній раунд
        if (up1.score > up2.score) {
          matchWinnerId = up1.id;
        } else if (up2.score > up1.score) {
          matchWinnerId = up2.id;
        } else if (nextCoins[up1.id] > nextCoins[up2.id]) {
          matchWinnerId = up1.id;
          matchSummary = `Нічия за балами (${up1.score}:${up2.score}), перемога за залишком монет (${nextCoins[up1.id]} проти ${nextCoins[up2.id]})`;
        } else if (nextCoins[up2.id] > nextCoins[up1.id]) {
          matchWinnerId = up2.id;
          matchSummary = `Нічия за балами (${up1.score}:${up2.score}), перемога за залишком монет (${nextCoins[up2.id]} проти ${nextCoins[up1.id]})`;
        } else {
          matchWinnerId = 'draw';
          matchSummary = `Рівний рахунок (${up1.score}:${up2.score}) і однаковий залишок монет!`;
        }
      }

      const nextHistory = [
        ...curGs.history,
        {
          round: curGs.round,
          bids: { [p1.id]: p1Bid, [p2.id]: p2Bid },
          winnerId: roundWinnerId,
        },
      ];

      return {
        status: matchWinnerId ? 'finished' : 'playing',
        players: updatedPlayers,
        gameState: {
          ...curGs,
          phase: 'reveal',
          coins: nextCoins,
          bids: nextBids,
          history: nextHistory,
          roundWinnerId,
          roundSummary,
          matchWinnerId,
          matchSummary,
        },
      };
    });
  };

  const handleNextRound = () => {
    patchRoom({
      gameState: {
        ...gs,
        round: gs.round + 1,
        phase: 'choosing',
        bids: {
          [hostPlayer.id]: null,
          [guestPlayer.id]: null,
        },
        roundWinnerId: null,
        roundSummary: '',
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
        subtitle={`Раунд ${gs.round} з ${maxRounds}`}
      />

      <main className="flex-1 flex flex-col items-center justify-center p-4 max-w-xl w-full mx-auto space-y-4">
        {/* Баланс монет обох гравців */}
        <div className="w-full grid grid-cols-2 gap-2.5">
          {[currentPlayer, opponent].map((p) => {
            if (!p) return null;
            const isMe = p.id === currentPlayer?.id;
            const balance = gs.coins?.[p.id] ?? startCoins;

            return (
              <div
                key={p.id}
                className="bg-slate-900/80 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between"
              >
                <span className="text-xs text-slate-400 truncate pr-2">
                  Банк {isMe ? 'ваш' : p.name}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono font-bold text-sm text-amber-300">
                  <Coins className="w-4 h-4 text-amber-400" />
                  {balance}
                </span>
              </div>
            );
          })}
        </div>

        {/* Історія раундів (компактні індикатори) */}
        <div className="w-full flex items-center justify-center gap-1.5">
          {Array.from({ length: maxRounds }).map((_, idx) => {
            const item = gs.history[idx];
            const isCurrent = !item && idx + 1 === gs.round;
            const wonByMe = item?.winnerId === currentPlayer?.id;
            const isDraw = item?.winnerId === 'draw';

            return (
              <div
                key={idx}
                className={`h-2 flex-1 rounded-full transition ${
                  !item
                    ? isCurrent
                      ? 'bg-indigo-500 animate-pulse'
                      : 'bg-slate-800'
                    : isDraw
                    ? 'bg-amber-400'
                    : wonByMe
                    ? 'bg-emerald-500'
                    : 'bg-rose-500'
                }`}
              />
            );
          })}
        </div>

        {/* ФАЗА 1: ТАЄМНА СТАВКА */}
        {gs.phase === 'choosing' && room.status === 'playing' && (
          <div className="w-full space-y-4">
            {/* Статус суперника */}
            <div className="w-full flex items-center gap-2.5 bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3">
              {opponentLockedBid !== null ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              ) : (
                <HelpCircle className="w-5 h-5 text-amber-400 animate-pulse shrink-0" />
              )}
              <div>
                <div className="text-sm font-bold">
                  {opponentLockedBid !== null
                    ? `${opponent?.name} вже зробив ставку!`
                    : `${opponent?.name} рахує монети...`}
                </div>
                <div className="text-xs text-slate-400">
                  {myLockedBid !== null
                    ? 'Твою ставку прийнято, чекаємо розкриття'
                    : `У суперника залишилось ${opponentCoins} монет`}
                </div>
              </div>
            </div>

            {myLockedBid === null ? (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 space-y-5 shadow-xl">
                {/* Відображення обраної суми */}
                <div className="text-center space-y-1">
                  <div className="text-xs uppercase tracking-wider text-slate-400">
                    Твоя ставка на раунд {gs.round}
                  </div>
                  <div className="flex items-center justify-center gap-2 text-4xl font-black font-mono text-amber-400">
                    <Coins className="w-7 h-7" />
                    {bidInput}
                  </div>
                  <div className="text-xs text-slate-500">
                    Після раунду залишиться: <strong className="text-slate-300">{myCoins - bidInput}</strong> монет
                  </div>
                </div>

                {/* Повзунок */}
                <input
                  type="range"
                  min={0}
                  max={myCoins}
                  value={bidInput}
                  disabled={myCoins === 0}
                  onChange={(e) => setBidInput(clampBid(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer"
                />

                {/* Точне підлаштування та швидкі пресети */}
                <div className="space-y-2">
                  <div className="grid grid-cols-4 gap-2">
                    {[-10, -1, 1, 10].map((delta) => (
                      <button
                        key={delta}
                        type="button"
                        disabled={myCoins === 0}
                        onClick={() => setBidInput((prev) => clampBid(prev + delta))}
                        className="py-2 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 font-mono text-xs font-bold transition cursor-pointer"
                      >
                        {delta > 0 ? `+${delta}` : delta}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setBidInput(0)}
                      className="py-2 px-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300 transition cursor-pointer"
                    >
                      0 (Блеф)
                    </button>
                    <button
                      type="button"
                      disabled={myCoins < 2}
                      onClick={() => setBidInput(Math.floor(myCoins / 2))}
                      className="py-2 px-2 rounded-xl bg-slate-950 hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-xs font-semibold text-slate-300 transition cursor-pointer"
                    >
                      Половина ({Math.floor(myCoins / 2)})
                    </button>
                    <button
                      type="button"
                      disabled={myCoins === 0}
                      onClick={() => setBidInput(myCoins)}
                      className="py-2 px-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-40 border border-amber-500/30 text-xs font-semibold text-amber-300 transition cursor-pointer"
                    >
                      Ва-банк ({myCoins})
                    </button>
                  </div>
                </div>

                {/* Кнопка підтвердження */}
                <button
                  onClick={handleLockBid}
                  className="w-full py-3.5 px-5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 font-bold text-base flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 transition active:scale-98 cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  Поставити {bidInput} монет
                </button>
              </div>
            ) : (
              <div className="bg-slate-900 border border-indigo-500/40 rounded-3xl p-6 text-center space-y-2">
                <div className="text-xs uppercase tracking-wider text-indigo-400 font-semibold">
                  Ставку зафіксовано
                </div>
                <div className="text-3xl font-black font-mono text-amber-400">
                  {myLockedBid} монет
                </div>
                <p className="text-xs text-slate-400">
                  Очікуємо, поки {opponent?.name} підтвердить свою ставку...
                </p>
              </div>
            )}
          </div>
        )}

        {/* ФАЗА 2: РОЗКРИТТЯ СТАВОК */}
        {gs.phase === 'reveal' && (
          <div className="w-full space-y-4">
            <div className="grid grid-cols-2 gap-3">
              {[currentPlayer, opponent].map((player) => {
                if (!player) return null;
                const bidVal = gs.bids?.[player.id] ?? 0;
                const isWinner = gs.roundWinnerId === player.id;
                const isMe = player.id === currentPlayer?.id;

                return (
                  <div
                    key={player.id}
                    className={`p-5 rounded-3xl border text-center space-y-1.5 transition ${
                      isWinner
                        ? 'bg-emerald-500/15 border-emerald-400 shadow-lg shadow-emerald-500/10'
                        : 'bg-slate-900 border-slate-800'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-400 truncate">
                      {player.name} {isMe && '(Ви)'}
                    </div>
                    <div className="flex items-center justify-center gap-1.5 text-4xl font-black font-mono text-amber-400 py-2">
                      <Coins className="w-6 h-6" />
                      {bidVal}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Залишок: <strong className="text-slate-200">{gs.coins?.[player.id] ?? 0}</strong>
                    </div>
                  </div>
                );
              })}
            </div>

            {room.status === 'playing' && (
              <div className="w-full bg-slate-900 border border-indigo-500/40 rounded-2xl p-4 text-center space-y-3">
                <div className="text-xs text-slate-400">{gs.roundSummary}</div>
                <div className="text-lg font-extrabold">
                  {gs.roundWinnerId === 'draw' ? (
                    <span className="text-amber-400">Нічия — монети згоріли в обох</span>
                  ) : (
                    <>
                      Бал забирає <span className="text-indigo-400">{roundWinner?.name}</span>!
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
            <div className="text-xs text-slate-400">{gs.matchSummary}</div>
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-400 mx-auto">
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-amber-400 font-semibold">
                {gs.matchWinnerId === 'draw' ? 'Підсумок партії' : 'Перемога в аукціоні!'}
              </div>
              <h2 className="text-2xl font-extrabold mt-0.5">
                {gs.matchWinnerId === 'draw' ? 'Бойова нічия!' : matchWinner?.name}
              </h2>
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