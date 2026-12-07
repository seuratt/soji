import { MAX_TEXT_CHARS, MIN_TEXT_CHARS } from "@/lib/cv/constants";

/**
 * The visitor's CV, kept only in this browser tab (sessionStorage: gone when the tab closes) so other job pages can fill the match
 * card in. Never sent anywhere except with a check the visitor asks for; never in a URL or a cookie. "Forget my CV" removes it.
 */
export const CV_SESSION_KEY = "soji-match-cv";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const session = (): Store | null => {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
};

export function saveSessionCv(text: string, store: Store | null = session()): void {
  const t = text.trim().slice(0, MAX_TEXT_CHARS);
  if (!store || t.length < MIN_TEXT_CHARS) return;
  try {
    store.setItem(CV_SESSION_KEY, t);
  } catch {
    /* storage full or blocked: the visitor pastes it again next time */
  }
}

export function loadSessionCv(store: Store | null = session()): string {
  try {
    const t = store?.getItem(CV_SESSION_KEY) ?? "";
    return t.length >= MIN_TEXT_CHARS ? t.slice(0, MAX_TEXT_CHARS) : "";
  } catch {
    return "";
  }
}

export function forgetSessionCv(store: Store | null = session()): void {
  try {
    store?.removeItem(CV_SESSION_KEY);
  } catch {
    /* nothing kept */
  }
}
