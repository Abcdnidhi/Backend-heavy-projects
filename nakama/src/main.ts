const MOVE_OPCODE = 1;
const CHALLENGE_REQUEST_OPCODE = 2;
const CHALLENGE_RESPONSE_OPCODE = 3;
const TURN_TIME_MS = 30_000;
const DISCONNECT_GRACE_MS = 20_000;
const CHALLENGE_EXPIRY_MS = 60_000;
const MAX_ROOM_PLAYERS = 5;
const LEADERBOARD_ID = "global_wins";
const WINNING_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

type MatchMode = "classic" | "timed";
type MatchStatus = "waiting" | "active" | "won" | "draw" | "forfeit" | "abandoned";
type SymbolToken = "X" | "O";

interface PlayerStats {
  wins: number;
  losses: number;
  draws: number;
  streak: number;
}

interface PlayerState {
  userId: string;
  username: string;
  displayName: string;
  symbol: SymbolToken | null;
  connected: boolean;
  presence: nkruntime.Presence | null;
  disconnectAt: number | null;
  stats: PlayerStats;
}

interface ChallengeRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  createdAt: number;
}

interface MatchState {
  matchId: string;
  mode: MatchMode;
  status: MatchStatus;
  board: Array<SymbolToken | null>;
  currentTurn: SymbolToken | null;
  winner: SymbolToken | null;
  winningLine: number[];
  players: Record<string, PlayerState>;
  orderedPlayerIds: string[];
  activePlayerIds: string[];
  pendingChallenges: ChallengeRequest[];
  presenceToUserId: Record<string, string>;
  nextDeadlineAt: number | null;
  message: string;
  emptyTicks: number;
}

interface MovePayload {
  cell: number;
}

interface ChallengePayload {
  targetUserId: string;
}

interface ChallengeResponsePayload {
  challengeId: string;
  accept: boolean;
}

interface StateView {
  matchId: string;
  mode: MatchMode;
  status: MatchStatus;
  board: Array<SymbolToken | null>;
  currentTurn: SymbolToken | null;
  winner: SymbolToken | null;
  winningLine: number[];
  nextDeadlineAt: number | null;
  players: Array<{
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
  }>;
  yourSymbol: SymbolToken | null;
  activePlayerIds: string[];
  incomingChallenges: Array<{
    id: string;
    fromUserId: string;
    fromDisplayName: string;
    toUserId: string;
    toDisplayName: string;
    createdAt: number;
  }>;
  outgoingChallenges: Array<{
    id: string;
    fromUserId: string;
    fromDisplayName: string;
    toUserId: string;
    toDisplayName: string;
    createdAt: number;
  }>;
  message: string;
}

var InitModule: nkruntime.InitModule = function (ctx, logger, nk, initializer) {
  initializer.registerRpc("create_room", rpcCreateRoom);
  initializer.registerRpc("quick_match", rpcQuickMatch);
  initializer.registerRpc("list_rooms", rpcListRooms);
  initializer.registerRpc("get_leaderboard", rpcGetLeaderboard);
  initializer.registerMatchmakerMatched(onMatchmakerMatched);
  initializer.registerMatch("tic_tac_toe", {
    matchInit,
    matchJoinAttempt,
    matchJoin,
    matchLeave,
    matchLoop,
    matchSignal,
    matchTerminate,
  });

  try {
    nk.leaderboardCreate(LEADERBOARD_ID, true, "desc", "best", "0 0 * * 1", {});
  } catch (error) {
    logger.debug("Leaderboard create skipped: %v", error);
  }

  logger.info("Lila Tic-Tac-Toe Nakama module loaded.");
};

function rpcCreateRoom(
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  payload: string,
) {
  if (!ctx.userId) {
    throw new Error("Unauthenticated.");
  }

  const request = payload ? (JSON.parse(payload) as { mode?: MatchMode }) : {};
  const mode: MatchMode = request.mode === "timed" ? "timed" : "classic";
  const matchId = nk.matchCreate("tic_tac_toe", { mode, ownerUserId: ctx.userId });

  logger.info("Created room %s in %s mode for user %s", matchId, mode, ctx.userId);

  return JSON.stringify({ matchId });
}

