import { parseCsv, parseDate } from "./csv-parse";
import { parseHours } from "./platforms";

/**
 * CSV imports for SOJI Pro (spec PRO v2 §7): applications exported from Huntr, Teal, Simplify or a home-made sheet, and hour
 * sessions. Pure: columns are recognised by name in EN/PT/ES; nothing is written here.
 */

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

const APP_COLS = {
  title: ["job title", "title", "position", "role", "job", "cargo", "titulo", "vaga", "puesto", "oferta", "funcao"],
  company: ["company", "company name", "employer", "organization", "empresa", "plataforma", "platform"],
  status: ["status", "stage", "list", "estado", "fase", "etapa"],
  date: ["date applied", "applied date", "applied on", "date", "created", "date added", "data", "fecha", "data candidatura"],
  url: ["url", "link", "job url", "job link", "posting url", "ligacao", "enlace"],
  notes: ["notes", "note", "description", "notas", "observacoes", "comentarios"],
} as const;
export type AppColumn = keyof typeof APP_COLS;

/** Index of each known column in a header row (-1 when absent). Exact names first, then "contains". */
export function mapColumns<K extends string>(header: string[], dict: Record<K, readonly string[]>): Record<K, number> {
  const h = header.map(norm);
  const out = {} as Record<K, number>;
  const used = new Set<number>();
  for (const k of Object.keys(dict) as K[]) {
    let i = h.findIndex((x, j) => !used.has(j) && dict[k].includes(x));
    if (i < 0) i = h.findIndex((x, j) => !used.has(j) && dict[k].some((n) => x.includes(n)));
    out[k] = i;
    if (i >= 0) used.add(i);
  }
  return out;
}

/** Huntr / Teal / Simplify / generic status words → SOJI statuses. Unknown → SAVED (never claims an application was sent). */
export function mapStatus(raw: string): string {
  const s = norm(raw);
  if (!s) return "SAVED";
  if (/(withdr|desist|retir)/.test(s)) return "WITHDRAWN";
  if (/(reject|not selected|declin|rejeit|rechaz|recus)/.test(s)) return "REJECTED";
  if (/(no response|ghost|sem resposta|sin respuesta)/.test(s)) return "NO_REPLY";
  if (/(accepted|hired|working|contratad|a trabalhar|trabajando)/.test(s)) return "WORKING";
  if (/(offer|negotiat|oferta|proposta)/.test(s)) return "OFFER";
  if (/(interview|screen|entrevist)/.test(s)) return "INTERVIEW";
  if (/(test|assessment|teste|prueba|avalia)/.test(s)) return "TEST";
  if (/(applied|applying|submitted|candidat|postulad|enviad)/.test(s)) return "APPLIED";
  return "SAVED";
}

export type ImportedApplication = { title: string; company: string | null; status: string; appliedAt: string | null; url: string | null; notes: string | null };

export function readApplicationsCsv(text: string, max = 500): { rows: ImportedApplication[]; columns: Record<AppColumn, number>; skipped: number } {
  const all = parseCsv(text).filter((r) => r.some((c) => c.trim()));
  if (all.length < 2) return { rows: [], columns: mapColumns([], APP_COLS), skipped: 0 };
  const columns = mapColumns(all[0]!, APP_COLS);
  const get = (r: string[], k: AppColumn) => (columns[k] >= 0 ? (r[columns[k]] ?? "").trim() : "");
  const rows: ImportedApplication[] = [];
  let skipped = 0;
  for (const r of all.slice(1)) {
    const title = get(r, "title").slice(0, 200);
    if (!title) {
      skipped++;
      continue;
    }
    if (rows.length >= max) break;
    const url = get(r, "url");
    rows.push({
      title,
      company: get(r, "company").slice(0, 120) || null,
      status: mapStatus(get(r, "status")),
      appliedAt: parseDate(get(r, "date")),
      url: /^https?:\/\/\S+$/i.test(url) ? url.slice(0, 500) : null,
      notes: get(r, "notes").slice(0, 2000) || null,
    });
  }
  return { rows, columns, skipped };
}

const SESSION_COLS = {
  date: ["date", "day", "data", "fecha", "dia"],
  platform: ["platform", "company", "client", "project", "plataforma", "empresa", "cliente", "projeto", "proyecto"],
  hours: ["hours", "duration", "time", "horas", "duracao", "duracion", "tempo", "tiempo", "minutes", "minutos"],
  note: ["note", "notes", "task", "description", "nota", "notas", "tarefa", "tarea"],
} as const;

export type ImportedSession = { date: string; platform: string; minutes: number; note: string | null };

export function readSessionsCsv(text: string, max = 2000): { rows: ImportedSession[]; skipped: number } {
  const all = parseCsv(text).filter((r) => r.some((c) => c.trim()));
  if (all.length < 2) return { rows: [], skipped: 0 };
  const header = all[0]!;
  const cols = mapColumns(header, SESSION_COLS);
  const minutesHeader = cols.hours >= 0 && /min/.test(norm(header[cols.hours] ?? ""));
  const rows: ImportedSession[] = [];
  let skipped = 0;
  for (const r of all.slice(1)) {
    const date = cols.date >= 0 ? parseDate((r[cols.date] ?? "").trim()) : null;
    const platform = cols.platform >= 0 ? (r[cols.platform] ?? "").trim().slice(0, 80) : "";
    const rawH = cols.hours >= 0 ? (r[cols.hours] ?? "").trim() : "";
    const minutes = minutesHeader ? (/^\d{1,4}$/.test(rawH) && Number(rawH) > 0 && Number(rawH) <= 1440 ? Number(rawH) : null) : parseHours(rawH);
    if (!date || !platform || !minutes) {
      skipped++;
      continue;
    }
    if (rows.length >= max) break;
    rows.push({ date, platform, minutes, note: cols.note >= 0 ? (r[cols.note] ?? "").trim().slice(0, 300) || null : null });
  }
  return { rows, skipped };
}
