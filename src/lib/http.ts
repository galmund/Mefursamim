import type { NextRequest } from "next/server";
import { RoomError, type Auth } from "@/lib/rooms";

export function authFrom(req: NextRequest): Auth {
  return {
    hostToken: req.headers.get("x-host-token") ?? undefined,
    playerId: req.headers.get("x-player-id") ?? undefined,
    playerToken: req.headers.get("x-player-token") ?? undefined,
  };
}

export async function handle(run: () => Promise<unknown>) {
  try {
    return Response.json(await run(), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof RoomError) {
      return Response.json({ error: error.message, reason: error.reason }, { status: error.status });
    }
    console.error(error);
    return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