function rpcListRooms(_: nkruntime.Context, __: nkruntime.Logger, nk: nkruntime.Nakama) {
  const matches = nk.matchList(100, true, "", 0, MAX_ROOM_PLAYERS, "");
  const rooms = matches
    .map((match) => {
      const label = match.label ? JSON.parse(match.label) : {};

      return {
        matchId: match.matchId,
        label: label.title ?? `Room ${match.matchId.slice(0, 8)}`,
        mode: label.mode ?? "classic",
        playerCount: match.size,
        maxPlayers: label.maxPlayers ?? MAX_ROOM_PLAYERS,
        status: label.status ?? "waiting",
        open: label.open ?? false,
      };
    })
    .filter((room) => room.open)
    .map(({ open, ...room }) => room);

  return JSON.stringify({ rooms });
}

function rpcQuickMatch(
  ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  payload: string,
) {
  if (!ctx.userId) {
    throw new Error("Unauthenticated.");
  }

  const request = payload ? (JSON.parse(payload) as { mode?: MatchMode }) : {};
  const mode: MatchMode = request.mode === "timed" ? "timed" : "classic";
  const openMatches = nk.matchList(100, true, "", 0, MAX_ROOM_PLAYERS, "");
  const candidate = openMatches.find((match) => {
    if (!match.label) {
      return false;
    }

    const label = JSON.parse(match.label);
    const playerCount = label.playerCount ?? 0;
    return (
      label.open === true &&
      label.mode === mode &&
      playerCount > 0 &&
      playerCount < MAX_ROOM_PLAYERS
    );
  });

  if (!candidate) {
    throw new Error("No user is online.");
  }

  const matchId = candidate.matchId;

  logger.info("Quick match routed user %s to %s (%s mode)", ctx.userId, matchId, mode);
  return JSON.stringify({ matchId });
}

function rpcGetLeaderboard(_: nkruntime.Context, __: nkruntime.Logger, nk: nkruntime.Nakama) {
  const records = nk.leaderboardRecordsList(LEADERBOARD_ID, [], 10, "", null);

  const leaderboard = records.records.map((record, index) => {
    const stats = readPlayerStats(nk, record.ownerId);

    return {
      rank: index + 1,
      displayName: record.username || `Player ${record.ownerId.slice(0, 6)}`,
      score: record.score,
      wins: stats.wins,
      losses: stats.losses,
      draws: stats.draws,
      streak: stats.streak,
    };
  });

  return JSON.stringify({ leaderboard });
}

function onMatchmakerMatched(
  _: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  matchedUsers: nkruntime.MatchmakerResult[],
) {
  const matchId = nk.matchCreate("tic_tac_toe", {
    mode: "classic",
    matchedUserIds: matchedUsers.map((user) => user.presence.userId),
  });

  logger.info(
    "Created matchmaker room %s for %v",
    matchId,
    matchedUsers.map((user) => user.presence.userId),
  );

  return matchId;
}

const matchInit: nkruntime.MatchInitFunction<MatchState> = function (_, __, ___, params) {
  const mode: MatchMode = params.mode === "timed" ? "timed" : "classic";
  const state: MatchState = {
    matchId: _.matchId,
    mode,
    status: "waiting",
    board: [null, null, null, null, null, null, null, null, null],
    currentTurn: null,
    winner: null,
    winningLine: [],
    players: {},
    orderedPlayerIds: [],
    activePlayerIds: [],
    pendingChallenges: [],
    presenceToUserId: {},
    nextDeadlineAt: null,
    message: "Waiting for players to join the room.",
    emptyTicks: 0,
  };

  return {
    state,
    tickRate: 2,
    label: JSON.stringify({
      mode,
      title: `${mode === "timed" ? "Timed" : "Classic"} Room`,
      open: true,
      maxPlayers: MAX_ROOM_PLAYERS,
      playerCount: 0,
      status: "waiting",
    }),
  };
};

