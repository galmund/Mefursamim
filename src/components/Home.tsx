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
    <Screen className="justify-between">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="mb-5 text-6xl" aria-hidden>
          🎭
        </div>
        <h1 className="text-5xl font-black tracking-tight text-accent">Mefursamim</h1>
        <p className="mt-4 max-w-xs text-lg text-white/70">
          Collect names anonymously, read them out loud, then put the phones away and play.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <ErrorText>{notice || error}</ErrorText>
        <Button onClick={createRoom} disabled={busy}>
          {busy ? "Creating…" : "Create Room"}
          <span className="block text-sm font-normal opacity-70">I&apos;m the host</span>
        </Button>
        <Button variant="secondary" onClick={onJoin}>
          Join Room
          <span className="block text-sm font-normal opacity-60">I&apos;m a player</span>
        </Button>
      </div>
    </Screen>
  );
}
