import type { MatchStateView } from "../types/game";

interface GameViewProps {
  currentUserId: string;
  state: MatchStateView;
  error: string | null;
  onPlay: (cell: number) => void;
  onLeave: () => void;
  onBackToLobby: () => void;
  onCreateNewMatch: () => void;
  onChallenge: (targetUserId: string) => void;
  onRespondToChallenge: (challengeId: string, accept: boolean) => void;
}

function formatCountdown(deadlineAt: number | null) {
  if (!deadlineAt) {
    return "No turn timer";
  }

  const seconds = Math.max(0, Math.ceil((deadlineAt - Date.now()) / 1000));
  return `${seconds}s left`;
}

export function GameView({
  currentUserId,
  state,
  error,
  onPlay,
  onLeave,
  onBackToLobby,
  onCreateNewMatch,
  onChallenge,
  onRespondToChallenge,
}: GameViewProps) {
  const activeTurnPlayer = state.players.find(
    (player) => player.symbol === state.currentTurn,
  );
  const isFinished = state.status !== "active" && state.status !== "waiting";
  const incomingChallenge = state.incomingChallenges[0] ?? null;
  const hasLiveGame = state.activePlayerIds.length === 2;

  return (
    <div className="dashboard-grid">
      <section className="panel game-panel">
        <div className="section-header">
          <div>
            <span className="eyebrow">Room</span>
            <h2>{state.mode === "timed" ? "Timed Room" : "Classic Room"}</h2>
          </div>
          <div className="hero-actions">
            {isFinished ? (
              <>
                <button className="secondary-button" onClick={onBackToLobby}>
                  Back to Lobby
                </button>
                <button className="primary-button" onClick={onCreateNewMatch}>
                  New Match
                </button>
              </>
            ) : null}
            <button className="secondary-button" onClick={onLeave}>
              Leave Match
            </button>
          </div>
        </div>

        <div className="game-meta">
          <div>
            <strong>Status</strong>
            <p>{state.message}</p>
          </div>
          <div>
            <strong>Turn</strong>
            <p>
              {activeTurnPlayer
                ? `${activeTurnPlayer.displayName} (${state.currentTurn})`
                : hasLiveGame
                  ? "Game loading"
                  : "Waiting for a challenge"}
            </p>
          </div>
          <div>
            <strong>Timer</strong>
            <p>{formatCountdown(state.nextDeadlineAt)}</p>
          </div>
        </div>

        <div className="board">
          {state.board.map((cell, index) => {
            const isWinningCell = state.winningLine.includes(index);
            const disabled =
              !state.yourSymbol ||
              state.currentTurn !== state.yourSymbol ||
              state.status !== "active" ||
              Boolean(cell);

            return (
              <button
                key={index}
                className={isWinningCell ? "cell cell-winning" : "cell"}
                onClick={() => onPlay(index)}
                disabled={disabled}
              >
                {cell}
              </button>
            );
          })}
        </div>

        {!hasLiveGame ? (
          <div className="room-actions-panel">
            <strong>Room Actions</strong>
            <p className="muted">
              Challenge an idle player in the roster. They will receive an accept or reject popup.
            </p>
          </div>
        ) : null}

        {error ? <p className="error-text">{error}</p> : null}
      </section>

      <section className="panel">
        <div className="section-header">
          <h3>Players</h3>
          <span>{state.matchId.slice(0, 8)}</span>
        </div>
        <div className="stack">
          {state.players.map((player) => {
            const outgoingChallenge = state.outgoingChallenges.find(
              (challenge) => challenge.toUserId === player.userId,
            );
            const canChallenge =
              !hasLiveGame &&
              !state.yourSymbol &&
              player.connected &&
              !player.isPlaying &&
              player.userId !== currentUserId &&
              !outgoingChallenge;

            return (
              <article key={player.userId} className="player-card">
                <div>
                  <strong>
                    {player.displayName} {player.symbol ? `(${player.symbol})` : ""}
                  </strong>
                  <p className="muted">
                    @{player.username} • {player.connected ? "Connected" : "Disconnected"} • {player.isPlaying ? "Playing" : "Idle"} • {player.wins}W / {player.losses}L / {player.draws}D
                  </p>
                </div>
                <div className="player-actions">
                  {outgoingChallenge ? (
                    <span className="score-badge">Challenge sent</span>
                  ) : null}
                  {canChallenge ? (
                    <button
                      className="secondary-button"
                      onClick={() => onChallenge(player.userId)}
                    >
                      Challenge
                    </button>
                  ) : null}
                  <span
                    className={
                      player.connected ? "status-dot" : "status-dot status-dot-offline"
                    }
                  />
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {incomingChallenge ? (
        <section className="challenge-modal">
          <div className="challenge-dialog panel">
            <span className="eyebrow">Challenge Request</span>
            <h3>{incomingChallenge.fromDisplayName} wants to play</h3>
            <p className="muted">
              Accept to start a new match in this room, or reject to stay idle.
            </p>
            <div className="hero-actions">
              <button
                className="secondary-button"
                onClick={() => onRespondToChallenge(incomingChallenge.id, false)}
              >
                Reject
              </button>
              <button
                className="primary-button"
                onClick={() => onRespondToChallenge(incomingChallenge.id, true)}
              >
                Accept
              </button>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
