"use client";

import { useState, type ReactNode } from "react";
import type { HostView } from "@/lib/rooms";
import { api } from "@/lib/api";
import { HOST_DRAFT_KEY, type Session } from "@/lib/session";
import { haptic } from "@/lib/spring";
import { useRoom } from "@/lib/useRoom";
import { useConfirm } from "@/components/ConfirmSheet";
import NameEntry from "@/components/NameEntry";
import RevealDeck from "@/components/RevealDeck";
import { BarButton, Button, Centered, Dock, ErrorText, Screen, TopBar } from "@/components/ui";

type Act = (body?: Record<string, unknown>) => Promise<string | null>;
type HostSession = Extract<Session, { role: "host" }>;

export default function Host({
  session,
  onExit,
  onSession,
}: {
  session: HostSession;
  onExit: (message?: string) => void;
  onSession: (session: HostSession) => void;
}) {
  const { view: room, online, act } = useRoom<HostView>(session, 1000, onExit);
  const confirm = useConfirm();

  if (!room) return <Centered>Opening your room…</Centered>;

  const endRoom = async () => {
    const ok = await confirm({
      title: "Leave this room?",
      message: "Players will need a new room code to play again.",
      confirmLabel: "Leave room",
      destructive: true,
    });
    if (ok) onExit();
  };

  const topBar = <TopBar online={online} action={<BarButton onClick={endRoom}>Exit</BarButton>} />;

  if (room.phase === "LOBBY") return <Lobby room={room} topBar={topBar} act={act} session={session} onSession={onSession} />;
  if (room.phase === "REVEAL") {
    return (
      <Screen>
        {topBar}
        <RevealDeck
          names={room.reveal!.names}
          serverIndex={room.reveal!.index}
          onNavigate={(dir, from) => act({ action: dir === 1 ? "next" : "prev", from })}
          onShuffle={() => {
            haptic(6);
            void act({ action: "shuffle" });
          }}
        />
      </Screen>
    );
  }
  return <Done room={room} topBar={topBar} act={act} />;
}

