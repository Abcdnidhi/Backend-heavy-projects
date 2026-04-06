export type MatchMode = "classic" | "timed";

export type MatchStatus =
  | "waiting"
  | "active"
  | "won"
  | "draw"
  | "forfeit"
  | "abandoned";

export type SymbolToken = "X" | "O";

export interface RoomSummary {
  matchId: string;
  label: string;
  mode: MatchMode;
  playerCount: number;
  maxPlayers: number;
  status: MatchStatus;
}

export interface PlayerView {
  userId: string;
  username: string;
  displayName: string;
  symbol: SymbolToken | null;
  connected: boolean;
  isPlaying: boolean;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
}

export interface ChallengeRequestView {
  id: string;
  fromUserId: string;
  fromDisplayName: string;
  toUserId: string;
  toDisplayName: string;
  createdAt: number;
}

export interface MatchStateView {
  matchId: string;
  mode: MatchMode;
  status: MatchStatus;
  board: Array<SymbolToken | null>;
  currentTurn: SymbolToken | null;
  winner: SymbolToken | null;
  winningLine: number[];
  nextDeadlineAt: number | null;
  players: PlayerView[];
  yourSymbol: SymbolToken | null;
  activePlayerIds: string[];
  incomingChallenges: ChallengeRequestView[];
  outgoingChallenges: ChallengeRequestView[];
  message: string;
}

export interface LeaderboardEntry {
  rank: number;
  displayName: string;
  score: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
}

export interface SessionUser {
  id: string;
  username: string;
  displayName: string;
  token: string;
  existingUser?: boolean;
}
