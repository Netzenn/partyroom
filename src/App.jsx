import { useRoom } from './hooks/useRoom';
import HomeScreen from './components/HomeScreen';
import LobbyScreen from './components/LobbyScreen';
import TicTacToeGame from './games/TicTacToe/TicTacToeGame';
import RockPaperScissorsGame from './games/RockPaperScissors/RockPaperScissorsGame';
import PenaltyGame from './games/Penalty/PenaltyGame';
import BluffAuctionGame from './games/BluffAuction/BluffAuctionGame';

export default function App() {
  const {
    room,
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
  } = useRoom();

  const isInMatch = room && (room.status === 'playing' || room.status === 'finished');

  return (
    <>
      {!room && (
        <HomeScreen
          savedName={savedName}
          inviteCode={inviteCode}
          error={error}
          loading={loading}
          onCreateRoom={createRoom}
          onJoinRoom={joinRoom}
        />
      )}

      {room && room.status === 'selecting' && (
        <LobbyScreen
          room={room}
          currentPlayer={currentPlayer}
          isHost={isHost}
          onSelectGame={selectGame}
          onUpdateSetting={updateSetting}
          onToggleReady={toggleReady}
          onStartGame={startGame}
          onLeaveRoom={leaveRoom}
        />
      )}

      {isInMatch && room.selectedGame === 'ttt' && (
        <TicTacToeGame
          room={room}
          currentPlayer={currentPlayer}
          isHost={isHost}
          patchRoom={patchRoom}
          onStartGame={startGame}
          onBackToLobby={backToLobby}
          onLeaveRoom={leaveRoom}
        />
      )}

      {isInMatch && room.selectedGame === 'rps' && (
        <RockPaperScissorsGame
          room={room}
          currentPlayer={currentPlayer}
          isHost={isHost}
          patchRoom={patchRoom}
          onStartGame={startGame}
          onBackToLobby={backToLobby}
          onLeaveRoom={leaveRoom}
        />
      )}

      {isInMatch && room.selectedGame === 'penalty' && (
        <PenaltyGame
          room={room}
          currentPlayer={currentPlayer}
          isHost={isHost}
          patchRoom={patchRoom}
          onStartGame={startGame}
          onBackToLobby={backToLobby}
          onLeaveRoom={leaveRoom}
        />
      )}

      {isInMatch && room.selectedGame === 'auction' && (
        <BluffAuctionGame
          room={room}
          currentPlayer={currentPlayer}
          isHost={isHost}
          patchRoom={patchRoom}
          onStartGame={startGame}
          onBackToLobby={backToLobby}
          onLeaveRoom={leaveRoom}
        />
      )}
    </>
  );
}