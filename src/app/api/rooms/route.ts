import { createRoom } from "@/lib/rooms";
import { handle } from "@/lib/http";

export async function POST() {
  return handle(createRoom);
}
