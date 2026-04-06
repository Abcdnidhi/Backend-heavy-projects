import { useEffect, useMemo, useRef, useState } from "react";
import { AuthCard } from "./components/AuthCard";
import { GameView } from "./components/GameView";
import { LobbyView } from "./components/LobbyView";
import { nakamaService, type MatchSocket } from "./lib/api";
import type {
  LeaderboardEntry,
  MatchMode,
  MatchStateView,
  RoomSummary,
  SessionUser,
} from "./types/game";

export default function App() {
  const [displayName, setDisplayName] = useState(
    nakamaService.getSavedDisplayName(),
  );
  const [authLoading, setAuthLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [selectedMode, setSelectedMode] = useState<MatchMode>("classic");
  const [matchState, setMatchState] = useState<MatchStateView | null>(null);
  const socketRef = useRef<MatchSocket | null>(null);

  const dismissError = () => {
    setError(null);
  };

  const lobbyReady = useMemo(() => Boolean(user && !matchState), [user, matchState]);

  const loadLobbyData = async () => {
    const [roomsResponse, leaderboardResponse] = await Promise.all([
      nakamaService.listRooms(),
      nakamaService.getLeaderboard(),
    ]);

    setRooms(roomsResponse.rooms);
    setLeaderboard(leaderboardResponse.leaderboard);
  };

  useEffect(() => {
    if (!user) {
      return;
    }

    loadLobbyData().catch(() => {
      setError("Unable to load lobby data.");
    });
  }, [user]);

  useEffect(() => {
    return () => {
      void socketRef.current?.leave();
    };
  }, []);

  const joinMatch = async (matchId: string) => {
    try {
      if (socketRef.current) {
        await socketRef.current.leave();
      }

      socketRef.current = await nakamaService.connectToMatch(matchId, {
        onState: (state) => {
          setMatchState(state);
          setError(null);
        },
        onClose: () => {
          setError("Realtime connection closed. Rejoin from the lobby if needed.");
        },
      });
    } catch (joinError) {
      setError(
        joinError instanceof Error ? joinError.message : "Unable to join room.",
      );
    }
  };

  const handleAuthenticate = async () => {
    setAuthLoading(true);
    setError(null);

    try {
      const sessionUser = await nakamaService.authenticate(displayName);
      setUser(sessionUser);
      if (sessionUser.existingUser) {
        setError("User already exists. Logged into the existing user.");
      }
    } catch (authError) {
      setError(
        authError instanceof Error ? authError.message : "Authentication failed.",
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCreateRoom = async () => {
    try {
      const response = await nakamaService.createRoom(selectedMode);
      await joinMatch(response.matchId);
    } catch (createError) {
      setError(
        createError instanceof Error
          ? createError.message
          : "Unable to create room.",
      );
    }
  };

  const handleQuickMatch = async () => {
    try {
      const response = await nakamaService.quickMatch(selectedMode);
      await joinMatch(response.matchId);
    } catch (quickMatchError) {
      setError(
        quickMatchError instanceof Error
          ? quickMatchError.message
          : "Unable to quick match.",
      );
    }
  };

  const handlePlayMove = async (cell: number) => {
    if (!matchState || !socketRef.current) {
      return;
    }

    try {
      await nakamaService.sendMove(socketRef.current.socket, matchState.matchId, cell);
    } catch (moveError) {
      setError(moveError instanceof Error ? moveError.message : "Move rejected.");
    }
  };

  const handleChallenge = async (targetUserId: string) => {
    if (!matchState || !socketRef.current) {
      return;
    }

    try {
      await nakamaService.sendChallenge(
        socketRef.current.socket,
        matchState.matchId,
        targetUserId,
      );
    } catch (challengeError) {
      setError(
        challengeError instanceof Error
          ? challengeError.message
          : "Unable to send challenge.",
      );
    }
  };

  const handleRespondToChallenge = async (
    challengeId: string,
    accept: boolean,
  ) => {
    if (!matchState || !socketRef.current) {
      return;
    }

    try {
      await nakamaService.respondToChallenge(
        socketRef.current.socket,
        matchState.matchId,
        challengeId,
        accept,
      );
    } catch (challengeError) {
      setError(
        challengeError instanceof Error
          ? challengeError.message
          : "Unable to respond to challenge.",
      );
    }
  };

  const handleLeaveMatch = async () => {
    await socketRef.current?.leave();
    socketRef.current = null;
    setMatchState(null);
    await loadLobbyData();
  };

  const handleBackToLobby = async () => {
    await handleLeaveMatch();
  };

  const handleCreateNewMatch = async () => {
    await handleLeaveMatch();
    await handleCreateRoom();
  };

  return (
    <main className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      {!user ? (
        <AuthCard
          displayName={displayName}
          onChange={setDisplayName}
          onSubmit={handleAuthenticate}
          isLoading={authLoading}
          error={error}
        />
      ) : null}

      {lobbyReady && user ? (
        <LobbyView
          user={user}
          rooms={rooms}
          leaderboard={leaderboard}
          selectedMode={selectedMode}
          onModeChange={setSelectedMode}
          onCreateRoom={handleCreateRoom}
          onQuickMatch={handleQuickMatch}
          onRefresh={() =>
            void loadLobbyData().catch(() => setError("Unable to refresh lobby."))
          }
          onJoinRoom={(matchId) => {
            void joinMatch(matchId);
          }}
        />
      ) : null}

      {matchState ? (
        <GameView
          currentUserId={user!.id}
          state={matchState}
          error={error}
          onPlay={handlePlayMove}
          onLeave={handleLeaveMatch}
          onBackToLobby={handleBackToLobby}
          onCreateNewMatch={handleCreateNewMatch}
          onChallenge={handleChallenge}
          onRespondToChallenge={handleRespondToChallenge}
        />
      ) : null}

      {error ? (
        <section className="challenge-modal">
          <div className="challenge-dialog panel">
            <span className="eyebrow">Notice</span>
            <h3>{error}</h3>
            <div className="hero-actions">
              <button className="primary-button" onClick={dismissError}>
                Close
              </button>
            </div>
          </div>
        </section>
      ) : null}
    </main>
  );
}
