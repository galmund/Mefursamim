# Mefursamim

A small, mobile-first, real-time web app for the setup phase of an in-person party game. Players submit names anonymously, the host reads them out one by one, then everyone puts their phones away and plays offline.

**Stack:** React + Vite + Tailwind CSS v4 on the front end; Node + Express + Socket.io on the back end. Room state lives in memory, so there's no database and nothing to set up.

## Run it locally

Requires Node 20+.

```bash
npm install
```

```bash
npm run dev
```

This starts two processes:

- the Socket.io server on `http://localhost:3001`
- the Vite dev server on `http://localhost:5173`, exposed on your network

Open the **Network** URL Vite prints (for example `http://192.168.1.20:5173`) on every phone. All devices must be on the same Wi-Fi. Phones can't reach `localhost`, because that address means the phone itself.

### Production-style run (one port)

```bash
npm run build
```

```bash
npm start
```

The server then serves the built app and the sockets together on `http://<your-ip>:3001`. Set `PORT` to change the port.

## How a round works

1. **Host** taps **Create Room** and gets a 4-character code (no look-alike characters such as 0/O or 1/I/L). They can set **Names per player** (1–10, default 2) while the lobby is open.
2. **Players** tap **Join Room** and enter the code plus an optional nickname. The nickname only appears in the host's tracker. A link like `/?room=ABCD` pre-fills the code.
3. Players fill in N names and tap **Submit Names**. Blank entries are rejected and whitespace is trimmed. Duplicates are allowed.
4. The host sees each player live: *Joined*, *Typing…*, *Submitted ✅* or *Offline*.
5. **Lock & Reveal Names** shuffles every name on the server and deletes who wrote what. The host gets only the anonymous list, so no device ever sees authorship.
6. The host shows one name at a time with a `3 / 16` counter, **Next** and **Prev** (arrow keys also work), and **Shuffle Again** while still on the first name.
7. After the last name: *All names revealed! Put your phones away and start the game.* **Play Again (New Round)** clears the names and keeps everyone in the room.

## Edge cases handled

- **Refresh or lost connection:** the room, role and player identity are kept in `sessionStorage`, and Socket.io reconnects on its own. Host and players rejoin where they were, and a player's half-typed names are restored.
- **Invalid room code:** you get a clear error message on the Join screen.
- **Late joiners during a reveal:** they're told to wait for the next round.
- **Removing someone:** the host can remove a player who hasn't submitted (for example a duplicate from a second tab).
- **Partial reveal:** if not everyone has submitted, the host is asked to confirm before revealing.
- Rooms with no activity for 6 hours are cleared from memory.

## Project layout

```
server/index.js        Express + Socket.io server, all room logic
src/App.jsx            Top-level view switching and session restore
src/screens/Home.jsx   Landing: Create Room / Join Room
src/screens/Join.jsx   Room code and nickname form
src/screens/Host.jsx   Lobby, reveal presentation, end screen
src/screens/Player.jsx Name form and waiting screens
src/socket.js          Socket client plus helpers
src/ui.jsx             Shared UI pieces
```