function Lobby({
  room,
  topBar,
  act,
  session,
  onSession,
}: {
  room: HostView;
  topBar: ReactNode;
  act: Act;
  session: HostSession;
  onSession: (session: HostSession) => void;
}) {
  const confirm = useConfirm();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const submitted = room.players.filter((p) => p.submitted).length;
  const total = room.players.length;
  const allDone = total > 0 && submitted === total;
  const joinUrl = `${location.origin}/?room=${room.code}`;

  const setCount = (n: number) => {
    haptic(4);
    void act({ action: "setCount", namesPerPlayer: n });
  };

  const copyCode = async () => {
    await navigator.clipboard?.writeText(room.code).catch(() => {});
    haptic(6);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const share = async () => {
    const message = `Join my Mefursamim game! Room code ${room.code}\n${joinUrl}`;
    if (navigator.share) await navigator.share({ text: message }).catch(() => {});
    else {
      await navigator.clipboard?.writeText(joinUrl).catch(() => {});
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    }
  };

  const reveal = async () => {
    if (!allDone) {
      const waiting = total - submitted;
      const ok = await confirm({
        title: `${waiting} ${waiting === 1 ? "player hasn't" : "players haven't"} submitted`,
        message: `Reveal the ${submitted} ${submitted === 1 ? "player's" : "players'"} names you have? Anyone who hasn't submitted sits this round out.`,
        confirmLabel: "Reveal anyway",
        cancelLabel: "Keep waiting",
      });
      if (!ok) return;
    }
    setBusy(true);
    haptic([8, 30, 8]);
    setError((await act({ action: "reveal" })) ?? "");
    setBusy(false);
  };

  return (
    <Screen>
      {topBar}

      <section className="card-surface rounded-[1.75rem] p-6 text-center">
        <p className="text-xs font-semibold tracking-[0.18em] text-white/50 uppercase">Room code</p>
        <button
          onClick={copyCode}
          aria-label={`Room code ${room.code.split("").join(" ")}. Tap to copy.`}
          className="tappable mx-auto mt-1 block rounded-2xl px-3 font-mono text-[4.75rem] leading-none font-black tracking-[0.12em] text-accent"
        >
          {room.code}
        </button>
        <div className="mt-4 flex items-center justify-center gap-2 text-sm">
          <span className={`text-white/50 transition-opacity duration-200 ${copied ? "opacity-100" : "opacity-0"}`} aria-live="polite">
            {copied ? "Copied ✓" : ""}
          </span>
          <button onClick={share} className="tappable min-h-11 rounded-full bg-white/[0.07] px-4 font-medium text-white/80">
            Share invite ↗
          </button>
        </div>
      </section>

      <section className="mt-4 flex items-center justify-between rounded-[1.5rem] border border-white/[0.07] bg-white/[0.03] p-4 pl-5">
        <div>
          <p className="text-lg font-semibold tracking-[-0.01em]">Names per player</p>
          <p className="text-sm text-white/45">How many each player writes</p>
        </div>
        <div className="flex items-center gap-1.5">
          <StepButton label="Fewer names" onClick={() => setCount(room.namesPerPlayer - 1)} disabled={room.namesPerPlayer <= 1}>
            −
          </StepButton>
          <span key={room.namesPerPlayer} className="animate-settle w-10 text-center text-3xl font-bold tabular-nums" aria-live="polite">
            {room.namesPerPlayer}
          </span>
          <StepButton label="More names" onClick={() => setCount(room.namesPerPlayer + 1)} disabled={room.namesPerPlayer >= 10}>
            +
          </StepButton>
        </div>
      </section>

      <MyNames room={room} act={act} session={session} onSession={onSession} />

      <section className="mt-6 flex-1">
        <div className="mb-3 flex items-baseline justify-between px-1">
          <h2 className="text-lg font-semibold tracking-[-0.01em]">Players</h2>
          <span className="text-sm text-white/55 tabular-nums">
            {total === 0 ? "None yet" : `${submitted} of ${total} ready`}
          </span>
        </div>
        {total > 0 && (
          <div className="mb-3 h-1 overflow-hidden rounded-full bg-line" aria-hidden>
            <div
              className={`h-full rounded-full transition-[width,background-color] duration-500 ease-out ${allDone ? "bg-emerald-400" : "bg-accent"}`}
              style={{ width: `${(submitted / total) * 100}%` }}
            />
          </div>
        )}
        {total === 0 ? (
          <div className="rounded-[1.5rem] border border-dashed border-white/12 px-6 py-8 text-center">
            <p className="text-3xl" aria-hidden>
              👋
            </p>
            <p className="mt-2 text-white/55">
              Tell everyone to open this site, tap <b className="text-white/85">Join Room</b> and enter{" "}
              <b className="font-mono text-accent">{room.code}</b>
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {room.players.map((p) => (
              <PlayerRow key={p.id} player={p} act={act} isMe={p.id === session.playerId} />
            ))}
          </ul>
        )}
      </section>

      <Dock>
        <ErrorText>{error}</ErrorText>
        <Button onClick={reveal} disabled={submitted === 0 || busy}>
          {busy ? "Shuffling…" : allDone ? "Everyone's in · Reveal names" : "Lock & Reveal Names"}
        </Button>
        {submitted === 0 && <p className="text-center text-sm text-white/40">Unlocks when someone submits</p>}
      </Dock>
    </Screen>
  );
}

function StepButton({ label, children, ...props }: { label: string; children: ReactNode; onClick: () => void; disabled: boolean }) {
  return (
    <button
      aria-label={label}
      className="tappable size-12 rounded-full bg-white/[0.07] text-2xl font-semibold disabled:opacity-25"
      {...props}
    >
      {children}
    </button>
  );
}

function PlayerRow({ player, act, isMe }: { player: HostView["players"][number]; act: Act; isMe: boolean }) {
  const confirm = useConfirm();
  const status = isMe && !player.submitted
    ? { text: "Writing", dot: "bg-amber-300", cls: "text-amber-200" }
    : player.submitted
    ? { text: "Ready", dot: "bg-emerald-400", cls: "text-emerald-300" }
    : !player.connected
      ? { text: "Offline", dot: "bg-white/25", cls: "text-white/40" }
      : player.typing
        ? { text: "Typing…", dot: "bg-amber-300 animate-pulse", cls: "text-amber-200" }
        : { text: "Joined", dot: "bg-white/40", cls: "text-white/55" };

  const kick = async () => {
    const ok = await confirm({
      title: `Remove ${player.nickname}?`,
      message: "They'll be sent back to the start screen and can join again with the code.",
      confirmLabel: "Remove",
      destructive: true,
    });
    if (ok) void act({ action: "kick", playerId: player.id });
  };

  return (
    <li className="animate-rise flex min-h-14 items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.03] pr-2 pl-4">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.07] text-base font-semibold text-white/80" aria-hidden>
        {player.nickname.trim().charAt(0).toUpperCase() || "?"}
      </span>
      <span className={`min-w-0 flex-1 truncate text-lg ${player.connected || isMe ? "" : "text-white/40"}`}>
        {isMe ? (
          <>
            You <span className="text-sm text-white/40">· host</span>
          </>
        ) : (
          player.nickname
        )}
      </span>
      <span className={`flex shrink-0 items-center gap-1.5 text-base transition-colors duration-300 ${status.cls}`}>
        <span className={`size-2 rounded-full ${status.dot}`} />
        {status.text}
        {player.submitted && <span aria-hidden>✓</span>}
      </span>
      {!player.submitted && !isMe ? (
        <button onClick={kick} aria-label={`Remove ${player.nickname}`} className="tappable size-10 rounded-full text-white/30 active:bg-white/10">
          ✕
        </button>
      ) : (
        <span className="size-2" />
      )}
    </li>
  );
}

