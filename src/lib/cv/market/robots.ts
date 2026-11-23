import { fetchText, HttpTimeoutError, type HttpOptions } from "./http";

type Rule = { allow: boolean; re: RegExp; len: number };
type Robots = { kind: "rules"; rules: Rule[] } | { kind: "all"; allow: boolean };

const AGENT = "soji-jobfeed";
const TTL_MS = 60 * 60 * 1000;
const cache = new Map<string, { at: number; value: Promise<Robots> }>();
export function clearRobotsCache() {
  cache.clear();
}

function toRegex(pattern: string) {
  const anchored = pattern.endsWith("$");
  const body = (anchored ? pattern.slice(0, -1) : pattern).replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

/** Rules of the group that names us, else of "*". */
export function parseRobots(text: string): Rule[] {
  const groups: { agents: string[]; rules: Rule[] }[] = [];
  let cur: { agents: string[]; rules: Rule[] } | null = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") {
      if (!cur || !lastWasAgent) {
        cur = { agents: [], rules: [] };
        groups.push(cur);
      }
      cur.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!cur || (key !== "allow" && key !== "disallow") || !value) continue;
    cur.rules.push({ allow: key === "allow", re: toRegex(value), len: value.length });
  }
  const own = groups.filter((g) => g.agents.some((a) => a !== "*" && AGENT.includes(a)));
  const chosen = own.length > 0 ? own : groups.filter((g) => g.agents.includes("*"));
  return chosen.flatMap((g) => g.rules);
}

async function load(origin: string, o: HttpOptions): Promise<Robots> {
  try {
    const res = await fetchText(`${origin}/robots.txt`, o);
    if (res.status >= 500) return { kind: "all", allow: false };
    if (res.status !== 200) return { kind: "all", allow: true };
    return { kind: "rules", rules: parseRobots(res.text) };
  } catch (e) {
    if (e instanceof HttpTimeoutError) throw e;
    // Cannot read the rules: do not guess in our favour.
    return { kind: "all", allow: false };
  }
}

/** True when robots.txt of the URL's host lets us fetch that path. 4xx robots = allowed, 5xx or unreachable = not allowed. */
export async function robotsAllows(url: string, o: HttpOptions = {}): Promise<boolean> {
  const u = new URL(url);
  let hit = cache.get(u.origin);
  if (!hit || Date.now() - hit.at > TTL_MS) {
    hit = { at: Date.now(), value: load(u.origin, o) };
    cache.set(u.origin, hit);
  }
  let robots: Robots;
  try {
    robots = await hit.value;
  } catch (e) {
    cache.delete(u.origin);
    throw e;
  }
  if (robots.kind === "all") return robots.allow;
  const target = u.pathname + u.search;
  let best: Rule | null = null;
  for (const r of robots.rules) {
    if (!r.re.test(target)) continue;
    if (!best || r.len > best.len || (r.len === best.len && r.allow)) best = r;
  }
  return best ? best.allow : true;
}
