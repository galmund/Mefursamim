"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import type { HostView, PlayerView } from "@/lib/rooms";
import type { Session } from "@/lib/session";

export function useRoom<V extends HostView | PlayerView>(
  session: Session,
  intervalMs: number,
  onGone: (message: string) => void,
) {
  const [view, setView] = useState<V | null>(null);
  const [online, setOnline] = useState(true);
  const versionRef = useRef(-1);
  const onGoneRef = useRef(onGone);
  useEffect(() => {
    onGoneRef.current = onGone;
  });

  const auth = session.role === "host"
    ? { hostToken: session.hostToken }
    : { playerId: session.playerId, playerToken: session.playerToken };
  const authKey = JSON.stringify(auth);
  const path = `/api/rooms/${session.code}`;

  const apply = useCallback((next: V) => {
    if (next.version < versionRef.current) return;
    versionRef.current = next.version;
    setView(next);
  }, []);

  const request = useCallback(
    async (body?: Record<string, unknown>) => {
      const res = await api<V>(path, { body, auth: JSON.parse(authKey) });
      if (res.ok) {
        setOnline(true);
        if (res.data && "version" in res.data) apply(res.data);
        return null;
      }
      if (res.status === 0) setOnline(false);
      if (res.reason) onGoneRef.current(res.error);
      return res.error;
    },
    [path, authKey, apply],
  );

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState === "visible") await request();
      if (!stopped) timer = setTimeout(tick, intervalMs);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void request();
    };
    void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [request, intervalMs]);

  return { view, online, act: request };
}
