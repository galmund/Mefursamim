import { createRoom } from "@/lib/rooms";
import { handle } from "@/lib/http";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return handle(() => createRoom(body.namesPerPlayer));
}
