import type { Auth } from "@/lib/rooms";

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; error: string; reason?: "room-gone" | "kicked" };

export async function api<T>(path: string, init: { method?: string; body?: unknown; auth?: Auth } = {}): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (init.auth?.hostToken) headers["x-host-token"] = init.auth.hostToken;
  if (init.auth?.playerId) headers["x-player-id"] = init.auth.playerId;
  if (init.auth?.playerToken) headers["x-player-token"] = init.auth.playerToken;
  try {
    const res = await fetch(path, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers,
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, error: data.error ?? "Something went wrong.", reason: data.reason };
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, error: "Connection problem. Check your internet and try again." };
  }
}
