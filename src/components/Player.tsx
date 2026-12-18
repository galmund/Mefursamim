"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { PlayerView } from "@/lib/rooms";
import { DRAFT_KEY, type Session } from "@/lib/session";
import { useRoom } from "@/lib/useRoom";
import { Button, Centered, ErrorText, Screen, TopBar } from "@/components/ui";

type Act = (body: Record<string, unknown>) => Promise<string | null>;

function loadDraft(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "[]");
  } catch {
    return [];
  }
}

export default function Player({
  session,
  onExit,
}: {
  session: Extract<Session, { role: "player" }>;
  onExit: (message?: string) => void;
}) {
  const { view: room, online, act } = useRoom<PlayerView>(session, 1500, onExit);

  if (!room) return <Centered>Joining room…</Centered>;

  const leave = async () => {
    if (!confirm("Leave this room?")) return;
    await act({ action: "leave" });
    onExit();
  };

  const topBar = (
    <TopBar
      online={online}
      action={
        <button onClick={leave} className="min-h-11 px-2 text-white/60">
          Leave
        </button>
      }
    />
  );

  if (room.phase === "LOBBY" && !room.submitted) return <NameForm room={room} topBar={topBar} act={act} />;

  const message =
    room.phase === "LOBBY"
      ? { emoji: "🙌", title: "You're in!", body: "Put your phone on standby and wait for the host to read the names." }
      : room.phase === "REVEAL"
        ? room.submitted
          ? { emoji: "👂", title: "Listen up!", body: "The host is reading the names out loud." }
          : {
              emoji: "⏳",
              title: "Round in progress",
              body: "The host is already reading names. You'll be able to submit in the next round.",
            }
        : { emoji: "🎉", title: "All names revealed!", body: "Put your phone away and start the game." };

  return (
    <Screen>
      {topBar}
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="text-7xl" aria-hidden>
          {message.emoji}
        </div>
        <h1 className="mt-6 text-4xl font-black text-accent">{message.title}</h1>
        <p className="mt-4 max-w-xs text-xl text-white/80">{message.body}</p>
        <p className="mt-8 text-sm text-white/40">
          Room <span className="font-mono font-bold text-white/70">{room.code}</span> · {room.nickname}
        </p>
      </div>
    </Screen>
  );
}

function NameForm({ room, topBar, act }: { room: PlayerView; topBar: ReactNode; act: Act }) {
  const count = room.namesPerPlayer;
  const [names, setNames] = useState(loadDraft);
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const typingRef = useRef(false);

  const fields = Array.from({ length: count }, (_, i) => names[i] ?? "");
  const blanks = fields.map((n) => !n.trim());

  useEffect(() => {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(names));
    const typing = names.some((n) => n?.trim());
    if (typing !== typingRef.current) {
      typingRef.current = typing;
      act({ action: "typing", typing });
    }
  }, [names, act]);

  const update = (i: number, value: string) => {
    setNames((prev) => {
      const next = [...prev];
      next[i] = value;
      return next;
    });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (blanks.some(Boolean)) {
      setShowErrors(true);
      setError("Fill in every name before submitting.");
      return;
    }
    setBusy(true);
    setError("");
    const failure = await act({ action: "submit", names: fields.map((n) => n.trim()) });
    setBusy(false);
    if (failure) return setError(failure);
    sessionStorage.removeItem(DRAFT_KEY);
  };

  return (
    <Screen>
      {topBar}
      <h1 className="text-3xl font-bold">Your {count === 1 ? "name" : `${count} names`}</h1>
      <p className="mt-2 text-white/60">Celebrities, characters, anyone. Nobody will know who wrote what.</p>
      <form onSubmit={submit} noValidate className="mt-6 flex flex-1 flex-col gap-3">
        {fields.map((value, i) => {
          const invalid = showErrors && blanks[i];
          return (
            <label key={i} className="flex flex-col gap-1">
              <span className="sr-only">Name {i + 1}</span>
              <input
                value={value}
                onChange={(e) => update(i, e.target.value)}
                maxLength={60}
                autoComplete="off"
                autoCorrect="off"
                enterKeyHint={i === count - 1 ? "done" : "next"}
                placeholder={`Name ${i + 1}`}
                aria-invalid={invalid}
                className={`h-14 rounded-2xl border-2 bg-panel px-4 text-lg placeholder:text-white/30 focus:outline-none ${
                  invalid ? "border-red-400" : "border-line focus:border-accent"
                }`}
              />
            </label>
          );
        })}
        <div className="mt-auto flex flex-col gap-3 pt-4">
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy}>
            {busy ? "Submitting…" : "Submit Names"}
          </Button>
        </div>
      </form>
    </Screen>
  );
}
