import type { FitParts } from "./world-score";

type WhyCopy = { whyProfession: string; whyTitle: string; whyArea: string; whySkills: string; whyLevel: string; whyType: string };
const fill = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? "");

/**
 * APP-551 · "Porque te serve": the parts of the profile that made a role a fit (profession, sought title or area with its
 * level, skills found, level, chosen kind of work), then the engine's own factors (goal, country, language) for SOJI and
 * Tech roles. Never a part that did not count; no repeats; at most `max`.
 */
export function fitWhyTexts(
  parts: (FitParts & { level?: string | null }) | null | undefined,
  engine: string[],
  c: WhyCopy,
  labels: { areaLevels: Record<"basic" | "mid" | "adv", string>; seniority: Record<string, string>; roles: Record<string, string> },
  max = 4,
): string[] {
  const out: string[] = [];
  const role = parts?.type ? labels.roles[parts.type] : null;
  if (parts?.label) {
    const l = parts.label;
    out.push(
      l.from === "profession" ? fill(c.whyProfession, { x: l.text })
      : l.from === "title" ? fill(c.whyTitle, { x: l.text })
      : fill(c.whyArea, { x: l.text, level: (labels.areaLevels[l.level ?? "mid"] ?? "").toLowerCase() }),
    );
  }
  if (role) out.push(fill(c.whyType, { x: role }));
  if (parts?.skills?.length) out.push(fill(c.whySkills, { x: parts.skills.slice(0, 3).join(", ") }));
  if (parts?.level && labels.seniority[parts.level]) out.push(fill(c.whyLevel, { x: labels.seniority[parts.level].toLowerCase() }));
  for (const e of engine) if (e !== role && !out.includes(e)) out.push(e);
  return out.slice(0, max);
}