const matchJoinAttempt: nkruntime.MatchJoinAttemptFunction<MatchState> = function (
  _,
  __,
  ___,
  ____,
  _____,
  state,
  presence,
) {
  const reconnecting = Boolean(state.players[presence.userId]);

  if (!reconnecting && state.orderedPlayerIds.length >= MAX_ROOM_PLAYERS) {
    return { state, accept: false, rejectMessage: "Room is full." };
  }

  return { state, accept: true };
};

const matchJoin: nkruntime.MatchJoinFunction<MatchState> = function (
  _,
  logger,
  nk,
  dispatcher,
  __,
  state,
  presences,
) {
  presences.forEach((presence) => {
    state.presenceToUserId[presence.sessionId] = presence.userId;

    const account = nk.usersGetId([presence.userId])[0];
    const existing = state.players[presence.userId];
    const stats = existing?.stats ?? readPlayerStats(nk, presence.userId);

    const player: PlayerState = existing ?? {
      userId: presence.userId,
      username: account?.username ?? presence.username,
      displayName: resolveDisplayName(account, presence.username),
      symbol: null,
      connected: true,
      presence,
      disconnectAt: null,
      stats,
    };

    player.connected = true;
    player.presence = presence;
    player.disconnectAt = null;

    state.players[presence.userId] = player;

    if (state.orderedPlayerIds.indexOf(presence.userId) === -1) {
      state.orderedPlayerIds.push(presence.userId);
    }
  });

  state.message =
    state.activePlayerIds.length === 2
      ? state.message
      : "Room ready. Send a challenge to another player to start.";

  dispatcher.matchLabelUpdate(matchLabel(state));
  broadcastState(dispatcher, state);
  logger.info("Players joined match. Count=%v", state.orderedPlayerIds.length);

  return { state };
};

const matchLeave: nkruntime.MatchLeaveFunction<MatchState> = function (
  _,
  logger,
  __,
  dispatcher,
  ___,
  state,
  presences,
) {
  presences.forEach((presence) => {
    delete state.presenceToUserId[presence.sessionId];
    const player = state.players[presence.userId];

    if (player) {
      player.connected = false;
      player.presence = null;
      player.disconnectAt = Date.now();
    }
  });

  presences.forEach((presence) => {
    state.pendingChallenges = state.pendingChallenges.filter(
      (challenge) =>
        challenge.fromUserId !== presence.userId && challenge.toUserId !== presence.userId,
    );
  });

  if (Object.keys(state.presenceToUserId).length === 0) {
    state.emptyTicks += 1;
  }

  if (state.activePlayerIds.length === 0) {
    state.message = "A player disconnected. Room updated.";
  } else {
    state.message = "A player disconnected. Waiting for reconnect.";
  }
  dispatcher.matchLabelUpdate(matchLabel(state));
  broadcastState(dispatcher, state);
  logger.info("Player left match.");
  return { state };
};

