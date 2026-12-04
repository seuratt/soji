"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Ellipsis, Landmark, Plus, Trash2 } from "lucide-react";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { List } from "@/components/app/v2/ui/list";
import { Row, RowIcon } from "@/components/app/v2/ui/row";
import { Chip } from "@/components/app/v2/ui/chip";
import { Button } from "@/components/app/v2/ui/button";
import { Field, Input } from "@/components/app/v2/ui/field";
import { InfoTip } from "@/components/app/v2/ui/info-tip";
import { Select } from "@/components/app/v2/ui/select";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/app/v2/ui/menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { toast } from "@/components/app/v2/ui/toast";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { ActionRefused, type UndoableRun } from "@/components/app/v2/hooks/undoable";
import { focusFirstInvalid } from "@/components/app/v2/ui/field";
import { activateTaxProfile, deleteTaxProfile, restoreTaxProfile, saveTaxProfile } from "@/app/actions/app-vault";
import { setAside, vaultSuggestion } from "@/lib/tools/calc";
import { taxTotalError, type TaxLineErrors } from "@/lib/app/vault-rules";
import { fmtMoney, fmtPercent, parseMoneyInput } from "@/lib/app/format";
import { fillCopy, type ToolsV2Copy } from "@/lib/app/copy-tools-v2";
import type { VAULT_COPY } from "@/lib/app/copy-vault";
import { ToolPage } from "./tool-shell";

type C = (typeof VAULT_COPY)["en"];
type Line = { name: string; percent: number };
export type VaultProfile = { id: string; name: string; country: string | null; lines: Line[]; active: boolean; createdAt: string };
export type VaultPayment = { id: string; date: string; label: string; cents: number };

const pctFmt = (locale: string, n: number) => new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale === "es" ? "es-ES" : "en-US", { maximumFractionDigits: 1 }).format(n);
const totalPct = (lines: Line[]) => Math.round(lines.reduce((s, l) => s + l.percent, 0) * 10) / 10;

/**
 * Cofre de impostos v2 (APP-532 part B). Same data and actions as v1 (`VaultBoard`): what to put aside this month and this
 * year with the active set of percentages, this month's payments, and up to 3 sets (edit in a Dialog, delete with Undo).
 */
