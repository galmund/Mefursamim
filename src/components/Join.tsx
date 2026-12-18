"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { codeFromUrl } from "@/lib/code";
import type { Session } from "@/lib/session";
import { haptic } from "@/lib/spring";
import { BarButton, Button, Dock, ErrorText, Screen, TopBar } from "@/components/ui";

export default function Join({ onJoined, onBack }: { onJoined: (session: Session) => void; onBack: () => void }) {
  const [code, setCode] = useState(() => codeFromUrl(location.search));
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (clean.length < 4) {
      haptic([20, 40, 20]);
      return setError("Room codes are 4 characters. Ask your host for it.");
    }
    setBusy(true);
    setError("");
    const res = await api<{ code: string; playerId: string; playerToken: string }>(`/api/rooms/${clean}`, {
      body: { action: "join", nickname: nickname.trim() },
    });
    setBusy(false);
    if (!res.ok) {
      haptic([20, 40, 20]);
      return setError(res.error);
    }
    haptic(8);
    onJoined({ role: "player", ...res.data });
  };

  return (
    <Screen>
      <TopBar action={<BarButton onClick={onBack}>← Back</BarButton>} />
      <h1 className="text-[2rem] leading-[1.1] font-black tracking-[-0.03em]">Join a room</h1>
      <p className="mt-2 text-base text-white/55">Ask the host for the 4-letter code.</p>
      <form onSubmit={submit} className="mt-7 flex flex-1 flex-col gap-5">
        <label className="flex flex-col gap-2">
          <span className="px-1 text-sm font-medium text-white/55">Room code</span>
          <input
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase());
              setError("");
            }}
            maxLength={6}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="ABCD"
            enterKeyHint="next"
            className="h-24 rounded-[1.5rem] border border-white/10 bg-white/[0.04] pl-[0.4em] text-center font-mono text-[2.75rem] font-black tracking-[0.4em] text-accent uppercase transition-[border-color,background-color] duration-150 placeholder:text-white/15 focus:border-accent/70 focus:bg-white/[0.07] focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="px-1 text-sm font-medium text-white/55">
            Nickname <span className="text-white/35">· optional, only the host sees it</span>
          </span>
          <input
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={24}
            autoComplete="nickname"
            placeholder="e.g. Dana"
            enterKeyHint="go"
            className="h-14 rounded-2xl border border-white/10 bg-white/[0.04] px-4 text-lg transition-[border-color,background-color] duration-150 placeholder:text-white/25 focus:border-accent/70 focus:bg-white/[0.07] focus:outline-none"
          />
        </label>
        <div className="flex-1" />
        <Dock>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy || code.length < 4}>
            {busy ? "Joining…" : "Join"}
          </Button>
        </Dock>
      </form>
    </Screen>
  );
}