const matchLoop: nkruntime.MatchLoopFunction<MatchState> = function (
  _,
  __,
  nk,
  dispatcher,
  ___,
  state,
  messages,
) {
  state.pendingChallenges = state.pendingChallenges.filter(
    (challenge) => Date.now() - challenge.createdAt < CHALLENGE_EXPIRY_MS,
  );

  messages.forEach((message) => {
    const senderId = message.sender.userId;

    if (message.opCode === MOVE_OPCODE) {
      if (state.status !== "active") {
        return;
      }

      const player = state.players[senderId];
      if (!player || player.symbol !== state.currentTurn) {
        return;
      }

      const payload = JSON.parse(nk.binaryToString(message.data)) as MovePayload;
      if (payload.cell < 0 || payload.cell > 8 || state.board[payload.cell]) {
        return;
      }

      state.board[payload.cell] = player.symbol;

      const winningLine = WINNING_LINES.find((line) =>
        line.every((index) => state.board[index] === player.symbol),
      );

      if (winningLine) {
        state.status = "won";
        state.winner = player.symbol;
        state.winningLine = winningLine;
        state.message = `${player.displayName} wins.`;
        finalizeMatch(nk, state, player.userId, findOpponentId(state, player.userId), false);
      } else if (state.board.every(Boolean)) {
        state.status = "draw";
        state.message = "Draw game.";
        finalizeMatch(nk, state, null, null, true);
      } else {
        state.currentTurn = player.symbol === "X" ? "O" : "X";
        state.message = `${resolveCurrentPlayerName(state)} to play.`;
        state.nextDeadlineAt = state.mode === "timed" ? Date.now() + TURN_TIME_MS : null;
      }

      return;
    }

    if (message.opCode === CHALLENGE_REQUEST_OPCODE) {
      const payload = JSON.parse(nk.binaryToString(message.data)) as ChallengePayload;
      const challenger = state.players[senderId];
      const target = state.players[payload.targetUserId];

      if (
        !challenger ||
        !target ||
        senderId === payload.targetUserId ||
        !challenger.connected ||
        !target.connected ||
        state.activePlayerIds.length > 0 ||
        challenger.symbol !== null ||
        target.symbol !== null
      ) {
        return;
      }

      const duplicate = state.pendingChallenges.find(
        (challenge) =>
          challenge.fromUserId === senderId && challenge.toUserId === payload.targetUserId,
      );

      if (duplicate) {
        state.message = `Challenge already pending for ${target.displayName}.`;
        return;
      }

      state.pendingChallenges.push({
        id: `${senderId}:${payload.targetUserId}:${Date.now()}`,
        fromUserId: senderId,
        toUserId: payload.targetUserId,
        createdAt: Date.now(),
      });
      state.message = `${challenger.displayName} challenged ${target.displayName}.`;
      return;
    }

    if (message.opCode === CHALLENGE_RESPONSE_OPCODE) {
      const payload = JSON.parse(nk.binaryToString(message.data)) as ChallengeResponsePayload;
      const challengeIndex = state.pendingChallenges.findIndex(
        (challenge) =>
          challenge.id === payload.challengeId && challenge.toUserId === senderId,
      );

      if (challengeIndex === -1) {
        return;
      }

      const challenge = state.pendingChallenges[challengeIndex];
      state.pendingChallenges.splice(challengeIndex, 1);

      const challenger = state.players[challenge.fromUserId];
      const target = state.players[challenge.toUserId];

      if (!challenger || !target) {
        return;
      }

      if (!payload.accept) {
        state.message = `${target.displayName} declined ${challenger.displayName}'s challenge.`;
        return;
      }

      if (state.activePlayerIds.length > 0 || !challenger.connected || !target.connected) {
        state.message = "Unable to start game. One player is unavailable.";
        return;
      }

      startGame(state, challenge.fromUserId, challenge.toUserId);
      state.pendingChallenges = state.pendingChallenges.filter(
        (item) =>
          item.fromUserId !== challenge.fromUserId &&
          item.toUserId !== challenge.fromUserId &&
          item.fromUserId !== challenge.toUserId &&
          item.toUserId !== challenge.toUserId,
      );
    }
  });

  if (
    state.status === "active" &&
    state.mode === "timed" &&
    state.nextDeadlineAt &&
    Date.now() > state.nextDeadlineAt
  ) {
    const loserId = getUserIdBySymbol(state, state.currentTurn);
    const winnerId = loserId ? findOpponentId(state, loserId) : null;
    const winner = winnerId ? state.players[winnerId] : null;

    state.status = "forfeit";
    state.message = winner ? `${winner.displayName} wins on timeout.` : "Match ended on timeout.";
    state.winner = winner?.symbol ?? null;
    finalizeMatch(nk, state, winnerId, loserId, false);
  }

  if (state.status === "active") {
    const disconnectedPlayer = state.orderedPlayerIds
      .map((userId) => state.players[userId])
      .find(
        (player) =>
          player &&
          !player.connected &&
          player.disconnectAt !== null &&
          Date.now() - player.disconnectAt > DISCONNECT_GRACE_MS,
      );

    if (disconnectedPlayer) {
      const winnerId = findOpponentId(state, disconnectedPlayer.userId);
      const winner = winnerId ? state.players[winnerId] : null;
      state.status = "abandoned";
      state.winner = winner?.symbol ?? null;
      state.message = winner
        ? `${winner.displayName} wins after opponent disconnect.`
        : "Match abandoned.";
      finalizeMatch(nk, state, winnerId, disconnectedPlayer.userId, false);
    }
  }

  dispatcher.matchLabelUpdate(matchLabel(state));
  broadcastState(dispatcher, state);

  const hasConnections = Object.keys(state.presenceToUserId).length > 0;
  state.emptyTicks = hasConnections ? 0 : state.emptyTicks + 1;
  if (!hasConnections && state.emptyTicks > 30) {
    return null;
  }

  return { state };
};

