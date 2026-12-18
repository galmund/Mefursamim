"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { HostView } from "@/lib/rooms";
import type { Session } from "@/lib/session";
import { useRoom } from "@/lib/useRoom";
import { Button, Centered, ErrorText, Screen, TopBar } from "@/components/ui";

type Act = (body: Record<string, unknown>) => Promise<string | null>;

export default function Host({
  session,
  onExit,
}: {
  session: Extract<Session, { role: "host" }>;
  onExit: (message?: string) => void;
}) {
  const { view: room, online, act } = useRoom<HostView>(session, 1000, onExit);

  if (!room) return <Centered>Loading room…</Centered>;

  const endRoom = () => {
    if (confirm("Leave this room? Players will need a new code to play again.")) onExit();
  };

  const topBar = (
    <TopBar
      online={online}
      action={
        <button onClick={endRoom} className="min-h-11 px-2 text-white/60">
          Exit
        </button>
      }
    />
  );

  if (room.phase === "LOBBY") return <Lobby room={room} topBar={topBar} act={act} />;
  if (room.phase === "REVEAL") return <Reveal room={room} topBar={topBar} act={act} />;
  return <Done room={room} topBar={topBar} act={act} />;
}

function Lobby({ room, topBar, act }: { room: HostView; topBar: ReactNode; act: Act }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submitted = room.players.filter((p) => p.submitted).length;
  const total = room.players.length;
  const allDone = total > 0 && submitted === total;
  const joinUrl = `${location.origin}/?room=${room.code}`;

  const setCount = (n: number) => act({ action: "setCount", namesPerPlayer: n });

  const share = async () => {
    const data = { title: "Mefursamim", text: `Join my Mefursamim room: ${room.code}`, url: joinUrl };
    if (navigator.share) await navigator.share(data).catch(() => {});
    else await navigator.clipboard?.writeText(joinUrl);
  };

  const reveal = async () => {
    if (!allDone && !confirm(`Only ${submitted} of ${total} players submitted. Lock and reveal anyway?`)) return;
    setBusy(true);
    setError((await act({ action: "reveal" })) ?? "");
    setBusy(false);
  };

  return (
    <Screen>
      {topBar}

      <section className="rounded-3xl border border-line bg-panel p-6 text-center">
        <p className="text-sm font-medium tracking-widest text-white/60 uppercase">Room code</p>
        <p className="mt-1 font-mono text-7xl font-black tracking-[0.15em] text-accent">{room.code}</p>
        <button onClick={share} className="mt-3 min-h-11 rounded-xl px-3 text-sm text-white/60 active:bg-line">
          Share invite link ↗
        </button>
      </section>

      <section className="mt-5 flex items-center justify-between rounded-2xl border border-line bg-panel p-4">
        <div>
          <p className="text-lg font-semibold">Names per player</p>
          <p className="text-sm text-white/50">Players see this many fields</p>
        </div>
        <div className="flex items-center gap-2">
          <StepButton label="Fewer names" onClick={() => setCount(room.namesPerPlayer - 1)} disabled={room.namesPerPlayer <= 1}>
            −
          </StepButton>
          <span className="w-10 text-center text-3xl font-bold tabular-nums" aria-live="polite">
            {room.namesPerPlayer}
          </span>
          <StepButton label="More names" onClick={() => setCount(room.namesPerPlayer + 1)} disabled={room.namesPerPlayer >= 10}>
            +
          </StepButton>
        </div>
      </section>

      <section className="mt-5 flex-1">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-semibold">Players</h2>
          <span className="text-white/60 tabular-nums">
            {submitted} / {total} submitted
          </span>
        </div>
        {total === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-6 text-center text-white/50">
            Waiting for players to join with code <b className="text-white">{room.code}</b>…
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {room.players.map((p) => (
              <PlayerRow key={p.id} player={p} act={act} />
            ))}
          </ul>
        )}
      </section>

      <div className="sticky bottom-0 mt-6 flex flex-col gap-3 bg-ink pt-2 pb-1">
        <ErrorText>{error}</ErrorText>
        <Button onClick={reveal} disabled={submitted === 0 || busy}>
          {busy ? "Shuffling…" : "Lock & Reveal Names"}
        </Button>
        {submitted === 0 && <p className="text-center text-sm text-white/50">Available once someone submits.</p>}
      </div>
    </Screen>
  );
}