function Done({ room, topBar, act }: { room: HostView; topBar: ReactNode; act: Act }) {
  return (
    <Screen>
      {topBar}
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="animate-settle text-8xl" aria-hidden>
          🎉
        </div>
        <h1 className="animate-rise mt-6 text-[2.5rem] leading-[1.05] font-black tracking-[-0.03em] text-balance text-accent">
          All names revealed!
        </h1>
        <p className="animate-rise mt-4 text-xl leading-snug text-balance text-white/80" style={{ animationDelay: "80ms" }}>
          Put your phones away and start the game.
        </p>
        <p className="mt-3 text-white/40">{room.reveal?.names.length} names read</p>
      </div>
      <div className="flex flex-col gap-2">
        <Button onClick={() => act({ action: "newRound" })}>Play Again (New Round)</Button>
        <Button variant="ghost" onClick={() => act({ action: "prev" })}>
          ← Back to last name
        </Button>
      </div>
    </Screen>
  );
}

function MyNames({
  room,
  act,
  session,
  onSession,
}: {
  room: HostView;
  act: Act;
  session: HostSession;
  onSession: (session: HostSession) => void;
}) {
  const [busy, setBusy] = useState(false);
  const me = session.playerId ? room.players.find((p) => p.id === session.playerId) : undefined;
  const path = `/api/rooms/${room.code}`;

  const asPlayer = async (body: Record<string, unknown>) => {
    const res = await api(path, { body, auth: { playerId: session.playerId, playerToken: session.playerToken } });
    await act();
    return res.ok ? null : res.error;
  };

  const playToo = async () => {
    setBusy(true);
    const res = await api<{ playerId: string; playerToken: string }>(path, { body: { action: "join", nickname: "Host" } });
    if (res.ok) onSession({ ...session, playerId: res.data.playerId, playerToken: res.data.playerToken });
    await act();
    setBusy(false);
  };

  const justHost = async () => {
    setBusy(true);
    await asPlayer({ action: "leave" });
    sessionStorage.removeItem(HOST_DRAFT_KEY);
    onSession({ role: "host", code: session.code, hostToken: session.hostToken });
    setBusy(false);
  };

  if (!me) {
    return (
      <section className="mt-4 flex items-center justify-between gap-3 rounded-[1.5rem] border border-white/[0.07] bg-white/[0.03] p-4 pl-5">
        <div>
          <p className="text-lg font-semibold tracking-[-0.01em]">Just hosting</p>
          <p className="text-sm text-white/45">You won&apos;t write names this round</p>
        </div>
        <button
          onClick={playToo}
          disabled={busy}
          className="tappable min-h-11 shrink-0 rounded-full bg-accent px-4 font-semibold text-accent-ink disabled:opacity-50"
        >
          I&apos;ll play too
        </button>
      </section>
    );
  }

  if (me.submitted) {
    return (
      <section className="animate-rise mt-4 flex items-center gap-3 rounded-[1.5rem] border border-emerald-300/20 bg-emerald-400/[0.07] p-4 pl-5">
        <span className="grid size-9 place-items-center rounded-full bg-emerald-400/15 text-emerald-300" aria-hidden>
          ✓
        </span>
        <p className="text-lg font-semibold tracking-[-0.01em] text-emerald-100">Your names are in</p>
      </section>
    );
  }

  return (
    <section className="mt-4 rounded-[1.5rem] border border-white/[0.07] bg-white/[0.03] p-4">
      <div className="mb-3 flex items-baseline justify-between px-1">
        <h2 className="text-lg font-semibold tracking-[-0.01em]">Your names</h2>
        <button onClick={justHost} disabled={busy} className="tappable min-h-11 rounded-full px-2 text-sm text-white/45">
          Skip, I&apos;m just hosting
        </button>
      </div>
      <NameEntry
        key={room.namesPerPlayer}
        count={room.namesPerPlayer}
        draftKey={HOST_DRAFT_KEY}
        submitLabel="Add my names"
        onSubmit={(names) => asPlayer({ action: "submit", names })}
      />
    </section>
  );
}
