"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import type { PlayerView } from "@/lib/rooms";
import { DRAFT_KEY, type Session } from "@/lib/session";
import { haptic } from "@/lib/spring";
import { useRoom } from "@/lib/useRoom";
import { useConfirm } from "@/components/ConfirmSheet";
import { BarButton, Button, Centered, Dock, ErrorText, Screen, TopBar } from "@/components/ui";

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
  const confirm = useConfirm();

  if (!room) return <Centered>Joining room…</Centered>;

  const leave = async () => {
    const ok = await confirm({
      title: "Leave this room?",
      message: room.submitted ? "Your names stay in the round." : "You can rejoin with the same code.",
      confirmLabel: "Leave",
      destructive: true,
    });
    if (!ok) return;
    await act({ action: "leave" });
    onExit();
  };

  const topBar = <TopBar online={online} action={<BarButton onClick={leave}>Leave</BarButton>} />;

  if (room.phase === "LOBBY" && !room.submitted) return <NameForm room={room} topBar={topBar} act={act} />;

  const state =
    room.phase === "LOBBY"
      ? { icon: <Check />, title: "You're in!", body: "Put your phone on standby and wait for the host to read the names." }
      : room.phase === "REVEAL"
        ? room.submitted
          ? { icon: <Glyph>👂</Glyph>, title: "Listen up!", body: "The host is reading the names out loud." }
          : {
              icon: <Glyph>⏳</Glyph>,
              title: "Round in progress",
              body: "The host is already reading names. You'll be able to write yours next round.",
            }
        : { icon: <Glyph>🎉</Glyph>, title: "All names revealed!", body: "Put your phone away and start the game." };

  return (
    <Screen>
      {topBar}
      <div key={`${room.phase}:${room.submitted}`} className="flex flex-1 flex-col items-center justify-center text-center">
        {state.icon}
        <h1 className="animate-rise mt-7 text-[2.5rem] leading-[1.05] font-black tracking-[-0.03em] text-balance text-accent">
          {state.title}
        </h1>
        <p className="animate-rise mt-4 max-w-xs text-xl leading-snug text-balance text-white/80" style={{ animationDelay: "60ms" }}>
          {state.body}
        </p>
        <p className="mt-10 rounded-full bg-white/[0.05] px-4 py-2 text-sm text-white/45">
          Room <span className="font-mono font-bold text-white/75">{room.code}</span> · {room.nickname}
        </p>
      </div>
    </Screen>
  );
}

function Glyph({ children }: { children: ReactNode }) {
  return (
    <div className="animate-settle text-8xl" aria-hidden>
      {children}
    </div>
  );
}

function Check() {
  return (
    <div className="animate-settle grid size-28 place-items-center rounded-full bg-emerald-400/12 ring-1 ring-emerald-300/30" aria-hidden>
      <svg viewBox="0 0 48 48" className="size-14 text-emerald-300" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
        <path className="animate-draw" d="M13 25l7.5 7.5L35 17" />
      </svg>
    </div>
  );
}

function NameForm({ room, topBar, act }: { room: PlayerView; topBar: ReactNode; act: Act }) {
  const count = room.namesPerPlayer;
  const [names, setNames] = useState(loadDraft);
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const typingRef = useRef(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  const fields = Array.from({ length: count }, (_, i) => names[i] ?? "");
  const blanks = fields.map((n) => !n.trim());
  const filled = blanks.filter((b) => !b).length;

  useEffect(() => {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(names));
    const typing = names.some((n) => n?.trim());
    if (typing !== typingRef.current) {
      typingRef.current = typing;
      void act({ action: "typing", typing });
    }
  }, [names, act]);

  const update = (i: number, value: string) => {
    setNames((prev) => {
      const next = [...prev];
      next[i] = value;
      return next;
    });
    if (error && value.trim()) setError("");
  };

  const onKeyDown = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter" || i === count - 1) return;
    e.preventDefault();
    inputs.current[i + 1]?.focus();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (blanks.some(Boolean)) {
      setShowErrors(true);
      setError(count === 1 ? "Write a name first." : "Fill in every name before submitting.");
      haptic([20, 40, 20]);
      inputs.current[blanks.indexOf(true)]?.focus();
      return;
    }
    setBusy(true);
    setError("");
    const failure = await act({ action: "submit", names: fields.map((n) => n.trim()) });
    setBusy(false);
    if (failure) return setError(failure);
    haptic([10, 50, 10]);
    sessionStorage.removeItem(DRAFT_KEY);
  };

  return (
    <Screen>
      {topBar}
      <h1 className="text-[2rem] leading-[1.1] font-black tracking-[-0.03em]">
        Write {count === 1 ? "a name" : `${count} names`}
      </h1>
      <p className="mt-2 text-base leading-snug text-white/55">
        Celebrities, characters, anyone. Nobody will know who wrote what.
      </p>
      <form onSubmit={submit} noValidate className="mt-6 flex flex-1 flex-col">
        <div className="flex flex-col gap-2.5">
          {fields.map((value, i) => {
            const invalid = showErrors && blanks[i];
            return (
              <label key={i} className="animate-rise relative block" style={{ animationDelay: `${i * 35}ms` }}>
                <span className="sr-only">Name {i + 1}</span>
                <span
                  className={`pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-sm font-semibold tabular-nums transition-colors ${
                    value.trim() ? "text-accent" : "text-white/25"
                  }`}
                  aria-hidden
                >
                  {i + 1}
                </span>
                <input
                  ref={(el) => {
                    inputs.current[i] = el;
                  }}
                  value={value}
                  onChange={(e) => update(i, e.target.value)}
                  onKeyDown={(e) => onKeyDown(i, e)}
                  maxLength={60}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="words"
                  spellCheck={false}
                  enterKeyHint={i === count - 1 ? "done" : "next"}
                  placeholder={i === 0 ? "e.g. Cleopatra" : `Name ${i + 1}`}
                  aria-invalid={invalid}
                  className={`h-14 w-full rounded-2xl border bg-white/[0.04] pr-4 pl-10 text-lg transition-[border-color,background-color] duration-150 placeholder:text-white/25 focus:bg-white/[0.07] focus:outline-none ${
                    invalid ? "border-red-400/70" : "border-white/10 focus:border-accent/70"
                  }`}
                />
              </label>
            );
          })}
        </div>
        <div className="flex-1" />
        <Dock>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" disabled={busy}>
            {busy ? "Sending…" : filled === count ? "Submit Names" : `Submit Names · ${filled}/${count}`}
          </Button>
        </Dock>
      </form>
    </Screen>
  );
}
