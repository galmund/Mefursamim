"use client";

import { useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import type { Session } from "@/lib/session";
import { haptic } from "@/lib/spring";
import { BarButton, Button, Dock, ErrorText, Screen, TopBar } from "@/components/ui";

const MIN = 1;
const MAX = 10;

export default function HostSetup({ onCreated, onBack }: { onCreated: (session: Session) => void; onBack: () => void }) {
  const [count, setCount] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const change = (n: number) => {
    const next = Math.min(MAX, Math.max(MIN, n));
    if (next === count) return;
    haptic(4);
    setCount(next);
  };

  const create = async () => {
    setBusy(true);
    setError("");
    const res = await api<{ code: string; hostToken: string; playerId: string; playerToken: string }>("/api/rooms", {
      method: "POST",
      body: { namesPerPlayer: count },
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    haptic(8);
    onCreated({ role: "host", ...res.data });
  };

  return (
    <Screen>
      <TopBar action={<BarButton onClick={onBack}>← Back</BarButton>} />
      <h1 className="text-[2rem] leading-[1.1] font-black tracking-[-0.03em]">New room</h1>
      <p className="mt-2 text-base leading-snug text-white/55">How many names should each player write?</p>

      <section className="card-surface mt-8 flex flex-col items-center rounded-[1.75rem] px-6 py-8">
        <div className="flex w-full items-center justify-between">
          <Step label="Fewer names" onClick={() => change(count - 1)} disabled={count <= MIN}>
            −
          </Step>
          <div className="text-center">
            <span key={count} className="animate-settle block text-[5.5rem] leading-none font-black tracking-[-0.04em] text-accent tabular-nums" aria-live="polite">
              {count}
            </span>
            <span className="mt-2 block text-base text-white/55">{count === 1 ? "name each" : "names each"}</span>
          </div>
          <Step label="More names" onClick={() => change(count + 1)} disabled={count >= MAX}>
            +
          </Step>
        </div>
        <div className="mt-7 flex gap-2" role="group" aria-label="Quick picks">
          {[1, 2, 3, 5].map((n) => (
            <button
              key={n}
              onClick={() => change(n)}
              aria-pressed={count === n}
              className={`tappable min-h-11 min-w-11 rounded-full px-4 text-base font-semibold ${
                count === n ? "bg-accent text-accent-ink" : "bg-white/[0.07] text-white/70"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </section>

      <p className="mt-5 flex items-start gap-2 px-1 text-sm leading-snug text-white/45">
        <span aria-hidden>🔒</span>
        This is locked once the room opens, so everyone writes the same number every round.
      </p>

      <div className="flex-1" />
      <Dock>
        <ErrorText>{error}</ErrorText>
        <Button onClick={create} disabled={busy}>
          {busy ? "Opening room…" : "Create room"}
        </Button>
      </Dock>
    </Screen>
  );
}

function Step({ label, children, onClick, disabled }: { label: string; children: ReactNode; onClick: () => void; disabled: boolean }) {
  return (
    <button
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="tappable size-16 rounded-full bg-white/[0.07] text-3xl font-semibold disabled:opacity-25"
    >
      {children}
    </button>
  );
}
