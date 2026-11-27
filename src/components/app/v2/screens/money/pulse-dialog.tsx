"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Field } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { Button } from "@/components/app/v2/ui/button";
import { List } from "@/components/app/v2/ui/list";
import { Row } from "@/components/app/v2/ui/row";
import { toast } from "@/components/app/v2/ui/toast";
import { savePulseBatch } from "@/app/actions/app-pulse";
import { MIN_ANSWERS, PAID, TASKS } from "@/lib/app/pulse";
import type { PulseRowV2 } from "@/lib/app/money-platforms-load";
import type { MoneyPlatformsCopy } from "@/lib/app/copy-money-platforms";
import type { PlatformsCopy } from "@/lib/app/copy-platforms";

const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? String(v[k]) : m));
type Answer = { hadTasks: string; paidOnTime: string };

/**
 * Weekly platform pulse (pilot, spec 2026-11-18 §3) as one dialog (APP-528): one platform per step (two closed questions),
 * "Seguinte" → "Enviar" on the last step. The primary is unavailable, with its reason shown, until both questions of the
 * step are answered (no grey "Enviar" that looks clickable). Results: only totals, and only from MIN_ANSWERS answers.
 */
export function PulseDialog({
  rows,
  mode: startMode,
  c,
  pc,
  onClose,
  onSent,
}: {
  rows: PulseRowV2[];
  mode: "answer" | "results";
  c: MoneyPlatformsCopy;
  pc: PlatformsCopy["pulse"];
  onClose: () => void;
  onSent: () => void;
}) {
  const t = c.pulse;
  const [mode, setMode] = React.useState(startMode);
  const [step, setStep] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, Answer>>(() => Object.fromEntries(rows.map((r) => [r.platform, { hadTasks: r.mine?.hadTasks ?? "", paidOnTime: r.mine?.paidOnTime ?? "" }])));
  // QA I2: "Não uso esta plataforma" skips a step; nothing is stored for a skipped platform.
  const [skipped, setSkipped] = React.useState<Record<string, true>>({});
  const [pending, setPending] = React.useState(false);
  const row = rows[step]!;
  const a = answers[row.platform]!;
  const answered = (p: string) => !skipped[p] && Boolean(answers[p]!.hadTasks && answers[p]!.paidOnTime);
  const complete = Boolean(skipped[row.platform]) || answered(row.platform);
  const last = step === rows.length - 1;
  const anyAnswered = rows.some((r) => answered(r.platform));
  const set = (patch: Partial<Answer>) => {
    setSkipped((m) => {
      if (!m[row.platform]) return m;
      const n = { ...m };
      delete n[row.platform];
      return n;
    });
    setAnswers((m) => ({ ...m, [row.platform]: { ...m[row.platform]!, ...patch } }));
  };

  // QA M2: one call, saved together (all or nothing); only the platforms answered (and changed) are sent.
  const send = async () => {
    setPending(true);
    try {
      const changed = rows.filter((r) => answered(r.platform) && (answers[r.platform]!.hadTasks !== r.mine?.hadTasks || answers[r.platform]!.paidOnTime !== r.mine?.paidOnTime));
      if (changed.length) {
        const res = await savePulseBatch(changed.map((r) => ({ platform: r.platform, ...answers[r.platform]! })));
        if (!res.ok) {
          toast.error(t.error);
          return;
        }
      }
      toast.success(t.sent);
      onSent();
      setMode("results");
    } catch {
      toast.error(t.error);
    } finally {
      setPending(false);
    }
  };

  const skipStep = () => {
    setSkipped((m) => ({ ...m, [row.platform]: true }));
    if (!last) setStep((x) => x + 1);
  };

  if (mode === "results") {
    return (
      <Dialog open onOpenChange={(o) => !o && onClose()}>
        <DialogContent>
          <DialogHeader closeLabel={c.panel.close}>
            <DialogTitle>{t.resultsTitle}</DialogTitle>
            <DialogDescription>{fill(pc.privacy, { n: MIN_ANSWERS })}</DialogDescription>
          </DialogHeader>
          <List>
            {rows.map((r) => {
              const s = r.summary;
              const meta = "hidden" in s ? fill(pc.few, { n: s.answers, min: MIN_ANSWERS }) : [`${pc.hadTasks}: ${s.tasks.YES + s.tasks.SOME} %`, `${pc.onTime}: ${s.paidOnTime == null ? "—" : `${s.paidOnTime} %`}`, fill(pc.answers, { n: s.answers })];
              return <Row key={r.platform} title={r.platform} meta={meta} />;
            })}
          </List>
          <DialogFooter>
            <Button variant="secondary" block onClick={() => setMode("answer")}>
              {pc.change}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader closeLabel={c.panel.close}>
          <DialogTitle>{t.title}</DialogTitle>
          <DialogDescription>{fill(t.step, { i: step + 1, n: rows.length, p: row.platform })}</DialogDescription>
        </DialogHeader>
        <div className="v2-entry-form" key={row.platform}>
          <Field label={pc.qTasks}>
            <Select value={a.hadTasks} placeholder="—" onValueChange={(v) => set({ hadTasks: v })} options={TASKS.map((k) => ({ value: k, label: pc.tasks[k] }))} />
          </Field>
          <Field label={pc.qPaid}>
            <Select value={a.paidOnTime} placeholder="—" onValueChange={(v) => set({ paidOnTime: v })} options={PAID.map((k) => ({ value: k, label: pc.paid[k] }))} />
          </Field>
          <Button variant="link" className="self-start" aria-pressed={Boolean(skipped[row.platform])} onClick={skipStep}>
            {skipped[row.platform] ? t.skipped : t.skip}
          </Button>
          <p className="v2-caption">{t.meta}</p>
        </div>
        <DialogFooter>
          <Button
            size="lg"
            block
            loading={pending}
            disabledReason={!complete ? t.needAnswer : last && !anyAnswered ? t.needOne : undefined}
            onClick={last ? send : () => setStep((x) => x + 1)}
          >
            {last ? t.send : t.next}
          </Button>
          {step > 0 ? (
            <Button variant="ghost" block disabled={pending} onClick={() => setStep((s) => s - 1)}>
              {t.back}
            </Button>
          ) : (
            <Button variant="ghost" block disabled={pending} onClick={onClose}>
              {c.details.cancel}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
