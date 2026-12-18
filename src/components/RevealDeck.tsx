"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { flushSync } from "react-dom";
import { MOMENTUM, SNAPPY, Spring, VelocityTracker, haptic, project, rubberband } from "@/lib/spring";
import { Button } from "@/components/ui";

type Dir = 1 | -1;

const HYSTERESIS = 10;

function sizeFor(name: string) {
  const n = name.length;
  if (n <= 10) return "text-[clamp(3rem,15vw,5rem)]";
  if (n <= 18) return "text-[clamp(2.5rem,11vw,4rem)]";
  if (n <= 32) return "text-[clamp(2rem,8.5vw,3.25rem)]";
  return "text-[clamp(1.6rem,6.5vw,2.5rem)]";
}

export default function RevealDeck({
  names,
  serverIndex,
  onNavigate,
  onShuffle,
}: {
  names: string[];
  serverIndex: number;
  onNavigate: (dir: Dir, from: number) => Promise<unknown>;
  onShuffle: () => void;
}) {
  const [shown, setShown] = useState(serverIndex);
  const shownRef = useRef(serverIndex);
  const pending = useRef(0);
  const transitioning = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const springRef = useRef<Spring | null>(null);
  const tracker = useRef(new VelocityTracker());
  const drag = useRef<{ id: number; x0: number; y0: number; base: number; active: boolean } | null>(null);
  const serverIndexRef = useRef(serverIndex);

  const last = names.length - 1;

  const paint = useCallback((x: number) => {
    const card = cardRef.current;
    const w = stageRef.current?.offsetWidth || 1;
    if (!card) return;
    const p = Math.min(Math.abs(x) / w, 1);
    card.style.transform = `translate3d(${x}px,0,0) rotate(${(x / w) * 4}deg) scale(${1 - p * 0.06})`;
    card.style.opacity = String(1 - p * 0.85);
  }, []);

  const spring = useCallback(() => (springRef.current ??= new Spring(0, paint)), [paint]);

  const setIndex = useCallback((i: number) => {
    shownRef.current = i;
    flushSync(() => setShown(i));
  }, []);

  const syncFromServer = useCallback(() => {
    if (pending.current === 0 && !transitioning.current && !drag.current && serverIndexRef.current !== shownRef.current) {
      setIndex(serverIndexRef.current);
    }
  }, [setIndex]);

  useLayoutEffect(() => {
    serverIndexRef.current = serverIndex;
    syncFromServer();
  }, [serverIndex, syncFromServer]);

  useEffect(() => () => springRef.current?.stop(), []);

  const width = () => stageRef.current?.offsetWidth || 360;

  const commit = useCallback(
    async (dir: Dir, velocity = 0) => {
      const s = spring();
      const from = shownRef.current;

      if (dir === -1 && from === 0) {
        await s.to(0, { ...MOMENTUM, velocity });
        return;
      }

      const isFinish = dir === 1 && from === last;
      transitioning.current = true;
      haptic(isFinish ? [10, 40, 10] : 8);

      const w = width();
      await s.to(-dir * w * 1.15, { damping: 1, response: 0.26, velocity: velocity || -dir * 900 });
      if (!transitioning.current) return;

      pending.current++;
      onNavigate(dir, from).finally(() => {
        pending.current--;
        syncFromServer();
      });

      if (isFinish) {
        transitioning.current = false;
        return;
      }

      setIndex(from + dir);
      s.jump(dir * w * 0.55);
      transitioning.current = false;
      await s.to(0, SNAPPY);
    },
    [last, onNavigate, setIndex, spring, syncFromServer],
  );

  const go = useCallback(
    (dir: Dir) => {
      const s = spring();
      if (transitioning.current && s.animating) {
        s.stop();
        transitioning.current = false;
      }
      void commit(dir);
    },
    [commit, spring],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.button !== 0) return;
    const s = spring();
    if (s.animating) {
      s.stop();
      transitioning.current = false;
    }
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, base: s.value, active: false };
    tracker.current.reset();
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (!d.active) {
      if (Math.abs(dy) > HYSTERESIS && Math.abs(dy) > Math.abs(dx)) {
        drag.current = null;
        void spring().to(0, SNAPPY);
        return;
      }
      if (Math.abs(dx) < HYSTERESIS) return;
      d.active = true;
      d.x0 += Math.sign(dx) * HYSTERESIS;
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    const raw = d.base + (e.clientX - d.x0);
    const x = shownRef.current === 0 && raw > 0 ? rubberband(raw, width()) : raw;
    tracker.current.add(raw);
    const s = spring();
    s.value = x;
    s.velocity = 0;
    paint(x);
  };

  const onPointerUp = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const s = spring();
    if (!d.active) {
      if (s.value !== 0) void s.to(0, SNAPPY);
      return;
    }
    const v = tracker.current.velocity();
    const projected = s.value + project(v);
    const threshold = width() * 0.3;
    if (projected < -threshold) void commit(1, v);
    else if (projected > threshold && shownRef.current > 0) void commit(-1, v);
    else void s.to(0, { ...MOMENTUM, velocity: v });
  };

  const onPointerCancel = () => {
    drag.current = null;
    void spring().to(0, SNAPPY);
  };

  const name = names[shown] ?? "";

  return (
    <>
      <div className="flex min-h-11 items-center justify-between">
        <span className="text-lg font-medium text-white/60 tabular-nums" aria-live="polite">
          <span className="text-white">{shown + 1}</span> / {names.length}
        </span>
        <button
          onClick={onShuffle}
          aria-hidden={shown !== 0}
          tabIndex={shown === 0 ? 0 : -1}
          className={`tappable min-h-11 rounded-full border border-line px-4 text-base text-white/80 transition-opacity duration-200 ${
            shown === 0 ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          🔀 Shuffle again
        </button>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-line">
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-300 ease-out"
          style={{ width: `${((shown + 1) / names.length) * 100}%` }}
        />
      </div>

      <div
        ref={stageRef}
        className="relative flex flex-1 touch-pan-y items-center justify-center py-8 select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <div
          ref={cardRef}
          className="card-surface flex aspect-[4/5] max-h-[52dvh] w-full flex-col items-center justify-center rounded-[2rem] px-6 will-change-transform"
        >
          <p
            key={`${shown}:${name}`}
            className={`animate-settle text-center leading-[1.05] font-black tracking-[-0.03em] text-balance break-words ${sizeFor(name)}`}
          >
            {name}
          </p>
        </div>
        {shown === 0 && (
          <p className="pointer-events-none absolute bottom-1 text-sm text-white/35">Swipe the card, or tap Next</p>
        )}
      </div>

      <div className="grid grid-cols-[1fr_2fr] gap-3">
        <Button variant="secondary" onClick={() => go(-1)} disabled={shown === 0}>
          ← Prev
        </Button>
        <Button onClick={() => go(1)}>{shown === last ? "Finish 🎉" : "Next name →"}</Button>
      </div>
    </>
  );
}
