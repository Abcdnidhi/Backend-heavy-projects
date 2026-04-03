declare namespace nkruntime {
  interface Context {
    userId?: string;
    matchId: string;
  }

  interface Logger {
    info(message: string, ...args: unknown[]): void;
    debug(message: string, ...args: unknown[]): void;
  }

  interface Presence {
    userId: string;
    sessionId: string;
    username: string;
  }

  interface MatchmakerResult {
    presence: Presence;
  }

  interface Match {
    matchId: string;
    label?: string;
    size: number;
  }

  interface LeaderboardRecord {
    ownerId: string;
    username?: string;
    score: number;
  }

  interface LeaderboardRecordList {
    records: LeaderboardRecord[];
  }

  interface User {
    username?: string;
    displayName?: string;
    metadata?: string | Record<string, unknown>;
  }

  interface StorageObject {
    value: string | Record<string, any>;
  }

  interface Nakama {
    matchCreate(moduleName: string, params: Record<string, unknown>): string;
    matchList(
      limit: number,
      authoritative: boolean,
      label: string,
      minSize: number,
      maxSize: number,
      query: string,
    ): Match[];
    leaderboardCreate(
      id: string,
      authoritative: boolean,
      sortOrder: string,
      operator: string,
      resetSchedule: string,
      metadata: Record<string, unknown>,
    ): void;
    leaderboardRecordsList(
      id: string,
      ownerIds: string[],
      limit: number,
      cursor: string,
      expiry: number | null,
    ): LeaderboardRecordList;
    leaderboardRecordWrite(
      id: string,
      ownerId: string,
      username: string,
      score: number,
      subscore: number,
      metadata: Record<string, unknown>,
    ): void;
    usersGetId(userIds: string[]): User[];
    storageRead(objects: Array<{ collection: string; key: string; userId: string }>): StorageObject[];
    storageWrite(objects: Array<{
      collection: string;
      key: string;
      userId: string;
      permissionRead: number;
      permissionWrite: number;
      value: unknown;
    }>): void;
    binaryToString(data: string | Uint8Array): string;
  }

  interface MatchData {
    opCode: number;
    sender: Presence;
    data: string | Uint8Array;
  }

  interface MatchDispatcher {
    broadcastMessage(
      opCode: number,
      data: string,
      presences?: Presence[] | null,
      sender?: Presence | null,
      reliable?: boolean,
    ): void;
    matchLabelUpdate(label: string): void;
  }

  interface Initializer {
    registerRpc(
      id: string,
      fn: (ctx: Context, logger: Logger, nk: Nakama, payload: string) => string,
    ): void;
    registerMatchmakerMatched(
      fn: (
        ctx: Context,
        logger: Logger,
        nk: Nakama,
        matchedUsers: MatchmakerResult[],
      ) => string,
    ): void;
    registerMatch(
      moduleName: string,
      handlers: {
        matchInit: MatchInitFunction<any>;
        matchJoinAttempt: MatchJoinAttemptFunction<any>;
        matchJoin: MatchJoinFunction<any>;
        matchLeave: MatchLeaveFunction<any>;
        matchLoop: MatchLoopFunction<any>;
        matchSignal: MatchSignalFunction<any>;
        matchTerminate: MatchTerminateFunction<any>;
      },
    ): void;
  }

  type InitModule = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    initializer: Initializer,
  ) => void;

  type MatchInitFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    params: Record<string, any>,
  ) => { state: T; tickRate: number; label: string };

  type MatchJoinAttemptFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: T,
    presence: Presence,
  ) => { state: T; accept: boolean; rejectMessage?: string };

  type MatchJoinFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: T,
    presences: Presence[],
  ) => { state: T };

  type MatchLeaveFunction<T> = MatchJoinFunction<T>;

  type MatchLoopFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: T,
    messages: MatchData[],
  ) => { state: T } | null;

  type MatchSignalFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: T,
    data: string,
  ) => { state: T; data: string };

  type MatchTerminateFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: T,
    graceSeconds: number,
  ) => { state: T };
}