export function VaultScreen({
  c,
  v,
  locale,
  base,
  back,
  profiles,
  monthCents,
  yearCents,
  payments,
  countries,
  defaultCountry,
  canEdit,
  locked,
}: {
  c: C;
  v: ToolsV2Copy;
  locale: string;
  base: string;
  back: { href: string; label: string };
  profiles: VaultProfile[];
  monthCents: number;
  yearCents: number;
  payments: VaultPayment[];
  countries: { code: string; label: string }[];
  defaultCountry: string;
  canEdit: boolean;
  locked: boolean;
}) {
  const router = useRouter();
  const run = useUndoable();
  const [editing, setEditing] = React.useState<VaultProfile | "new" | null>(null);
  const active = profiles.find((p) => p.active) ?? null;
  const money = (cents: number) => fmtMoney(Math.round(cents), base, locale);
  const split = (cents: number) => (active ? setAside(cents / 100, active.lines) : null);
  const canAdd = canEdit && profiles.length < 3;

  const remove = (p: VaultProfile) => {
    const idx = profiles.findIndex((x) => x.id === p.id);
    const nextId = profiles[idx + 1]?.id ?? profiles[idx - 1]?.id;
    let token = "";
    const job: UndoableRun = {
      do: async () => {
        const r = await deleteTaxProfile(p.id);
        if (!r.ok || !r.token) throw new Error("delete");
        token = r.token;
        router.refresh();
      },
      // Undo recreates the same set from the signed token (same id, lines, order); it stays inactive when another set was
      // chosen meanwhile, and the toast says so.
      undo: async () => {
        const r = await restoreTaxProfile(token);
        if (!r.ok) throw new ActionRefused(c.error);
        if (r.inactive) job.undoneMessage = v.vault.restoredInactive;
        router.refresh();
      },
      focusAfterUndo: () => document.querySelector<HTMLElement>(`[data-vault-row="${p.id}"] .v2-row-hit`),
      message: v.vault.deleted,
      focusAfter: () => (nextId ? document.querySelector<HTMLElement>(`[data-vault-row="${nextId}"] .v2-row-hit`) : document.querySelector<HTMLElement>("main h1")),
    };
    run(job);
  };

  const activate = async (p: VaultProfile) => {
    const r = await activateTaxProfile(p.id);
    if (r.ok) {
      toast.success(v.vault.activated);
      router.refresh();
    } else toast.error(c.error);
  };

  return (
    <ToolPage
      header={{
        title: c.title,
        description: c.intro,
        back,
        // One primary: the header while there are sets; the empty state carries it when there are none.
        primary: canAdd && !locked && profiles.length > 0 ? { label: c.add, icon: <Plus />, onSelect: () => setEditing("new") } : undefined,
      }}
      locked={locked ? { title: c.title, body: c.intro, ...v.locked } : null}
    >
      {active && (
        <div className="v2-tools-pair">
          {(
            [
              [c.month, monthCents],
              [c.year, yearCents],
            ] as const
          ).map(([label, cents]) => {
            const s = split(cents)!;
            return (
              <Section key={label} title={label}>
                <Panel>
                  <dl className="v2-kv">
                    <div>
                      <dt>{c.paid}</dt>
                      <dd className="num">{money(cents)}</dd>
                    </div>
                    {s.parts.map((p) => (
                      <div key={p.name}>
                        <dt>{p.name}</dt>
                        <dd className="num">{money(p.amount * 100)}</dd>
                      </div>
                    ))}
                    <div className="v2-kv-total">
                      <dt>{c.aside}</dt>
                      <dd className="num">{money(s.total * 100)}</dd>
                    </div>
                    <div>
                      <dt>{c.keep}</dt>
                      <dd className="num">{money(s.keep * 100)}</dd>
                    </div>
                  </dl>
                </Panel>
              </Section>
            );
          })}
        </div>
      )}

      {active && (
        <Section title={c.payments}>
          {payments.length ? (
            <List>
              {payments.map((p) => (
                <Row
                  key={p.id}
                  title={p.label}
                  meta={p.date}
                  trailing={
                    <span className="v2-tools-amount">
                      <span className="num">{money(p.cents)}</span>
                      <span className="v2-caption num">
                        {c.aside}: {money(split(p.cents)!.total * 100)}
                      </span>
                    </span>
                  }
                />
              ))}
            </List>
          ) : (
            <p className="v2-body v2-tools-muted">{c.none}</p>
          )}
        </Section>
      )}

      <Section title={c.profiles} meta={canEdit && profiles.length >= 3 ? c.max : undefined}>
        {profiles.length ? (
          <List>
            {profiles.map((p) => (
              <Row
                key={p.id}
                data-vault-row={p.id}
                leading={<RowIcon icon={<Landmark />} tone={p.active ? "ok" : "neutral"} />}
                title={p.name}
                onClick={canEdit ? () => setEditing(p) : undefined}
                meta={[...(p.active ? [<Chip key="a" tone="ok" size="sm">{c.active}</Chip>] : []), `${p.lines.map((l) => `${l.name} ${fmtPercent(l.percent, locale)}`).join(" · ")}`, fillCopy(v.vault.total, { pct: fmtPercent(totalPct(p.lines), locale) })]}
                hoverActions={
                  canEdit ? (
                    <Menu>
                      <MenuTrigger asChild>
                        <Button variant="icon" aria-label={fillCopy(v.vault.profileActions, { name: p.name })}>
                          <Ellipsis aria-hidden />
                        </Button>
                      </MenuTrigger>
                      <MenuContent>
                        {!p.active && (
                          <MenuItem icon={<CheckCircle2 />} onSelect={() => void activate(p)}>
                            {c.use}
                          </MenuItem>
                        )}
                        <MenuItem onSelect={() => setEditing(p)}>{c.edit}</MenuItem>
                        <MenuSeparator />
                        <MenuItem danger icon={<Trash2 />} onSelect={() => remove(p)}>
                          {c.delete}
                        </MenuItem>
                      </MenuContent>
                    </Menu>
                  ) : undefined
                }
              />
            ))}
          </List>
        ) : (
          <EmptyState
            illustration="money"
            title={c.emptyTitle}
            body={c.emptyBody}
            headingLevel={3}
            primary={canAdd ? { label: c.add, icon: <Plus />, onClick: () => setEditing("new") } : undefined}
          />
        )}
        <p className="v2-caption v2-tools-note">{c.disclaimer}</p>
      </Section>

      {editing !== null && (
        <SetDialog
          c={c}
          v={v}
          locale={locale}
          initial={editing === "new" ? null : editing}
          countries={countries}
          defaultCountry={defaultCountry}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            toast.success(c.saved);
            router.refresh();
          }}
        />
      )}
    </ToolPage>
  );
}

