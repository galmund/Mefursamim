"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { Session } from "@/lib/session";
import { Button, ErrorText, Screen } from "@/components/ui";

export default function Home({
  notice,
  onHost,
  onJoin,
}: {
  notice: string;
  onHost: (session: Session) => void;
  onJoin: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const createRoom = async () => {
    setBusy(true);
    setError("");
    const res = await api<{ code: string; hostToken: string }>("/api/rooms", { method: "POST" });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    onHost({ role: "host", code: res.data.code, hostToken: res.data.hostToken });
  };

  return (
    <Screen className="justify-between pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="animate-settle relative mb-6 grid size-28 place-items-center rounded-[2rem] card-surface text-6xl" aria-hidden>
          🎭
        </div>
        <h1 className="animate-rise text-[3.25rem] leading-none font-black tracking-[-0.04em] text-accent">Mefursamim</h1>
        <p className="animate-rise mt-4 max-w-xs text-lg leading-snug text-balance text-white/65" style={{ animationDelay: "60ms" }}>
          Collect names anonymously, read them out loud, then put the phones away and play.
        </p>
      </div>

      <div className="animate-rise flex flex-col gap-3" style={{ animationDelay: "120ms" }}>
        <ErrorText>{notice || error}</ErrorText>
        <Button onClick={createRoom} disabled={busy} className="min-h-16">
          <span className="block leading-tight">{busy ? "Creating…" : "Create Room"}</span>
          <span className="block text-sm font-medium opacity-60">I&apos;m the host</span>
        </Button>
        <Button variant="secondary" onClick={onJoin} className="min-h-16">
          <span className="block leading-tight">Join Room</span>
          <span className="block text-sm font-medium opacity-50">I&apos;m a player</span>
        </Button>
      </div>
    </Screen>
  );
}
