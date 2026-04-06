import { Client, Session, Socket } from "@heroiclabs/nakama-js";
import { nanoid } from "nanoid";
import type {
  LeaderboardEntry,
  MatchMode,
  MatchStateView,
  RoomSummary,
  SessionUser,
} from "../types/game";

const SCHEME = import.meta.env.VITE_NAKAMA_SCHEME ?? "http";
const HOST = import.meta.env.VITE_NAKAMA_HOST ?? "127.0.0.1";
// const HOST = import.meta.env.VITE_NAKAMA_HOST ?? "192.168.1.172";

const PORT = import.meta.env.VITE_NAKAMA_PORT ?? "7350";
const SERVER_KEY = import.meta.env.VITE_NAKAMA_SERVER_KEY ?? "supersecret";
const USE_SSL = SCHEME === "https";

export interface MatchSocket {
  socket: Socket;
  leave: () => Promise<void>;
}

export class NakamaService {
  private readonly client = new Client(SERVER_KEY, HOST, PORT, USE_SSL);
  private socket: Socket | null = null;
  private session: Session | null = null;
  private user: SessionUser | null = null;
  private readonly decoder = new TextDecoder();

  get currentUser() {
    return this.user;
  }

  private buildUsername(displayName: string, fallbackSeed: string) {
    return (
      displayName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "") || `player-${fallbackSeed.slice(0, 6)}`
    );
  }

  async authenticate(displayName: string) {
    const fallbackSeed = nanoid();
    const trimmedName = displayName.trim() || "Anonymous Player";
    const username = this.buildUsername(trimmedName, fallbackSeed);
    const deviceId = `lila-device:${username}`;
    sessionStorage.setItem("lila.deviceId", deviceId);

    this.session = await this.client.authenticateDevice(
      deviceId,
      true,
      username,
      { displayName: trimmedName },
    );

    this.user = {
      id: this.session.user_id ?? deviceId,
      username,
      displayName: trimmedName,
      token: this.session.token ?? "",
      existingUser: !this.session.created,
    };

    localStorage.setItem("lila.displayName", this.user.displayName);
    return this.user;
  }

  getSavedDisplayName() {
    return localStorage.getItem("lila.displayName") ?? "";
  }

  async rpc<T>(id: string, payload?: unknown): Promise<T> {
    this.assertAuthenticated();
    const response = await this.client.rpc(
      this.session!,
      id,
      payload ? (payload as object) : {},
    );
    return response.payload as T;
  }

  createRoom(mode: MatchMode) {
    return this.rpc<{ matchId: string }>("create_room", { mode });
  }

  quickMatch(mode: MatchMode) {
    return this.rpc<{ matchId: string }>("quick_match", { mode });
  }

  listRooms() {
    return this.rpc<{ rooms: RoomSummary[] }>("list_rooms");
  }

  getLeaderboard() {
    return this.rpc<{ leaderboard: LeaderboardEntry[] }>("get_leaderboard");
  }

  async connectToMatch(
    matchId: string,
    handlers: {
      onState: (state: MatchStateView) => void;
      onClose?: () => void;
    },
  ): Promise<MatchSocket> {
    this.assertAuthenticated();

    if (!this.socket) {
      this.socket = this.client.createSocket(USE_SSL, true);
      await this.socket.connect(this.session!, true);
    }

    this.socket.onmatchdata = (message) => {
      const raw = typeof message.data === "string" ? message.data : this.decoder.decode(message.data);
      handlers.onState(JSON.parse(raw) as MatchStateView);
    };

    this.socket.ondisconnect = () => {
      handlers.onClose?.();
    };

    await this.socket.joinMatch(matchId);

    return {
      socket: this.socket,
      leave: async () => {
        if (this.socket) {
          await this.socket.leaveMatch(matchId);
        }
      },
    };
  }

  async sendMove(socket: Socket, matchId: string, cell: number) {
    await socket.sendMatchState(matchId, 1, JSON.stringify({ cell }));
  }

  async sendChallenge(socket: Socket, matchId: string, targetUserId: string) {
    await socket.sendMatchState(
      matchId,
      2,
      JSON.stringify({ targetUserId }),
    );
  }

  async respondToChallenge(
    socket: Socket,
    matchId: string,
    challengeId: string,
    accept: boolean,
  ) {
    await socket.sendMatchState(
      matchId,
      3,
      JSON.stringify({ challengeId, accept }),
    );
  }

  private assertAuthenticated() {
    if (!this.session || !this.user) {
      throw new Error("Authenticate before calling Nakama.");
    }
  }
}

export const nakamaService = new NakamaService();
