"use client";

import { useCallback, useState } from "react";
import { DRAFT_KEY, HOST_DRAFT_KEY, loadSession, saveSession, type Session } from "@/lib/session";
import { ConfirmProvider } from "@/components/ConfirmSheet";
import Home from "@/components/Home";
import Host from "@/components/Host";
import HostSetup from "@/components/HostSetup";
import Join from "@/components/Join";
import Player from "@/components/Player";

type View = "home" | "setup" | "join" | "host" | "player";

const initialView = (session: Session | null): View =>
  session?.role ?? (new URLSearchParams(location.search).has("room") ? "join" : "home");

export default function App() {
  const [session, setSession] = useState(loadSession);
  const [view, setView] = useState<View>(() => initialView(session));
  const [notice, setNotice] = useState("");

  const start = useCallback((next: Session) => {
    saveSession(next);
    setSession(next);
    setView(next.role);
    setNotice("");
  }, []);

  const update = useCallback((next: Session) => {
    saveSession(next);
    setSession(next);
  }, []);

  const exit = useCallback((message = "") => {
    saveSession(null);
    sessionStorage.removeItem(DRAFT_KEY);
    sessionStorage.removeItem(HOST_DRAFT_KEY);
    history.replaceState(null, "", location.pathname);
    setSession(null);
    setView("home");
    setNotice(message);
  }, []);

  const screen =
    view === "host" && session?.role === "host" ? (
      <Host session={session} onExit={exit} onSession={update} />
    ) : view === "player" && session?.role === "player" ? (
      <Player session={session} onExit={exit} />
    ) : view === "setup" ? (
      <HostSetup onCreated={start} onBack={() => setView("home")} />
    ) : view === "join" ? (
      <Join onJoined={start} onBack={() => setView("home")} />
    ) : (
      <Home notice={notice} onHost={() => setView("setup")} onJoin={() => setView("join")} />
    );

  return <ConfirmProvider>{screen}</ConfirmProvider>;
}
