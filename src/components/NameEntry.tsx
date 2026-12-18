"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { haptic } from "@/lib/spring";
import { Button, Dock, ErrorText } from "@/components/ui";

function loadDraft(key: string): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? "[]");
  } catch {
    return [];
  }
}

export default function NameEntry({
  count,
  draftKey,
  onSubmit,
  onTyping,
  docked = false,
  submitLabel = "Submit Names",
}: {
  count: number;
  draftKey: string;
  onSubmit: (names: string[]) => Promise<string | null>;
  onTyping?: (typing: boolean) => void;
  docked?: boolean;
  submitLabel?: string;
}) {
  const [names, setNames] = useState(() => loadDraft(draftKey));
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const typingRef = useRef(false);
  const onTypingRef = useRef(onTyping);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    onTypingRef.current = onTyping;
  });

  const fields = Array.from({ length: count }, (_, i) => names[i] ?? "");
  const blanks = fields.map((n) => !n.trim());
  const filled = blanks.filter((b) => !b).length;

  useEffect(() => {
    sessionStorage.setItem(draftKey, JSON.stringify(names));
    const typing = names.some((n) => n?.trim());
    if (typing !== typingRef.current) {
      typingRef.current = typing;
      onTypingRef.current?.(typing);
    }
  }, [names, draftKey]);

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
    const failure = await onSubmit(fields.map((n) => n.trim()));
    setBusy(false);
    if (failure) return setError(failure);
    haptic([10, 50, 10]);
    sessionStorage.removeItem(draftKey);
  };

  const actions = (
    <>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" disabled={busy}>
        {busy ? "Sending…" : filled === count ? submitLabel : `${submitLabel} · ${filled}/${count}`}
      </Button>
    </>
  );

  return (
    <form onSubmit={submit} noValidate className={`flex flex-col ${docked ? "flex-1" : "gap-3"}`}>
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
      {docked ? (
        <>
          <div className="flex-1" />
          <Dock>{actions}</Dock>
        </>
      ) : (
        actions
      )}
    </form>
  );
}
