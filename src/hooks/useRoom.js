import { useState, useEffect, useRef, useCallback } from 'react';
import { GAMES } from '../config/games';
import { supabase } from '../lib/supabaseClient';

const generateRoomCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < 4; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

// Перетворюємо рядок з БД (snake_case) у формат нашого React-додатку (camelCase)
const mapDbToRoom = (row) => ({
  id: row.id,
  status: row.status,
  selectedGame: row.selected_game,
  settings: row.settings || {},
  maxPlayers: row.max_players || 2,
  players: row.players || [],
  gameState: row.game_state || null,
});

// Перетворюємо оновлення з React у колонки Supabase
const mapPatchToDb = (patch) => {
  const dbPatch = { updated_at: new Date().toISOString() };
  if ('status' in patch) dbPatch.status = patch.status;
  if ('selectedGame' in patch) dbPatch.selected_game = patch.selectedGame;
  if ('settings' in patch) dbPatch.settings = patch.settings;
  if ('maxPlayers' in patch) dbPatch.max_players = patch.maxPlayers;
  if ('players' in patch) dbPatch.players = patch.players;
  if ('gameState' in patch) dbPatch.game_state = patch.gameState;
  return dbPatch;
};

export function useRoom() {
  const [room, setRoom] = useState(null);
  const [playerId, setPlayerId] = useState(() => localStorage.getItem('hub_player_id') || '');
  const [savedName, setSavedName] = useState(() => localStorage.getItem('hub_player_name') || '');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const roomRef = useRef(room);
  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  // Перевіряємо ?room=XXXX при відкритті сторінки (і повертаємо гравця, якщо він вже в кімнаті)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const codeFromUrl = params.get('room')?.trim().toUpperCase();
    if (!codeFromUrl) return;

    const storedId = localStorage.getItem('hub_player_id');

    const checkUrlRoom = async () => {
      const { data, error: fetchErr } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', codeFromUrl)
        .maybeSingle();

      if (fetchErr || !data) {
        setError('Кімнату за посиланням не знайдено або її вже закрито.');
        window.history.replaceState({}, '', window.location.pathname);
        return;
      }

      const mapped = mapDbToRoom(data);
      const alreadyInside = storedId && mapped.players.some((p) => p.id === storedId);

      if (alreadyInside) {
        setRoom(mapped);
      } else {
        setInviteCode(codeFromUrl);
      }
    };

    checkUrlRoom();
  }, []);

  // Підписка на зміни кімнати в реальному часі (Supabase Realtime)
  useEffect(() => {
    if (!room?.id) return;

    const channel = supabase
      .channel(`room_sync_${room.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${room.id}`,
        },
        (payload) => {
          if (payload.new) {
            const updated = mapDbToRoom(payload.new);
            roomRef.current = updated;
            setRoom(updated);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'rooms',
          filter: `id=eq.${room.id}`,
        },
        () => {
          roomRef.current = null;
          setRoom(null);
          window.history.replaceState({}, '', window.location.pathname);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room?.id]);

  const ensurePlayerIdentity = (name) => {
    const cleanName = name.trim() || 'Гравець';
    localStorage.setItem('hub_player_name', cleanName);
    setSavedName(cleanName);

    let id = playerId;
    if (!id) {
      id = 'p_' + Math.random().toString(36).substring(2, 9);
      localStorage.setItem('hub_player_id', id);
      setPlayerId(id);
    }
    return { id, name: cleanName };
  };

  // Універсальне оновлення кімнати (миттєво локально + відправка в Supabase)
  const patchRoom = useCallback(async (updater) => {
    const current = roomRef.current;
    if (!current) return;

    const patch = typeof updater === 'function' ? updater(current) : updater;
    if (!patch || Object.keys(patch).length === 0) return;

    const nextRoom = { ...current, ...patch };
    roomRef.current = nextRoom;
    setRoom(nextRoom);

    const { error: updateErr } = await supabase
      .from('rooms')
      .update(mapPatchToDb(patch))
      .eq('id', current.id);

    if (updateErr) {
      console.error('Помилка оновлення кімнати:', updateErr);
    }
  }, []);

  // Створити нову кімнату в базі
  const createRoom = async (playerName) => {
    setError('');
    setLoading(true);
    const me = ensurePlayerIdentity(playerName);
    const code = generateRoomCode();
    const initialGame = GAMES.ttt;

    const newRow = {
      id: code,
      status: 'selecting',
      selected_game: initialGame.id,
      settings: { ...initialGame.defaultSettings },
      max_players: 2,
      players: [{ id: me.id, name: me.name, isHost: true, ready: true, score: 0 }],
      game_state: null,
    };

    const { data, error: insertErr } = await supabase
      .from('rooms')
      .insert(newRow)
      .select()
      .single();

    setLoading(false);

    if (insertErr || !data) {
      setError('Не вдалося створити кімнату. Перевір підключення до Supabase.');
      console.error(insertErr);
      return;
    }

    const mapped = mapDbToRoom(data);
    roomRef.current = mapped;
    setRoom(mapped);
    window.history.replaceState({}, '', `?room=${code}`);
  };

  // Приєднатися до кімнати за кодом
  const joinRoom = async (code, playerName) => {
    setError('');
    setLoading(true);
    const me = ensurePlayerIdentity(playerName);
    const cleanCode = code.trim().toUpperCase();

    const { data, error: fetchErr } = await supabase
      .from('rooms')
      .select('*')
      .eq('id', cleanCode)
      .maybeSingle();

    if (fetchErr || !data) {
      setLoading(false);
      setError('Кімнату з таким кодом не знайдено.');
      return;
    }

    const existing = mapDbToRoom(data);
    const alreadyInRoom = existing.players.some((p) => p.id === me.id);

    if (!alreadyInRoom && existing.players.length >= existing.maxPlayers) {
      setLoading(false);
      setError('У цій кімнаті вже грають двоє гравців.');
      return;
    }

    const nextPlayers = alreadyInRoom
      ? existing.players.map((p) => (p.id === me.id ? { ...p, name: me.name } : p))
      : [...existing.players, { id: me.id, name: me.name, isHost: false, ready: false, score: 0 }];

    const { data: updatedData, error: updateErr } = await supabase
      .from('rooms')
      .update({ players: nextPlayers, updated_at: new Date().toISOString() })
      .eq('id', cleanCode)
      .select()
      .single();

    setLoading(false);

    if (updateErr || !updatedData) {
      setError('Не вдалося увійти в кімнату.');
      return;
    }

    const mapped = mapDbToRoom(updatedData);
    roomRef.current = mapped;
    setRoom(mapped);
    setInviteCode('');
    window.history.replaceState({}, '', `?room=${cleanCode}`);
  };

  const selectGame = (gameId) => {
    if (!roomRef.current || !GAMES[gameId]) return;
    patchRoom((prev) => ({
      selectedGame: gameId,
      settings: { ...GAMES[gameId].defaultSettings },
      players: prev.players.map((p) => (p.isHost ? p : { ...p, ready: false })),
    }));
  };

  const updateSetting = (key, value) => {
    if (!roomRef.current) return;
    patchRoom((prev) => ({
      settings: { ...prev.settings, [key]: value },
      players: prev.players.map((p) => (p.isHost ? p : { ...p, ready: false })),
    }));
  };

  const toggleReady = () => {
    if (!roomRef.current) return;
    patchRoom((prev) => ({
      players: prev.players.map((p) =>
        p.id === playerId ? { ...p, ready: !p.ready } : p
      ),
    }));
  };

  const startGame = () => {
    if (!roomRef.current) return;
    patchRoom((prev) => ({
      status: 'playing',
      players: prev.players.map((p) => ({ ...p, score: 0 })),
      gameState: null,
    }));
  };

  const backToLobby = () => {
    if (!roomRef.current) return;
    patchRoom((prev) => ({
      status: 'selecting',
      gameState: null,
      players: prev.players.map((p) =>
        p.isHost ? { ...p, ready: true } : { ...p, ready: false }
      ),
    }));
  };

  const leaveRoom = async () => {
    const current = roomRef.current;
    roomRef.current = null;
    setRoom(null);
    setInviteCode('');
    window.history.replaceState({}, '', window.location.pathname);

    if (!current) return;

    const remainingPlayers = current.players.filter((p) => p.id !== playerId);

    if (remainingPlayers.length === 0) {
      // Якщо всі вийшли — видаляємо порожню кімнату з бази
      await supabase.from('rooms').delete().eq('id', current.id);
    } else {
      // Якщо вийшов хост — передаємо права хоста другому гравцю
      const promotedPlayers = remainingPlayers.map((p, idx) =>
        idx === 0 ? { ...p, isHost: true, ready: true } : p
      );
      await supabase
        .from('rooms')
        .update({
          status: 'selecting',
          players: promotedPlayers,
          game_state: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', current.id);
    }
  };

  const currentPlayer = room?.players.find((p) => p.id === playerId) || null;
  const isHost = Boolean(currentPlayer?.isHost);

  return {
    room,
    playerId,
    savedName,
    inviteCode,
    error,
    loading,
    currentPlayer,
    isHost,
    createRoom,
    joinRoom,
    selectGame,
    updateSetting,
    toggleReady,
    startGame,
    backToLobby,
    leaveRoom,
    patchRoom,
  };
}