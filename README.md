 HEAD
# Lila Multiplayer Tic-Tac-Toe

Multiplayer Tic-Tac-Toe built with a server-authoritative Nakama backend and a React + TypeScript frontend.

## Tech Stack

- Nakama authoritative matches with TypeScript runtime modules
- React 18 + TypeScript + Vite frontend
- Nakama realtime socket plus RPC APIs for rooms, quick match, and leaderboard data
- Docker Compose for local Postgres and Nakama

## Final Feature Set

- Server-authoritative Tic-Tac-Toe gameplay
- Classic and timed modes
- Room creation with a maximum room size of 5 users
- In-room player roster with display name and username
- Any users inside the room can challenge each other
- Accept/reject popup for challenge requests
- Quick Match from outside a room joins a random available user already online
- Popup message when no user is online for quick match
- Popup message when a room is full
- Persistent wins, losses, draws, and streaks
- Global leaderboard
- Responsive mobile-friendly UI

## Project Structure

```text
.
|-- apps
|   `-- client
|       |-- src
|       |   |-- components
|       |   |-- lib
|       |   |-- types
|       |   |-- App.tsx
|       |   |-- app.css
|       |   `-- main.tsx
|       |-- index.html
|       |-- package.json
|       |-- tsconfig.json
|       `-- vite.config.ts
|-- nakama
|   |-- src
|   |   `-- main.ts
|   |-- package.json
|   `-- tsconfig.json
|-- docker-compose.yml
|-- package.json
`-- README.md
```

## Local Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Build the Nakama runtime module

```bash
npm run build:nakama
```

### 3. Start Nakama and Postgres

```bash
docker compose up
```

### 4. Start the frontend

```bash
npm run dev:client
```

Frontend runs on `http://localhost:5173` and Nakama runs on `http://127.0.0.1:7350`.

## Mobile Testing Over LAN

To test from a phone on the same Wi-Fi network:

1. Find your laptop IPv4 address using `ipconfig`
2. Start the frontend with that IP as the Nakama host:

```powershell
$env:VITE_NAKAMA_HOST="YOUR_LAPTOP_IP"
npm run dev:client
```

3. Open `http://YOUR_LAPTOP_IP:5173` on the phone

If you want a one-off local demo, you can also temporarily hardcode the LAN IP in `apps/client/src/lib/api.ts`.

## Game Flow

### Room Flow

1. A user creates a room
2. Up to 5 users can join the room
3. If the room is already full, the joining user gets a popup saying the room size is exceeded
4. Users inside the room appear in the roster with usernames and live status
5. Any idle user can challenge another idle user
6. The challenged user gets a popup to accept or reject
7. Once accepted, those two users start the match while others remain in the room

### Quick Match Flow

1. A user outside any room clicks `Quick Match`
2. The backend searches for a room with an available online user
3. If one exists, the user joins that room
4. If no user is online, the client shows a popup saying `No user is online.`

### Authoritative Rules

- Clients never decide move validity
- Server validates turn order, board bounds, occupied cells, and game state
- Server controls countdowns, disconnect handling, match resolution, and stat updates

## Manual Test Checklist

- Authenticate from multiple browsers
- Create a room and confirm it appears in the lobby
- Join the room from multiple users up to 5 users
- Attempt a 6th join and confirm room full popup
- Send challenge requests between room members
- Accept and reject challenge popups
- Play full games for win, draw, and timed timeout cases
- Confirm spectators remain in the room during a live match
- Confirm leaderboard updates after completed games
- Confirm quick match joins an available room
- Confirm quick match shows `No user is online.` when nobody is available

## Deployment Notes

### Nakama

- Deploy Postgres and Nakama on a VM or container platform
- Build the Nakama runtime bundle during CI
- Mount or bake `nakama/build` into the container image
- Replace default development secrets before production deployment

### Frontend

- Deploy `apps/client` to Vercel, Netlify, or Cloudflare Pages
- Set `VITE_NAKAMA_HOST`, `VITE_NAKAMA_PORT`, `VITE_NAKAMA_SCHEME`, and `VITE_NAKAMA_SERVER_KEY`

## Interview Notes

This project intentionally emphasizes:

- server-side authority
- multiplayer room orchestration
- in-room player challenge flow
- clear mobile demo path
=======
# Backend-heavy-projects
 3cade6111b82deaf83bf04cb2571ca767bb350da
