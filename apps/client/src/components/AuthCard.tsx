interface AuthCardProps {
  displayName: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  isLoading: boolean;
  error: string | null;
}

export function AuthCard({
  displayName,
  onChange,
  onSubmit,
  isLoading,
  error,
}: AuthCardProps) {
  return (
    <section className="panel auth-panel">
      <span className="eyebrow">Server-authoritative multiplayer</span>
      <h1>Lila Tic-Tac-Toe</h1>
      <p className="muted">
        Join with a display name, then create a room or jump into an open game.
      </p>

      <label className="field">
        <span>Display name</span>
        <input
          value={displayName}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Ava"
          maxLength={24}
        />
      </label>

      <button className="primary-button" onClick={onSubmit} disabled={isLoading}>
        {isLoading ? "Connecting..." : "Enter Lobby"}
      </button>

      {error ? <p className="error-text">{error}</p> : null}
    </section>
  );
}

