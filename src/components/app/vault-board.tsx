"use client";

import { fmtPercent, parseMoneyInput } from "@/lib/app/format";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2, Vault } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CardShell } from "./card-shell";
import { EmptyState, Pill } from "./states";
import { activateTaxProfile, deleteTaxProfile, saveTaxProfile } from "@/app/actions/app-vault";
import { setAside, vaultSuggestion } from "@/lib/tools/calc";
import { formatMoney } from "@/lib/app/money";
import type { VAULT_COPY } from "@/lib/app/copy-vault";

type C = (typeof VAULT_COPY)["en"];
type Line = { name: string; percent: number };
export type TaxProfileRow = { id: string; name: string; country: string | null; lines: Line[]; active: boolean };
type Payment = { id: string; date: string; label: string; cents: number };

/** Tax vault (spec 2026-11-18 §4): sets of percentages and what to put aside this month and this year. */
export function VaultBoard({
  c,
  locale,
  base,
  profiles,
  monthCents,
  yearCents,
  payments,
  countries,
  defaultCountry,
  canEdit,
}: {
  c: C;
  locale: string;
  base: string;
  profiles: TaxProfileRow[];
  monthCents: number;
  yearCents: number;
  payments: Payment[];
  countries: { code: string; label: string }[];
  defaultCountry: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<TaxProfileRow | "new" | null>(profiles.length ? null : canEdit ? "new" : null);
  const [pending, start] = useTransition();
  const active = profiles.find((p) => p.active) ?? null;
  const money = (cents: number) => formatMoney(Math.round(cents), base, locale);
  const split = (cents: number) => (active ? setAside(cents / 100, active.lines) : null);
  const run = (p: Promise<{ ok: boolean }>, ok?: string) =>
    start(async () => {
      const r = await p;
      if (r.ok) {
        if (ok) toast.success(ok);
        setEditing(null);
        router.refresh();
      } else toast.error(c.error);
    });

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
        <p className="text-muted-foreground">{c.intro}</p>
      </div>

      {active && (
        <div className="grid gap-4 sm:grid-cols-2">
          {(
            [
              [c.month, monthCents],
              [c.year, yearCents],
            ] as const
          ).map(([label, cents]) => {
            const s = split(cents)!;
            return (
              <CardShell key={label} title={label}>
                <dl className="grid gap-1.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">{c.paid}</dt>
                    <dd className="tabular-nums">{money(cents)}</dd>
                  </div>
                  {s.parts.map((p) => (
                    <div key={p.name} className="flex justify-between">
                      <dt className="text-muted-foreground">{p.name}</dt>
                      <dd className="tabular-nums">{money(p.amount * 100)}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between border-t pt-1.5 font-semibold">
                    <dt>{c.aside}</dt>
                    <dd className="tabular-nums">{money(s.total * 100)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">{c.keep}</dt>
                    <dd className="tabular-nums">{money(s.keep * 100)}</dd>
                  </div>
                </dl>
              </CardShell>
            );
          })}
        </div>
      )}

      {active && (
        <CardShell title={c.payments} bodyClassName="p-0">
          {payments.length ? (
            <ul className="divide-y text-sm">
              {payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.label}</span>
                    <span className="block text-xs text-muted-foreground">{p.date}</span>
                  </span>
                  <span className="text-right tabular-nums">
                    <span className="block">{money(p.cents)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {c.aside}: {money(split(p.cents)!.total * 100)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-6 text-sm text-muted-foreground">{c.none}</p>
          )}
        </CardShell>
      )}

      <CardShell
        title={c.profiles}
        action={
          canEdit && profiles.length < 3 && editing === null ? (
            <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
              <Plus /> {c.add}
            </Button>
          ) : undefined
        }
      >
        {!profiles.length && editing === null && <EmptyState icon={<Vault />} title={c.emptyTitle} body={c.emptyBody} />}
        <ul className="grid gap-3">
          {profiles.map((p) =>
            editing !== "new" && editing?.id === p.id ? null : (
              <li key={p.id} className="rounded-xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {p.name} {p.active && <Pill tone="success">{c.active}</Pill>}
                  </p>
                  {canEdit && (
                    <div className="flex gap-1">
                      {!p.active && (
                        <Button size="sm" variant="outline" disabled={pending} onClick={() => run(activateTaxProfile(p.id))}>
                          {c.use}
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => setEditing(p)}>
                        {c.edit}
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={c.delete} disabled={pending} onClick={() => run(deleteTaxProfile(p.id))}>
                        <Trash2 />
                      </Button>
                    </div>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {p.lines.map((l) => `${l.name} ${l.percent}%`).join(" · ")} = {Math.round(p.lines.reduce((s, l) => s + l.percent, 0) * 10) / 10}%
                </p>
              </li>
            ),
          )}
        </ul>
        {editing !== null && (
          <ProfileEditor
            c={c}
            locale={locale}
            initial={editing === "new" ? null : editing}
            countries={countries}
            defaultCountry={defaultCountry}
            pending={pending}
            onCancel={profiles.length ? () => setEditing(null) : undefined}
            onSave={(v) => run(saveTaxProfile(editing === "new" ? null : editing.id, v), c.saved)}
          />
        )}
        <p className="mt-4 text-xs text-muted-foreground">{c.disclaimer}</p>
      </CardShell>
    </div>
  );
}

function ProfileEditor({
  c,
  locale,
  initial,
  countries,
  defaultCountry,
  pending,
  onCancel,
  onSave,
}: {
  c: C;
  locale: string;
  initial: TaxProfileRow | null;
  countries: { code: string; label: string }[];
  defaultCountry: string;
  pending: boolean;
  onCancel?: () => void;
  onSave: (v: { name: string; country: string | null; lines: Line[] }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [country, setCountry] = useState(initial?.country ?? defaultCountry);
  const [yearly, setYearly] = useState("30000");
  const [lines, setLines] = useState<{ name: string; percent: string }[]>(initial?.lines.map((l) => ({ name: l.name, percent: String(l.percent) })) ?? [{ name: "", percent: "" }]);
  const sug = vaultSuggestion(country, parseMoneyInput(yearly, locale, { max: 1e9 }) ?? 0);
  const pct = (n: number) => new Intl.NumberFormat(locale === "pt" ? "pt-PT" : locale, { maximumFractionDigits: 1 }).format(n);
  const sel = "h-10 w-full rounded-md border bg-background px-2 text-sm";
  return (
    <form
      className="mt-3 grid gap-4 rounded-xl border p-4"
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ name: name.trim(), country, lines: lines.filter((l) => l.name.trim()).map((l) => ({ name: l.name.trim(), percent: Number(l.percent.replace(",", ".")) || 0 })) });
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="vault-name">{c.name}</Label>
        <Input id="vault-name" value={name} maxLength={60} placeholder={c.namePh} onChange={(e) => setName(e.target.value)} required />
      </div>
      <fieldset className="grid gap-3 rounded-lg bg-muted/40 p-3">
        <legend className="px-1 text-sm font-medium">{c.suggest}</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs text-muted-foreground">
            {c.country}
            <select value={country} onChange={(e) => setCountry(e.target.value)} className={sel}>
              {countries.map((x) => (
                <option key={x.code} value={x.code}>
                  {x.label}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs text-muted-foreground">
            {c.yearly}
            <Input inputMode="decimal" value={yearly} onChange={(e) => setYearly(e.target.value)} />
          </label>
        </div>
        {sug && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              {c.suggestion.replace("{pct}", fmtPercent(sug.total, locale)).replace("{regime}", sug.regime).replace("{year}", String(sug.taxYear))}{" "}
              <span className="text-muted-foreground">({sug.lines.map((l) => `${l.name ?? l.id} ${pct(l.percent)}%`).join(" · ")})</span>
            </span>
            <Button type="button" size="sm" variant="outline" onClick={() => setLines(sug.lines.map((l) => ({ name: (l.name ?? l.id).slice(0, 40), percent: String(l.percent) })))}>
              {c.apply}
            </Button>
          </div>
        )}
      </fieldset>
      <div className="grid gap-2">
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-[1fr_90px_auto] items-end gap-2">
            <label className="grid gap-1 text-xs text-muted-foreground">
              {c.line}
              <Input value={l.name} maxLength={40} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              {c.percent}
              <Input inputMode="decimal" value={l.percent} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, percent: e.target.value } : x)))} />
            </label>
            <Button type="button" variant="ghost" size="icon" aria-label={c.delete} onClick={() => setLines(lines.filter((_, j) => j !== i))} disabled={lines.length === 1}>
              <Trash2 />
            </Button>
          </div>
        ))}
        {lines.length < 8 && (
          <Button type="button" variant="ghost" size="sm" className="justify-self-start" onClick={() => setLines([...lines, { name: "", percent: "" }])}>
            <Plus /> {c.addLine}
          </Button>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="bg-brand-button text-white hover:bg-brand-button/90">
          {c.save}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            {c.cancel}
          </Button>
        )}
      </div>
    </form>
  );
}
