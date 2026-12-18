"use client";

import type { ReactNode } from "react";
import type { PlayerView } from "@/lib/rooms";
import { DRAFT_KEY, type Session } from "@/lib/session";
import { useRoom } from "@/lib/useRoom";
import { useConfirm } from "@/components/ConfirmSheet";
import NameEntry from "@/components/NameEntry";
import { BarButton, Centered, Screen, TopBar } from "@/components/ui";

type Act = (body: Record<string, unknown>) => Promise<string | null>;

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
  return (
    <Screen>
      {topBar}
      <h1 className="text-[2rem] leading-[1.1] font-black tracking-[-0.03em]">
        Write {count === 1 ? "a name" : `${count} names`}
      </h1>
      <p className="mt-2 mb-6 text-base leading-snug text-white/55">
        Celebrities, characters, anyone. Nobody will know who wrote what.
      </p>
      <NameEntry
        docked
        count={count}
        draftKey={DRAFT_KEY}
        onTyping={(typing) => void act({ action: "typing", typing })}
        onSubmit={(names) => act({ action: "submit", names })}
      />
    </Screen>
  );
}