type DraftLine = { key: string; name: string; percent: string };
let lineSeq = 0;
const newKey = () => `l${++lineSeq}`;

function SetDialog({
  c,
  v,
  locale,
  initial,
  countries,
  defaultCountry,
  onClose,
  onSaved,
}: {
  c: C;
  v: ToolsV2Copy;
  locale: string;
  initial: VaultProfile | null;
  countries: { code: string; label: string }[];
  defaultCountry: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = React.useState(initial?.name ?? "");
  const [country, setCountry] = React.useState(initial?.country ?? defaultCountry);
  const [yearly, setYearly] = React.useState("30000");
  const [lines, setLines] = React.useState<DraftLine[]>(initial?.lines.map((l) => ({ key: newKey(), name: l.name, percent: String(l.percent).replace(".", locale === "en" ? "." : ",") })) ?? [{ key: newKey(), name: "", percent: "" }]);
  const [errors, setErrors] = React.useState<{ name?: string; lines?: TaxLineErrors; total?: string }>({});
  const formRef = React.useRef<HTMLFormElement>(null);
  const parsedPct = (raw: string) => parseMoneyInput(raw, locale, { max: 100, maxDecimals: 2 });
  const runningTotal = Math.round(lines.reduce((s, l) => s + (parseMoneyInput(l.percent, locale, { max: 100_000, maxDecimals: 2 }) ?? 0), 0) * 100) / 100;
  const [pending, setPending] = React.useState(false);
  const sug = vaultSuggestion(country, parseMoneyInput(yearly, locale, { max: 1e9 }) ?? 0);

  const showErrors = (next: typeof errors) => {
    setErrors(next);
    requestAnimationFrame(() => focusFirstInvalid(formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')));
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // APP-532 B QA I2: each error sits on its own field (name, line name, line percentage, total), with its own words.
    const lineErrors: TaxLineErrors = {};
    const parsed: Line[] = [];
    lines.forEach((l, i) => {
      if (!l.name.trim() && !l.percent.trim()) return;
      const pct = parsedPct(l.percent);
      const err: { name?: string; percent?: string } = {};
      if (!l.name.trim()) err.name = v.vault.errLineName;
      if (pct == null) err.percent = v.vault.errPercent;
      if (err.name || err.percent) lineErrors[i] = err;
      else parsed.push({ name: l.name.trim().slice(0, 40), percent: pct! });
    });
    if (!parsed.length && !Object.keys(lineErrors).length) lineErrors[0] = { name: v.vault.errLineName, percent: v.vault.errPercent };
    const next = {
      name: name.trim() ? undefined : v.vault.errName,
      lines: Object.keys(lineErrors).length ? lineErrors : undefined,
      total: taxTotalError(parsed) ? v.vault.errTotal : undefined,
    };
    if (next.name || next.lines || next.total) return showErrors(next);
    setErrors({});
    setPending(true);
    const r = await saveTaxProfile(initial?.id ?? null, { name: name.trim(), country, lines: parsed });
    setPending(false);
    if (r.ok) return onSaved();
    if (r.fields?.length) {
      // Server refusal with paths: map them back to the fields (rows saved in order, empty rows skipped).
      const rows = lines.map((l, i) => ({ i, used: !!(l.name.trim() || l.percent.trim()) })).filter((x) => x.used).map((x) => x.i);
      const le: TaxLineErrors = {};
      const out: typeof errors = {};
      for (const f of r.fields) {
        if (f[0] === "name") out.name = v.vault.errName;
        else if (f[0] === "total") out.total = v.vault.errTotal;
        else if (f[0] === "lines" && typeof f[1] === "number") {
          const at = rows[f[1]] ?? 0;
          le[at] = { ...le[at], ...(f[2] === "name" ? { name: v.vault.errLineName } : { percent: v.vault.errPercent }) };
        }
      }
      if (Object.keys(le).length) out.lines = le;
      return showErrors(out);
    }
    toast.error(c.error);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent wide initialFocus="field">
        <DialogHeader>
          <DialogTitle>{initial ? v.vault.editTitle : v.vault.newTitle}</DialogTitle>
          <DialogDescription>{c.intro}</DialogDescription>
        </DialogHeader>
        <form ref={formRef} onSubmit={submit} noValidate className="v2-form-stack">
          <Field label={c.name} required error={errors.name}>
            <Input value={name} maxLength={60} placeholder={c.namePh} onChange={(e) => setName(e.target.value)} data-v2-autofocus />
          </Field>
          <fieldset className="v2-tools-fieldset">
            <legend className="v2-label">{c.suggest}</legend>
            <div className="v2-form-grid">
              <Field label={c.country}>
                <Select options={countries.map((x) => ({ value: x.code, label: x.label }))} value={country} onValueChange={(x) => setCountry(x)} />
              </Field>
              <Field label={c.yearly} info={<InfoTip label={fillCopy(v.help.label, { label: c.yearly })} text={v.help.vaultYearly} />}>
                <Input inputMode="decimal" value={yearly} onChange={(e) => setYearly(e.target.value)} />
              </Field>
            </div>
            {sug ? (
              <div className="v2-tools-suggest">
                <p className="v2-body">
                  {c.suggestion.replace("{pct}", fmtPercent(sug.total, locale)).replace("{regime}", sug.regime).replace("{year}", String(sug.taxYear))}{" "}
                  <span className="v2-tools-muted">({sug.lines.map((l) => `${l.name ?? l.id} ${fmtPercent(l.percent, locale)}`).join(" · ")})</span>
                </p>
                <Button type="button" variant="secondary" size="sm" onClick={() => setLines(sug.lines.map((l) => ({ key: newKey(), name: (l.name ?? l.id).slice(0, 40), percent: pctFmt(locale, l.percent) })))}>
                  {c.apply}
                </Button>
              </div>
            ) : (
              <p className="v2-caption">{v.vault.suggestionNone}</p>
            )}
          </fieldset>
          <fieldset className="v2-tools-lines">
            <legend className="v2-label">{v.vault.lines}</legend>
            {lines.map((l, i) => (
              <div key={l.key} className="v2-tools-line">
                <Field label={fillCopy(v.vault.lineName, { n: i + 1 })} error={errors.lines?.[i]?.name}>
                  <Input value={l.name} maxLength={40} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
                </Field>
                <Field label={c.percent} className="v2-tools-line-pct" error={errors.lines?.[i]?.percent}>
                  <Input inputMode="decimal" aria-label={fillCopy(v.vault.linePercent, { n: i + 1 })} value={l.percent} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, percent: e.target.value } : x)))} />
                </Field>
                {lines.length > 1 && (
                  <Button type="button" variant="icon" aria-label={fillCopy(v.vault.removeLine, { n: i + 1 })} onClick={() => setLines(lines.filter((_, j) => j !== i))}>
                    <Trash2 aria-hidden />
                  </Button>
                )}
              </div>
            ))}
            <p className={errors.total ? "v2-tools-total v2-tools-total--bad" : "v2-tools-total v2-meta"} role={errors.total ? "alert" : undefined}>
              {fillCopy(v.vault.total, { pct: fmtPercent(runningTotal, locale) })}
              {errors.total && <> · {errors.total}</>}
            </p>
            {lines.length < 8 && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setLines([...lines, { key: newKey(), name: "", percent: "" }])}>
                <Plus aria-hidden /> {c.addLine}
              </Button>
            )}
          </fieldset>
          <DialogFooter>
            <Button type="submit" size="lg" block loading={pending}>
              {c.save}
            </Button>
            <Button type="button" variant="ghost" block onClick={onClose}>
              {c.cancel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
