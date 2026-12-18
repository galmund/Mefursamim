import { randomBytes, randomInt } from "node:crypto";
import { prisma } from "@/lib/db";

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 4;
const MIN_NAMES = 1;
const MAX_NAMES = 10;
const MAX_NAME_LENGTH = 60;
const MAX_NICKNAME_LENGTH = 24;
const ONLINE_MS = 8_000;
const SEEN_WRITE_MS = 3_000;
const ROOM_TTL_MS = 24 * 60 * 60 * 1000;

export type Phase = "LOBBY" | "REVEAL" | "DONE";

export type HostView = {
  role: "host";
  code: string;
  phase: Phase;
  version: number;
  namesPerPlayer: number;
  players: { id: string; nickname: string; connected: boolean; typing: boolean; submitted: boolean }[];
  reveal: { names: string[]; index: number } | null;
};

export type PlayerView = {
  role: "player";
  code: string;
  phase: Phase;
  version: number;
  namesPerPlayer: number;
  nickname: string;
  submitted: boolean;
};

export type Auth = { hostToken?: string; playerId?: string; playerToken?: string };

export class RoomError extends Error {
  constructor(
    public status: number,
    message: string,
    public reason?: "room-gone" | "kicked",
  ) {
    super(message);
  }
}

const token = () => randomBytes(16).toString("hex");
const clampCount = (n: unknown) => Math.min(MAX_NAMES, Math.max(MIN_NAMES, Math.round(Number(n)) || 2));
export const normalizeCode = (c: unknown) => String(c ?? "").trim().toUpperCase();

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function randomCode() {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return code;
}

export async function createRoom() {
  await prisma.room.deleteMany({ where: { updatedAt: { lt: new Date(Date.now() - ROOM_TTL_MS) } } });
  const hostToken = token();
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = randomCode();
    const taken = await prisma.room.findUnique({ where: { code }, select: { code: true } });
    if (taken) continue;
    const playerId = token().slice(0, 12);
    const playerToken = token();
    await prisma.room.create({
      data: {
        code,
        hostToken,
        revealList: [],
        players: { create: { id: playerId, token: playerToken, nickname: "Host", names: [] } },
      },
    });
    return { code, hostToken, playerId, playerToken };
  }
  throw new RoomError(503, "Couldn't find a free room code. Try again.");
}

async function loadRoom(code: string) {
  const room = await prisma.room.findUnique({
    where: { code },
    include: { players: { orderBy: { joinedAt: "asc" } } },
  });
  if (!room) throw new RoomError(404, "That room no longer exists.", "room-gone");
  return room;
}

type LoadedRoom = Awaited<ReturnType<typeof loadRoom>>;

function identify(room: LoadedRoom, auth: Auth) {
  if (auth.hostToken) {
    if (auth.hostToken !== room.hostToken) throw new RoomError(403, "You're not the host of this room.");
    return { kind: "host" as const };
  }
  if (auth.playerId) {
    const player = room.players.find((p) => p.id === auth.playerId);
    if (!player || player.token !== auth.playerToken) {
      throw new RoomError(404, "The host removed you from the room.", "kicked");
    }
    return { kind: "player" as const, player };
  }
  throw new RoomError(401, "Join the room first.");
}

function hostView(room: LoadedRoom): HostView {
  const now = Date.now();
  return {
    role: "host",
    code: room.code,
    phase: room.phase,
    version: room.version,
    namesPerPlayer: room.namesPerPlayer,
    players: room.players.map((p) => ({
      id: p.id,
      nickname: p.nickname,
      connected: now - p.seenAt.getTime() < ONLINE_MS,
      typing: p.typing,
      submitted: p.submitted,
    })),
    reveal: room.phase === "LOBBY" ? null : { names: room.revealList, index: room.revealIndex },
  };
}

function playerView(room: LoadedRoom, player: LoadedRoom["players"][number]): PlayerView {
  return {
    role: "player",
    code: room.code,
    phase: room.phase,
    version: room.version,
    namesPerPlayer: room.namesPerPlayer,
    nickname: player.nickname,
    submitted: player.submitted,
  };
}

export async function getView(rawCode: string, auth: Auth): Promise<HostView | PlayerView> {
  const room = await loadRoom(normalizeCode(rawCode));
  const who = identify(room, auth);
  const stale = new Date(Date.now() - SEEN_WRITE_MS);
  if (who.kind === "host") {
    if (room.hostSeenAt < stale) {
      await prisma.room.update({ where: { code: room.code }, data: { hostSeenAt: new Date() } });
    }
    return hostView(room);
  }
  if (who.player.seenAt < stale) {
    await prisma.player.update({ where: { id: who.player.id }, data: { seenAt: new Date() } });
  }
  return playerView(room, who.player);
}

