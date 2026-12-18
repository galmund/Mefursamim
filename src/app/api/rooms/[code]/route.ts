import type { NextRequest } from "next/server";
import { act, getView, joinRoom } from "@/lib/rooms";
import { authFrom, handle } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest, ctx: RouteContext<"/api/rooms/[code]">) {
  const { code } = await ctx.params;
  return handle(() => getView(code, authFrom(req)));
}

export async function POST(req: NextRequest, ctx: RouteContext<"/api/rooms/[code]">) {
  const { code } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const auth = authFrom(req);
  return handle(() => (body.action === "join" ? joinRoom(code, body.nickname, auth) : act(code, auth, body)));
}
