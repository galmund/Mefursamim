import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Screen({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <main
      className={`mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] ${className}`}
    >
      {children}
    </main>
  );
}

const variants = {
  primary: "bg-accent text-accent-ink active:brightness-90 disabled:bg-line disabled:text-white/40",
  secondary: "bg-panel text-white border border-line active:bg-line disabled:text-white/30",
  ghost: "text-white/70 active:text-white",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return (
    <button
      className={`min-h-14 w-full rounded-2xl px-5 text-lg font-semibold transition disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-base text-red-200">
      {children}
    </p>
  );
}

export function TopBar({ online, action }: { online?: boolean; action?: ReactNode }) {
  return (
    <header className="mb-6 flex items-center justify-between gap-3 text-sm">
      <span className="font-bold tracking-wide text-accent">Mefursamim</span>
      <div className="flex items-center gap-3">
        {online !== undefined && (
          <span className="flex items-center gap-1.5 text-white/60">
            <span className={`size-2 rounded-full ${online ? "bg-emerald-400" : "animate-pulse bg-red-400"}`} />
            {online ? "Live" : "Reconnecting…"}
          </span>
        )}
        {action}
      </div>
    </header>
  );
}

export function Centered({ children }: { children: ReactNode }) {
  return <Screen className="items-center justify-center text-white/60">{children}</Screen>;
}
