import type {
  LeaderboardEntry,
  MatchMode,
  RoomSummary,
  SessionUser,
} from "../types/game";

interface LobbyViewProps {
  user: SessionUser;
  rooms: RoomSummary[];
  leaderboard: LeaderboardEntry[];
  selectedMode: MatchMode;
  onModeChange: (mode: MatchMode) => void;
  onCreateRoom: () => void;
  onQuickMatch: () => void;
  onRefresh: () => void;
  onJoinRoom: (matchId: string) => void;
}

export function LobbyView({
  user,
  rooms,
  leaderboard,
  selectedMode,
  onModeChange,
  onCreateRoom,
  onQuickMatch,
  onRefresh,
  onJoinRoom,
}: LobbyViewProps) {
  return (
    <div className="dashboard-grid">
      <section className="panel hero-panel">
        <span className="eyebrow">Welcome back</span>
        <h2>{user.displayName}</h2>
        <p className="muted">
          Create a room for up to 5 users, challenge anyone inside, or use quick
          match to join a random available player.
        </p>

        <div className="mode-switch">
          <button
            className={selectedMode === "classic" ? "chip chip-active" : "chip"}
            onClick={() => onModeChange("classic")}
          >
            Classic
          </button>
          <button
            className={selectedMode === "timed" ? "chip chip-active" : "chip"}
            onClick={() => onModeChange("timed")}
          >
            Timed 30s
          </button>
        </div>

        <div className="hero-actions">
          <button className="primary-button" onClick={onCreateRoom}>
            Create Room
          </button>
          <button className="secondary-button" onClick={onQuickMatch}>
            Quick Match
          </button>
          <button className="secondary-button" onClick={onRefresh}>
            Refresh Lobby
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="section-header">
          <h3>Open Rooms</h3>
          <span>{rooms.length} live</span>
        </div>
        <div className="stack">
          {rooms.length === 0 ? (
            <p className="muted">No open rooms right now. Create one to get started.</p>
          ) : (
            rooms.map((room) => (
              <article key={room.matchId} className="room-card">
                <div>
                  <strong>{room.label}</strong>
                  <p className="muted">
                    {room.mode} • {room.playerCount}/{room.maxPlayers} players •{" "}
                    {room.status}
                  </p>
                </div>
                <button
                  className="secondary-button"
                  onClick={() => onJoinRoom(room.matchId)}
                  disabled={room.playerCount >= room.maxPlayers}
                >
                  Join
                </button>
              </article>
            ))
          )}
        </div>
      </section>

      <section className="panel">
        <div className="section-header">
          <h3>Leaderboard</h3>
          <span>Top players</span>
        </div>
        <div className="stack">
          {leaderboard.length === 0 ? (
            <p className="muted">No completed matches yet.</p>
          ) : (
            leaderboard.map((entry) => (
              <article
                key={`${entry.rank}-${entry.displayName}`}
                className="leader-card"
              >
                <div>
                  <strong>
                    #{entry.rank} {entry.displayName}
                  </strong>
                  <p className="muted">
                    {entry.wins}W / {entry.losses}L / {entry.draws}D • streak{" "}
                    {entry.streak}
                  </p>
                </div>
                <span className="score-badge">{entry.score} pts</span>
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
