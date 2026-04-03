# Lila Multiplayer Tic-Tac-Toe

Production-ready, multiplayer Tic-Tac-Toe built with a server-authoritative Nakama backend and a React + TypeScript frontend.

## Tech Stack

- Nakama authoritative matches with TypeScript runtime modules
- React 18 + TypeScript + Vite frontend
- Nakama realtime socket + RPC APIs for room creation, discovery, and leaderboard data
- Docker Compose for local infrastructure

## Features

- Server-authoritative Tic-Tac-Toe game loop
- Classic and timed game modes
- Room creation, room discovery, direct room joins, and automatic matchmaking
- Graceful disconnect handling with reconnect support
- Persistent player stats with wins, losses, draws, and streaks
- Global leaderboard powered by Nakama leaderboards
- Mobile-friendly responsive UI

## Project Structure

```text
.
├── apps
│   └── client
│       ├── src
│       │   ├── components
│       │   ├── lib
│       │   ├── types
│       │   ├── App.tsx
│       │   ├── app.css
│       │   └── main.tsx
│       ├── index.html
│       ├── package.json
│       ├── tsconfig.json
│       └── vite.config.ts
├── nakama
│   ├── src
│   │   └── main.ts
│   ├── package.json
│   └── tsconfig.json
├── docker-compose.yml
├── package.json
└── README.md
```

## Local Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Build the Nakama runtime modules

```bash
npm run build:nakama
```

### 3. Start Nakama + Postgres

```bash
docker compose up
```

### 4. Start the frontend

```bash
npm run dev:client
```

Frontend runs on `http://localhost:5173` and Nakama runs on `http://127.0.0.1:7350`.

## How The System Works

### Authentication

The client authenticates using `authenticateDevice`, storing a generated device ID in local storage so players can reconnect to existing matches.

### Match Lifecycle

1. Player creates a room through an RPC or joins automatic matchmaking.
2. Nakama creates a server-authoritative match.
3. Players join the match over the realtime socket.
4. All moves are validated server-side before the board state changes.
5. Results are persisted to storage and leaderboard entries are updated.

### Authoritative Rules

- Clients never decide the outcome of a move
- Server validates turn order, board bounds, cell occupancy, and game status
- Server owns timers, forfeits, disconnect grace periods, and win detection

## Multiplayer Testing

1. Open the frontend in two browser tabs or on two devices.
2. Enter separate display names.
3. Use either:
   - `Quick Match` to let Nakama match both players automatically
   - `Create Room` and `Join` from the room list
4. Play a full match and verify state sync, timers, and leaderboard updates.

## Deployment

### Nakama

- Deploy Postgres and Nakama to a cloud VM, ECS/Fargate, GCP Compute Engine, or DigitalOcean App Platform.
- Build the Nakama module bundle during CI.
- Mount or bake the compiled `nakama/build` output into the container image.
- Expose ports `7350` and `7351` behind HTTPS/WebSocket termination.

### Frontend

- Deploy `apps/client` to Vercel, Netlify, or Cloudflare Pages.
- Set the production Nakama host and server key using environment variables.

## Interview Notes

This implementation intentionally favors:

- Strong server-side ownership of game rules
- Clean separation between client UI and backend game orchestration
- Bonus features that demonstrate product thinking: timed mode, reconnect flow, persistent stats, and leaderboard support
