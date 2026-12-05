/**
 * Motion spec M1: the direction of a screen change, from the paths alone. Going deeper (Vagas → a tool page) moves
 * forward, coming back up moves back, a sibling (sidebar to sidebar) has no direction (the content just fades in).
 */
export type ViewDirection = "fwd" | "back" | "none";

const depth = (path: string) => path.split(/[?#]/)[0]!.split("/").filter(Boolean).length;

export function viewDirection(from: string | null, to: string): ViewDirection {
  if (!from || from === to) return "none";
  const a = depth(from);
  const b = depth(to);
  if (b > a && to.startsWith(from.replace(/\/$/, "") + "/")) return "fwd";
  if (b < a && from.startsWith(to.replace(/\/$/, "") + "/")) return "back";
  return "none";
}