const matchSignal: nkruntime.MatchSignalFunction<MatchState> = function (
  _,
  logger,
  __,
  ___,
  ____,
  state,
  data,
) {
  logger.debug("Match signal received: %v", data);
  return { state, data: "ignored" };
};

const matchTerminate: nkruntime.MatchTerminateFunction<MatchState> = function (
  _,
  logger,
  __,
  dispatcher,
  ___,
  state,
  graceSeconds,
) {
  logger.info("Terminating match in %v seconds.", graceSeconds);
  broadcastState(dispatcher, state);
  return { state };
};

function broadcastState(dispatcher: nkruntime.MatchDispatcher, state: MatchState) {
  state.orderedPlayerIds.forEach((userId) => {
    const player = state.players[userId];
    if (player?.presence) {
      dispatcher.broadcastMessage(
        MOVE_OPCODE,
        JSON.stringify(toStateView(state, userId)),
        [player.presence],
        null,
        true,
      );
    }
  });
}

function toStateView(state: MatchState, userId: string): StateView {
  return {
    matchId: state.matchId,
    mode: state.mode,
    status: state.status,
    board: state.board,
    currentTurn: state.currentTurn,
    winner: state.winner,
    winningLine: state.winningLine,
    nextDeadlineAt: state.nextDeadlineAt,
    players: state.orderedPlayerIds.map((playerId) => {
      const player = state.players[playerId];
      return {
        userId: player.userId,
        username: player.username,
        displayName: player.displayName,
        symbol: player.symbol,
        connected: player.connected,
        isPlaying: state.activePlayerIds.indexOf(player.userId) !== -1,
        wins: player.stats.wins,
        losses: player.stats.losses,
        draws: player.stats.draws,
        streak: player.stats.streak,
      };
    }),
    yourSymbol: userId && state.players[userId] ? state.players[userId].symbol : null,
    activePlayerIds: state.activePlayerIds,
    incomingChallenges: state.pendingChallenges
      .filter((challenge) => challenge.toUserId === userId)
      .map((challenge) => challengeToView(state, challenge)),
    outgoingChallenges: state.pendingChallenges
      .filter((challenge) => challenge.fromUserId === userId)
      .map((challenge) => challengeToView(state, challenge)),
    message: state.message,
  };
}

function matchLabel(state: MatchState) {
  return JSON.stringify({
    mode: state.mode,
    title: `${state.mode === "timed" ? "Timed" : "Classic"} Room`,
    open: state.orderedPlayerIds.length < MAX_ROOM_PLAYERS,
    playerCount: state.orderedPlayerIds.length,
    maxPlayers: MAX_ROOM_PLAYERS,
    status: state.status,
  });
}

function findOpponentId(state: MatchState, userId: string | null) {
  if (!userId) {
    return null;
  }

  return state.activePlayerIds.find((playerId) => playerId !== userId) ?? null;
}

function getUserIdBySymbol(state: MatchState, symbol: SymbolToken | null) {
  if (!symbol) {
    return null;
  }

  return (
    state.orderedPlayerIds.find(
      (playerId) => state.players[playerId].symbol === symbol,
    ) ?? null
  );
}