function StepButton({ label, children, ...props }: { label: string; children: ReactNode; onClick: () => void; disabled: boolean }) {
  return (
    <button
      aria-label={label}
      className="size-12 rounded-xl border border-line bg-ink text-2xl font-bold active:bg-line disabled:opacity-30"
      {...props}
    >
      {children}
    </button>
  );
}

function PlayerRow({ player, act }: { player: HostView["players"][number]; act: Act }) {
  const status = player.submitted
    ? { text: "Submitted ✅", cls: "text-emerald-300" }
    : !player.connected
      ? { text: "Offline", cls: "text-white/40" }
      : player.typing
        ? { text: "Typing…", cls: "text-amber-200" }
        : { text: "Joined", cls: "text-white/60" };

  const kick = () => {
    if (confirm(`Remove ${player.nickname} from the room?`)) act({ action: "kick", playerId: player.id });
  };

  return (
    <li className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-line bg-panel px-4">
      <span className={`truncate text-lg ${player.connected ? "" : "text-white/40"}`}>{player.nickname}</span>
      <span className="flex shrink-0 items-center gap-2">
        <span className={`text-base ${status.cls}`}>{status.text}</span>
        {!player.submitted && (
          <button onClick={kick} aria-label={`Remove ${player.nickname}`} className="size-9 rounded-lg text-white/30 active:text-white">
            ✕
          </button>
        )}
      </span>
    </li>
  );
}

function Reveal({ room, topBar, act }: { room: HostView; topBar: ReactNode; act: Act }) {
  const { names, index } = room.reveal!;
  const name = names[index];
  const isLast = index === names.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") act({ action: "next", from: index });
      if (e.key === "ArrowLeft") act({ action: "prev", from: index });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [act, index]);

  return (
    <Screen>
      {topBar}
      <div className="flex min-h-11 items-center justify-between">
        <span className="text-lg text-white/60 tabular-nums">
          {index + 1} / {names.length}
        </span>
        {index === 0 && (
          <button
            onClick={() => act({ action: "shuffle" })}
            className="min-h-11 rounded-xl border border-line px-4 text-base text-white/80 active:bg-line"
          >
            🔀 Shuffle Again
          </button>
        )}
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full bg-accent transition-all" style={{ width: `${((index + 1) / names.length) * 100}%` }} />
      </div>

      <div className="flex flex-1 items-center justify-center py-10">
        <p key={`${index}-${name}`} className="animate-pop text-center text-5xl leading-tight font-black break-words sm:text-6xl">
          {name}
        </p>
      </div>

      <div className="grid grid-cols-[1fr_2fr] gap-3">
        <Button variant="secondary" onClick={() => act({ action: "prev", from: index })} disabled={index === 0}>
          ← Prev
        </Button>
        <Button onClick={() => act({ action: "next", from: index })}>{isLast ? "Finish" : "Next Name →"}</Button>
      </div>
    </Screen>
  );
}

function Done({ room, topBar, act }: { room: HostView; topBar: ReactNode; act: Act }) {
  return (
    <Screen>
      {topBar}
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="text-7xl" aria-hidden>
          🎉
        </div>
        <h1 className="mt-6 text-4xl font-black text-accent">All names revealed!</h1>
        <p className="mt-4 text-xl text-white/80">Put your phones away and start the game.</p>
        <p className="mt-2 text-white/50">{room.reveal?.names.length} names read</p>
      </div>
      <div className="flex flex-col gap-3">
        <Button onClick={() => act({ action: "newRound" })}>Play Again (New Round)</Button>
        <Button variant="ghost" onClick={() => act({ action: "prev" })}>
          ← Back to last name
        </Button>
      </div>
    </Screen>
  );
}
