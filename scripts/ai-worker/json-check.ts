/**
 * Codex provider · the answer must be ONE JSON object that matches the kind's schema (schemas.ts). Codex has no Anthropic
 * structured outputs, so the worker extracts the object from the final text and validates it here before anything is
 * submitted. The validator covers exactly the subset our schemas use (object/array/string/integer/boolean, properties,
 * required, additionalProperties: false, enum, items). Messages name paths and types only, never the text itself.
 */
type Schema = Record<string, unknown>;

/** Longest answer looked at (a whole CV in JSON is far below this); a longer one is refused as "no JSON object". */
export const MAX_ANSWER_CHARS = 1_000_000;
/** At most this many "{" positions are tried as the start of the object (bounds the work on a hostile answer). */
export const MAX_JSON_STARTS = 64;

/** The first top-level JSON object in a text: the whole text, a ```json fence, or the first balanced {...}. */
export function extractJsonObject(text: string): Record<string, unknown> | null {
  if (text.length > MAX_ANSWER_CHARS) return null;
  const asObject = (s: string): Record<string, unknown> | null => {
    try {
      const v = JSON.parse(s);
      return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  };
  const t = text.trim();
  if (!t) return null;
  const whole = asObject(t);
  if (whole) return whole;
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) {
    const f = asObject(fence[1].trim());
    if (f) return f;
  }
  // Balanced braces, aware of strings and escapes; every candidate start is tried in order.
  let tried = 0;
  for (let start = t.indexOf("{"); start !== -1 && tried < MAX_JSON_STARTS; start = t.indexOf("{", start + 1), tried++) {
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = start; i < t.length; i++) {
      const c = t[i];
      if (inStr) {
        if (esc) esc = false;
        else if (c === "\\") esc = true;
        else if (c === '"') inStr = false;
        continue;
      }
      if (c === '"') inStr = true;
      else if (c === "{") depth++;
      else if (c === "}" && --depth === 0) {
        const o = asObject(t.slice(start, i + 1));
        if (o) return o;
        break;
      }
    }
  }
  return null;
}

/** Validation errors (at most 20), as "path: problem". An empty list = valid. */
export function validateAgainstSchema(value: unknown, schema: Schema, path = "$", out: string[] = []): string[] {
  if (out.length >= 20) return out;
  const type = schema.type as string | undefined;
  const push = (m: string) => {
    if (out.length < 20) out.push(`${path}: ${m}`);
  };
  if (Array.isArray(schema.enum) && !schema.enum.includes(value as never)) {
    push(`must be one of ${schema.enum.map((e) => JSON.stringify(e)).join(", ")}`);
    return out;
  }
  switch (type) {
    case "object": {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        push("must be an object");
        return out;
      }
      const o = value as Record<string, unknown>;
      const props = (schema.properties ?? {}) as Record<string, Schema>;
      for (const k of (schema.required as string[] | undefined) ?? []) if (!Object.hasOwn(o, k)) push(`missing property "${k}"`);
      if (schema.additionalProperties === false) for (const k of Object.keys(o)) if (!Object.hasOwn(props, k)) push(`unexpected property "${k.slice(0, 40)}"`);
      for (const [k, s] of Object.entries(props)) if (Object.hasOwn(o, k)) validateAgainstSchema(o[k], s, `${path}.${k}`, out);
      return out;
    }
    case "array":
      if (!Array.isArray(value)) push("must be an array");
      else if (schema.items) value.forEach((v, i) => validateAgainstSchema(v, schema.items as Schema, `${path}[${i}]`, out));
      return out;
    case "string":
      if (typeof value !== "string") push("must be a string");
      return out;
    case "integer":
      if (typeof value !== "number" || !Number.isInteger(value)) push("must be an integer");
      return out;
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) push("must be a number");
      return out;
    case "boolean":
      if (typeof value !== "boolean") push("must be true or false");
      return out;
    default:
      return out;
  }
}