function resolveCurrentPlayerName(state: MatchState) {
  const userId = getUserIdBySymbol(state, state.currentTurn);
  return userId ? state.players[userId].displayName : "Next player";
}

function challengeToView(state: MatchState, challenge: ChallengeRequest) {
  return {
    id: challenge.id,
    fromUserId: challenge.fromUserId,
    fromDisplayName: state.players[challenge.fromUserId]?.displayName ?? "Unknown",
    toUserId: challenge.toUserId,
    toDisplayName: state.players[challenge.toUserId]?.displayName ?? "Unknown",
    createdAt: challenge.createdAt,
  };
}

function startGame(state: MatchState, challengerId: string, targetId: string) {
  state.board = [null, null, null, null, null, null, null, null, null];
  state.currentTurn = "X";
  state.winner = null;
  state.winningLine = [];
  state.activePlayerIds = [challengerId, targetId];
  state.status = "active";
  state.nextDeadlineAt = state.mode === "timed" ? Date.now() + TURN_TIME_MS : null;

  state.orderedPlayerIds.forEach((playerId) => {
    state.players[playerId].symbol = null;
  });

  state.players[challengerId].symbol = "X";
  state.players[targetId].symbol = "O";
  state.message = `${state.players[challengerId].displayName} vs ${state.players[targetId].displayName}. X to play.`;
}

function clearActiveGame(state: MatchState) {
  state.activePlayerIds = [];
  state.currentTurn = null;
  state.nextDeadlineAt = null;
  state.orderedPlayerIds.forEach((playerId) => {
    state.players[playerId].symbol = null;
  });
}

function resolveDisplayName(account: nkruntime.User | undefined, fallback: string) {
  if (!account) {
    return fallback;
  }

  const metadata = account.metadata
    ? (typeof account.metadata === "string"
        ? JSON.parse(account.metadata)
        : account.metadata)
    : {};

  return metadata.displayName ?? account.displayName ?? fallback;
}

function readPlayerStats(nk: nkruntime.Nakama, userId: string): PlayerStats {
  const objects = nk.storageRead([
    {
      collection: "player_stats",
      key: userId,
      userId,
    },
  ]);

  if (!objects.length) {
    return { wins: 0, losses: 0, draws: 0, streak: 0 };
  }

  const value =
    typeof objects[0].value === "string"
      ? JSON.parse(objects[0].value)
      : objects[0].value;

  return {
    wins: value.wins ?? 0,
    losses: value.losses ?? 0,
    draws: value.draws ?? 0,
    streak: value.streak ?? 0,
  };
}

function writePlayerStats(nk: nkruntime.Nakama, userId: string, stats: PlayerStats) {
  nk.storageWrite([
    {
      collection: "player_stats",
      key: userId,
      userId,
      permissionRead: 2,
      permissionWrite: 0,
      value: stats,
    },
  ]);
}

function finalizeMatch(
  nk: nkruntime.Nakama,
  state: MatchState,
  winnerId: string | null,
  loserId: string | null,
  draw: boolean,
) {
  if (draw) {
    state.activePlayerIds.forEach((userId) => {
      const player = state.players[userId];
      player.stats.draws += 1;
      player.stats.streak = 0;
      writePlayerStats(nk, userId, player.stats);
    });
    clearActiveGame(state);
    return;
  }

  if (winnerId) {
    const winner = state.players[winnerId];
    winner.stats.wins += 1;
    winner.stats.streak += 1;
    writePlayerStats(nk, winnerId, winner.stats);
    nk.leaderboardRecordWrite(
      LEADERBOARD_ID,
      winnerId,
      winner.username,
      winner.stats.wins * 100 + winner.stats.streak,
      0,
      {},
    );
  }

  if (loserId) {
    const loser = state.players[loserId];
    loser.stats.losses += 1;
    loser.stats.streak = 0;
    writePlayerStats(nk, loserId, loser.stats);
  }

  clearActiveGame(state);
}
