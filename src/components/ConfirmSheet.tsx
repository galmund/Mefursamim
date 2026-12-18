"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { MOMENTUM, SNAPPY, Spring, VelocityTracker, project, rubberband } from "@/lib/spring";

type ConfirmOptions = {
  title: string;
  message?: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
};

type Request = ConfirmOptions & { resolve: (ok: boolean) => void };

const ConfirmContext = createContext<(options: ConfirmOptions) => Promise<boolean>>(async () => false);

export const useConfirm = () => useContext(ConfirmContext);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<Request | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setRequest({ ...options, resolve })),
    [],
  );

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {request && (
        <Sheet
          key={request.title}
          request={request}
          onClosed={(ok) => {
            request.resolve(ok);
            setRequest(null);
          }}
        />
      )}
    </ConfirmContext.Provider>
  );
}

function Sheet({ request, onClosed }: { request: Request; onClosed: (ok: boolean) => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const springRef = useRef<Spring | null>(null);
  const tracker = useRef(new VelocityTracker());
  const drag = useRef<{ id: number; y0: number; base: number } | null>(null);
  const closing = useRef(false);
  const onClosedRef = useRef(onClosed);
  useEffect(() => {
    onClosedRef.current = onClosed;
  });

  const height = () => panelRef.current?.offsetHeight || 320;

  const paint = useCallback((y: number) => {
    const h = panelRef.current?.offsetHeight || 320;
    if (panelRef.current) panelRef.current.style.transform = `translate3d(0,${y}px,0)`;
    if (scrimRef.current) scrimRef.current.style.opacity = String(Math.max(0, Math.min(1, 1 - y / h)));
  }, []);

  const spring = useCallback(() => (springRef.current ??= new Spring(height() + 40, paint)), [paint]);

  const close = useCallback(
    async (ok: boolean, velocity = 0) => {
      if (closing.current) return;
      closing.current = true;
      await spring().to(height() + 40, { damping: 1, response: 0.3, velocity });
      onClosedRef.current(ok);
    },
    [spring],
  );

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const s = spring();
    s.jump(height() + 40);
    void s.to(0, { damping: 1, response: 0.38 });
    cancelRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") void close(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      s.stop();
      previous?.focus?.({ preventScroll: true });
    };
  }, [close, spring]);

  const onPointerDown = (e: ReactPointerEvent) => {
    if (closing.current || (e.target as HTMLElement).closest("button")) return;
    const s = spring();
    s.stop();
    drag.current = { id: e.pointerId, y0: e.clientY, base: s.value };
    tracker.current.reset();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const raw = d.base + e.clientY - d.y0;
    const y = raw < 0 ? rubberband(raw, height()) : raw;
    tracker.current.add(raw);
    const s = spring();
    s.value = y;
    s.velocity = 0;
    paint(y);
  };

  const onPointerUp = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    const s = spring();
    const v = tracker.current.velocity();
    if (s.value + project(v) > height() * 0.4) void close(false, v);
    else void s.to(0, v > 0 ? { ...MOMENTUM, velocity: v } : SNAPPY);
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="sheet-title">
      <div ref={scrimRef} className="absolute inset-0 bg-black/60 opacity-0" onClick={() => void close(false)} />
      <div
        ref={panelRef}
        className="material absolute inset-x-0 bottom-0 mx-auto max-w-md touch-none rounded-t-[1.75rem] px-5 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] select-none"
        style={{ transform: "translate3d(0,110%,0)" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="mx-auto mb-5 h-1.5 w-10 rounded-full bg-white/25" aria-hidden />
        <h2 id="sheet-title" className="text-2xl font-bold tracking-[-0.02em]">
          {request.title}
        </h2>
        {request.message && <p className="mt-2 text-base leading-snug text-white/65">{request.message}</p>}
        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={() => void close(true)}
            className={`tappable min-h-14 rounded-2xl text-lg font-semibold ${
              request.destructive ? "bg-red-500/90 text-white" : "bg-accent text-accent-ink"
            }`}
          >
            {request.confirmLabel}
          </button>
          <button
            ref={cancelRef}
            onClick={() => void close(false)}
            className="tappable min-h-14 rounded-2xl bg-[#2a2a3d] text-lg font-semibold text-white"
          >
            {request.cancelLabel ?? "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}
