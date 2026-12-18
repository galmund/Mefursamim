export type Session =
  | { role: "host"; code: string; hostToken: string; playerId?: string; playerToken?: string }
  | { role: "player"; code: string; playerId: string; playerToken: string };

const KEY = "mefursamim:session";
export const DRAFT_KEY = "mefursamim:draft";
export const HOST_DRAFT_KEY = "mefursamim:host-draft";

export function loadSession(): Session | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null");
  } catch {
    return null;
  }
}

export function saveSession(session: Session | null) {
  if (session) sessionStorage.setItem(KEY, JSON.stringify(session));
  else sessionStorage.removeItem(KEY);
}
