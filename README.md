# 🎭 Mefursamim

The setup phase of an in-person party game. Everyone submits names anonymously from their phone, the host reads them out one at a time, then phones go away and the game is played offline.

**Live:** https://mefursamim.vercel.app

<br>

## How a round works

1. **Host** taps **Create Room** and picks **Names per player** (1–10, default 2). The count is locked once the room opens, so every round uses the same number. The host gets a 4-character code (look-alike characters such as 0/O and 1/I/L are never used) and can share an invite link (`/?room=ABCD`). The host plays too by default, with their own **Your names** card in the lobby, or can tap **Skip, I'm just hosting**.
2. **Players** tap **Join Room** and enter the code plus an optional nickname. The nickname is only shown in the host's tracker.
3. Players fill in N names and tap **Submit Names**. Blank entries are rejected and whitespace is trimmed. Duplicates are allowed.
4. The host sees each player live: *Joined*, *Typing…*, *Submitted ✅* or *Offline*.
5. **Lock & Reveal Names** shuffles every name on the server and wipes who wrote what. The host's phone only ever receives the anonymous list.
6. The host shows one name at a time, big, with a `3 / 16` counter, **Next** and **Prev**, and **Shuffle Again** while still on the first name. Arrow keys work on a laptop.
7. After the last name: *All names revealed! Put your phones away and start the game.* **Play Again (New Round)** clears the names and keeps everyone in the room.

**Refresh-safe:** the room, role and player identity are kept in `sessionStorage`, so a refresh, a locked screen or a dropped connection resumes where you were. Half-typed names survive too. Wrong room codes get a clear error. Late joiners during a reveal are told to wait for the next round. Rooms are cleared after 24 hours without activity.

<br>

## Stack

The same as `Termly`, `gymApp` and `japanTrip`:

| Piece | Choice |
| ----- | ------ |
| App | **Next.js 16 (App Router) + React 19 + TypeScript** |
| Styling | **Tailwind CSS v4** |
| Database | **Neon Serverless Postgres** (free tier) |
| ORM | **Prisma 7** with `@prisma/adapter-pg` |
| Hosting | **Vercel Hobby** (free), region `fra1` next to Neon's Frankfurt |

**Why polling instead of WebSockets:** Vercel runs the API as short-lived functions, so it can't keep a socket server open. Room state lives in Postgres instead. The host's screen checks for changes every second and players' screens every 1.5 seconds, and both pause while the screen is hidden. For a lobby of a few to a few dozen phones, this feels instant and costs nothing.

<br>

## Deploy it for free

1. **GitHub:** push this repo to `github.com/galmund/Mefursamim`.
2. **[Neon](https://console.neon.tech):** create a project called `mefursamim` in region **AWS Europe Central 1 (Frankfurt)**. Under **Connect**, copy the **pooled** connection string (host contains `-pooler`) and the **direct** one (toggle "Connection pooling" off). In both, change `sslmode=require` to `sslmode=verify-full`.
3. **Create the tables once**, from this folder:

   ```bash
   cp .env.example .env
   # paste the two Neon strings into DATABASE_URL and DIRECT_URL
   npm install
   npm run db:deploy
   ```

4. **[Vercel](https://vercel.com/new):** import `galmund/Mefursamim`. Before you click **Deploy**, add these environment variables:

   | Variable | Value |
   | -------- | ----- |
   | `DATABASE_URL` | Neon pooled string |
   | `DIRECT_URL` | Neon direct string |

5. Open `https://<your-project>.vercel.app` on any phone. On iPhone, Safari → **Share → Add to Home Screen** makes it feel like an app.

Every push to `main` redeploys automatically.

**Later schema changes:** edit `prisma/schema.prisma`, run `npx prisma migrate dev --name what_changed`, commit the migration, then run `npm run db:deploy` against production.

<br>

## Run it locally (optional)

```bash
docker run -d --name mefursamim-db -p 5435:5432 -e POSTGRES_USER=mef -e POSTGRES_PASSWORD=mef -e POSTGRES_DB=mefursamim postgres:17-alpine
```

```bash
cp .env.example .env
# DATABASE_URL="postgresql://mef:mef@localhost:5435/mefursamim"
# DIRECT_URL="postgresql://mef:mef@localhost:5435/mefursamim"
npm install
npm run db:deploy
npm run dev -- --hostname 0.0.0.0
```

Open http://localhost:3000. To try it with phones on the same Wi-Fi, use `http://<your-computer's-IP>:3000`.

| Script | Does |
| ------ | ---- |
| `npm run dev` | Dev server |
| `npm run build` / `start` | Production build / serve |
| `npm run lint` / `typecheck` | ESLint / TypeScript |
| `npm run db:deploy` | Apply migrations |
| `npm run db:migrate` | Create + apply a migration (dev) |
| `npm run db:studio` | Browse the data |

<br>

## How it's built

```
prisma/schema.prisma          Room (code, settings, phase, shuffled list) → Player (nickname, names, status)
src/lib/rooms.ts              All game rules: create, join, submit, reveal, next/prev, new round
src/app/api/rooms/…           Two route handlers: POST /api/rooms, GET|POST /api/rooms/[code]
src/lib/useRoom.ts            Polling hook (pauses when the tab is hidden, ignores stale responses)
src/components/               Home, Join, Host (lobby, reveal, end), Player (names, waiting)
```

- Identity is a random token per host and per player, sent in request headers and never in the URL.
- Names are kept per player only until the reveal. Then they're shuffled into the room and deleted from the players.
- Next/Prev send the index the host is looking at, so a double tap can't skip a name.
