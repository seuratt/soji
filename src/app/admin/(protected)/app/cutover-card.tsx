import { SectionCard } from "@/components/admin/section-card";
import { StatusPill } from "@/components/admin/status-pill";
import { ConfirmSubmit } from "@/components/admin/confirm-submit";
import { Input } from "@/components/ui/input";
import { usingAppPostgres } from "@/lib/app/db";
import { CUTOVER_REPORT_KEY, PROD_COPY_CONFIRMATION } from "@/lib/app/cutover-constants";
import { prisma } from "@/lib/prisma";
import { runCutoverCopy } from "../../app-actions";

type Row = { table?: string; step?: string; service?: string; source?: number; target?: number; missing?: number; extra?: number; invalid?: number; mismatched?: number; unbound?: number; seen?: number; inserted?: number };
type Report = { target: string; mode?: "copy" | "verify"; copied: boolean; differences: number; durationMs: number; at: string; rows: Row[]; error?: string };

async function lastReport(): Promise<Report | null> {
  const row = await prisma.appSetting.findUnique({ where: { key: CUTOVER_REPORT_KEY } }).catch(() => null);
  try { return row?.value ? (JSON.parse(row.value) as Report) : null; } catch { return null; }
}

const issues = (r: Row) => (r.missing ?? 0) + (r.extra ?? 0) + (r.invalid ?? 0) + (r.mismatched ?? 0) + (r.unbound ?? 0);

/**
 * Passagem para o Supabase (checklist fase E). Shown to pilot:admin. Production copy is possible only when the App is already
 * on Supabase (APP_DB=supabase + APP_DB_PROD_ALLOWED=1) and maintenance is on; the server checks both again.
 */
export async function CutoverCard({ maintenanceOn, fresh }: { maintenanceOn: boolean; fresh: boolean }) {
  const report = await lastReport();
  const onSupabase = (() => { try { return usingAppPostgres(); } catch { return false; } })();
  const production = process.env.NODE_ENV === "production";
  const ready = !production || (onSupabase && maintenanceOn);
  const problems = report?.rows.filter((r) => issues(r) > 0) ?? [];
  const when = (iso: string) => new Intl.DateTimeFormat("pt-PT", { dateStyle: "short", timeStyle: "medium", timeZone: "Europe/Lisbon" }).format(new Date(iso));
  return <section id="cutover" lang="pt-PT" className="scroll-mt-24"><SectionCard title="Passagem para o Supabase"
    description="Copia a App, a Academy e a lista de fundadores do MySQL para o Supabase e confirma que ficou tudo igual. O site (vagas, candidaturas, blog, newsletter, CV Review) não é copiado: continua no MySQL. Pode repetir-se: o que já foi copiado fica, e uma linha diferente nos dois lados pára a cópia em vez de a substituir."
    action={<StatusPill tone={onSupabase ? "success" : "neutral"}>{onSupabase ? "App no Supabase" : "App no MySQL"}</StatusPill>}>
    {production && !ready && <p role="status" className="mb-3 text-sm">
      {!onSupabase ? "Disponível depois de a App passar para o Supabase (variáveis APP_DB=supabase e APP_DB_PROD_ALLOWED=1), com a manutenção ligada." : "Liga primeiro a manutenção, acima, para ninguém escrever durante a cópia."}
    </p>}
    {ready && <div className="grid gap-4 sm:grid-cols-2">
      <form action={runCutoverCopy} className="grid content-start gap-2">
        <input type="hidden" name="mode" value="copy" />
        {production && <label className="grid gap-1.5 text-sm font-medium">Escreve «{PROD_COPY_CONFIRMATION}» para confirmar
          <Input name="confirmation" autoComplete="off" spellCheck={false} required />
        </label>}
        <ConfirmSubmit message="Copiar agora a App e a Academy do MySQL para o Supabase e verificar?" variant="destructive">Copiar e verificar</ConfirmSubmit>
      </form>
      <form action={runCutoverCopy} className="grid content-start gap-2">
        <input type="hidden" name="mode" value="verify" />
        {production && <label className="grid gap-1.5 text-sm font-medium">Escreve «{PROD_COPY_CONFIRMATION}» para confirmar
          <Input name="confirmation" autoComplete="off" spellCheck={false} required />
        </label>}
        <ConfirmSubmit message="Só comparar os dois lados, sem copiar?">Só verificar</ConfirmSubmit>
      </form>
    </div>}
    {report && <div className="mt-4 grid gap-2 border-t pt-3 text-sm" role={fresh ? "status" : undefined}>
      <p className="font-medium">
        {report.error ? `Parou: ${report.error}` : report.differences === 0 ? `Tudo igual: 0 diferenças${report.copied ? " depois da cópia" : ""}.` : `${report.differences === 1 ? "1 diferença encontrada" : `${report.differences} diferenças encontradas`}. Não reabras a App.`}
      </p>
      <p className="text-muted-foreground">{(report.mode ?? (report.copied ? "copy" : "verify")) === "copy" ? "Cópia e verificação" : "Verificação"} · {report.target === "production" ? "produção" : "ensaio local"} · {when(report.at)} · {(report.durationMs / 1000).toFixed(1)} s</p>
      {problems.length > 0 && <ul className="list-disc pl-5">{problems.map((r, i) => <li key={i}>{r.table ?? r.service}: {r.missing ? `${r.missing} em falta ` : ""}{r.extra ? `${r.extra} a mais ` : ""}{r.invalid ? `${r.invalid} ${r.invalid === 1 ? "diferente" : "diferentes"} ` : ""}{r.mismatched ? `${r.mismatched} passwords diferentes ` : ""}{r.unbound ? `${r.unbound} logins sem conta` : ""}</li>)}</ul>}
      {report.rows.some((r) => r.table && r.source !== undefined && r.target !== undefined) && <details><summary className="cursor-pointer">Contagens por tabela</summary>
        <ul className="mt-2 grid gap-0.5 sm:grid-cols-2">{report.rows.filter((r) => r.table && r.source !== undefined && r.target !== undefined).map((r) => <li key={r.table}>{r.table}: {r.source} → {r.target}</li>)}</ul>
      </details>}
    </div>}
  </SectionCard></section>;
}