export async function joinRoom(rawCode: string, nickname: unknown, auth: Auth) {
  const code = normalizeCode(rawCode);
  const room = await prisma.room.findUnique({ where: { code }, include: { players: { select: { id: true, token: true } } } });
  if (!room) throw new RoomError(404, `No room with code "${code || "—"}". Check the code with your host.`);

  const existing = room.players.find((p) => p.id === auth.playerId && p.token === auth.playerToken);
  if (existing) return { code, playerId: existing.id, playerToken: existing.token };

  const playerId = token().slice(0, 12);
  const playerToken = token();
  const clean = String(nickname ?? "").trim().slice(0, MAX_NICKNAME_LENGTH);
  await prisma.player.create({
    data: {
      id: playerId,
      token: playerToken,
      roomCode: code,
      nickname: clean || `Player ${room.players.length + 1}`,
      names: [],
    },
  });
  return { code, playerId, playerToken };
}

type Body = Record<string, unknown> & { action?: string };

export async function act(rawCode: string, auth: Auth, body: Body) {
  const code = normalizeCode(rawCode);
  const room = await loadRoom(code);
  const who = identify(room, auth);
  const bump = { version: { increment: 1 } };

  if (who.kind === "host") {
    switch (body.action) {
      case "setCount":
        await prisma.room.updateMany({
          where: { code, phase: "LOBBY" },
          data: { namesPerPlayer: clampCount(body.namesPerPlayer), ...bump },
        });
        break;

      case "kick":
        await prisma.player.deleteMany({ where: { id: String(body.playerId), roomCode: code, submitted: false } });
        break;

      case "reveal": {
        if (room.phase !== "LOBBY") break;
        const names = room.players.flatMap((p) => p.names);
        if (names.length === 0) throw new RoomError(400, "No names have been submitted yet.");
        await prisma.$transaction([
          prisma.room.updateMany({
            where: { code, phase: "LOBBY" },
            data: { phase: "REVEAL", revealList: shuffle(names), revealIndex: 0, ...bump },
          }),
          prisma.player.updateMany({ where: { roomCode: code }, data: { names: [], typing: false } }),
        ]);
        break;
      }

      case "shuffle":
        await prisma.room.updateMany({
          where: { code, phase: "REVEAL", revealIndex: 0 },
          data: { revealList: shuffle(room.revealList), ...bump },
        });
        break;

      case "next": {
        const from = Number(body.from);
        if (room.phase !== "REVEAL" || room.revealIndex !== from) break;
        const last = from >= room.revealList.length - 1;
        await prisma.room.updateMany({
          where: { code, phase: "REVEAL", revealIndex: from },
          data: last ? { phase: "DONE", ...bump } : { revealIndex: from + 1, ...bump },
        });
        break;
      }

      case "prev": {
        if (room.phase === "DONE") {
          await prisma.room.updateMany({ where: { code, phase: "DONE" }, data: { phase: "REVEAL", ...bump } });
          break;
        }
        const from = Number(body.from);
        if (room.phase !== "REVEAL" || room.revealIndex !== from || from === 0) break;
        await prisma.room.updateMany({
          where: { code, phase: "REVEAL", revealIndex: from },
          data: { revealIndex: from - 1, ...bump },
        });
        break;
      }

      case "newRound":
        await prisma.$transaction([
          prisma.room.update({
            where: { code },
            data: { phase: "LOBBY", revealList: [], revealIndex: 0, ...bump },
          }),
          prisma.player.updateMany({
            where: { roomCode: code },
            data: { names: [], submitted: false, typing: false },
          }),
        ]);
        break;

      default:
        throw new RoomError(400, "Unknown action.");
    }
    return getView(code, auth);
  }

  const { player } = who;
  switch (body.action) {
    case "typing":
      if (!player.submitted && player.typing !== !!body.typing) {
        await prisma.player.update({ where: { id: player.id }, data: { typing: !!body.typing, seenAt: new Date() } });
      }
      break;

    case "submit": {
      if (room.phase !== "LOBBY") throw new RoomError(409, "The host already started revealing names.");
      if (player.submitted) throw new RoomError(409, "You already submitted.");
      const names = Array.isArray(body.names) ? body.names : [];
      if (names.length !== room.namesPerPlayer) {
        throw new RoomError(400, `Please enter exactly ${room.namesPerPlayer} name${room.namesPerPlayer === 1 ? "" : "s"}.`);
      }
      const cleaned = names.map((n) => String(n ?? "").trim().replace(/\s+/g, " ").slice(0, MAX_NAME_LENGTH));
      if (cleaned.some((n) => !n)) throw new RoomError(400, "Names cannot be blank.");
      const { count } = await prisma.player.updateMany({
        where: { id: player.id, submitted: false, room: { phase: "LOBBY" } },
        data: { names: cleaned, submitted: true, typing: false, seenAt: new Date() },
      });
      if (count === 0) throw new RoomError(409, "The host already started revealing names.");
      break;
    }

    case "leave":
      await prisma.player.deleteMany({ where: { id: player.id } });
      return { left: true };

    default:
      throw new RoomError(400, "Unknown action.");
  }
  return getView(code, auth);
}
