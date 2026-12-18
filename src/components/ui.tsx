import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Screen({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <main
      className={`mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] ${className}`}
    >
      {children}
    </main>
  );
}

const variants = {
  primary: "bg-accent text-accent-ink shadow-[0_8px_24px_-8px_rgb(255_204_51/0.5)] disabled:bg-line disabled:text-white/35 disabled:shadow-none",
  secondary: "bg-white/[0.06] text-white border border-white/10 disabled:text-white/25",
  ghost: "text-white/65",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return (
    <button
      className={`tappable min-h-14 w-full rounded-2xl px-5 text-lg font-semibold tracking-[-0.01em] disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="animate-rise rounded-2xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-base leading-snug text-red-100"
    >
      {children}
    </p>
  );
}

export function TopBar({ online, action }: { online?: boolean; action?: ReactNode }) {
  return (
    <header className="chrome sticky top-0 z-20 -mx-5 mb-4 flex items-center justify-between gap-3 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-4 text-sm">
      <span className="flex items-center gap-2 font-bold tracking-[-0.01em] text-accent">
        <span aria-hidden>🎭</span> Mefursamim
      </span>
      <div className="flex items-center gap-1">
        {online !== undefined && (
          <span className="flex items-center gap-1.5 px-2 text-white/55" aria-live="polite">
            <span className="relative flex size-2">
              {online && <span className="animate-pulse-ring absolute inset-0 rounded-full bg-emerald-400" />}
              <span className={`relative size-2 rounded-full ${online ? "bg-emerald-400" : "animate-pulse bg-red-400"}`} />
            </span>
            {online ? "Live" : "Reconnecting…"}
          </span>
        )}
        {action}
      </div>
    </header>
  );
}

export function BarButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button onClick={onClick} className="tappable min-h-11 rounded-full px-3 text-white/60 active:bg-white/10">
      {children}
    </button>
  );
}

export function Dock({ children }: { children: ReactNode }) {
  return (
    <div className="dock sticky bottom-0 z-10 -mx-5 mt-6 flex flex-col gap-3 px-5 pt-6 pb-[max(0.25rem,env(safe-area-inset-bottom))]">
      {children}
    </div>
  );
}

export function Centered({ children }: { children: ReactNode }) {
  return (
    <Screen className="items-center justify-center gap-4 text-white/55">
      <span className="size-8 animate-spin rounded-full border-2 border-white/15 border-t-accent" aria-hidden />
      {children}
    </Screen>
  );
}
