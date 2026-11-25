"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CardShell } from "./card-shell";
import { saveSettings, deleteMyAccount } from "@/app/actions/app-settings";
import type { SETTINGS_COPY } from "@/lib/app/copy-settings";

type C = (typeof SETTINGS_COPY)["en"];
const sel = "h-10 w-full rounded-md border bg-card px-2 text-sm";

export function SettingsForm({
  c,
  initial,
  email,
  timezones,
  exportHref,
  basePathFor,
  proFeatures = true,
}: {
  c: C;
  initial: { name: string; locale: string; timezone: string; reminders: boolean; weeklyMatch: boolean; newsletter: boolean };
  email: string;
  timezones: string[];
  exportHref: string;
  basePathFor: Record<string, string>;
  /** False on the free plan: reminders and the weekly Market Match do not exist there, so their switches are off and disabled (UX S1). */
  proFeatures?: boolean;
}) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [tzText, setTzText] = useState(initial.timezone.replace(/_/g, " "));
  const [pending, start] = useTransition();
  const [del, setDel] = useState(false);
  const [confirm, setConfirm] = useState("");

  const save = () =>
    start(async () => {
      // QA B-05: say which field is wrong instead of a generic message.
      if (v.name.trim().length < 2) return void toast.error(c.nameInvalid);
      const r = await saveSettings(v);
      if (!r.ok) return void toast.error(c.invalid);
      // Changing the language moves the person to the same page in the new language (QA B-12: no toast in the old language).
      if (r.locale && r.locale !== initial.locale) router.push(`${basePathFor[r.locale]}/settings`);
      else {
        toast.success(c.saved);
        router.refresh();
      }
    });

  const toggle = (key: "reminders" | "weeklyMatch" | "newsletter", label: string) => {
    const off = key !== "newsletter" && !proFeatures;
    return (
      <label className="flex items-center justify-between gap-4 py-2.5">
        <span className="text-sm">
          {label}
          {off && <span className="block text-xs text-muted-foreground">{c.proOnly}</span>}
        </span>
        {/* UI audit §3.12: "on" is indigo like every other active state, not black. */}
        <Switch checked={off ? false : v[key]} disabled={off} onCheckedChange={(x) => setV({ ...v, [key]: x })} aria-label={label} className="data-[state=checked]:bg-brand-button" />
      </label>
    );
  };
  const saveBar = (
    <div className="mt-4 flex justify-end border-t pt-4">
      <Button disabled={pending} onClick={save} className="bg-brand-button text-white hover:bg-brand-button/90">
        {c.save}
      </Button>
    </div>
  );

  return (
    <div className="grid max-w-3xl gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
        <p className="text-muted-foreground">{c.intro}</p>
      </div>

      <CardShell title={c.account}>
        <fieldset disabled={pending} className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="s-name">{c.name}</Label>
            <Input id="s-name" value={v.name} minLength={2} maxLength={120} required onChange={(e) => setV({ ...v, name: e.target.value })} className="h-10" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s-email">{c.email}</Label>
            <Input id="s-email" value={email} readOnly disabled className="h-10 disabled:opacity-100 disabled:text-foreground/70" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s-lang">{c.language}</Label>
            <select id="s-lang" className={sel} value={v.locale} onChange={(e) => setV({ ...v, locale: e.target.value })}>
              <option value="en">English</option>
              <option value="pt">Português</option>
              <option value="es">Español</option>
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="s-tz">{c.timezone}</Label>
            {/* Council 2026-11-18: type to search (e.g. "Lisbon", "Kolkata") instead of scrolling hundreds of zones. */}
            <Input
              id="s-tz"
              list="s-tz-list"
              autoComplete="off"
              value={tzText}
              onChange={(e) => {
                setTzText(e.target.value);
                const hit = timezones.find((tz) => tz === e.target.value.trim().replace(/ /g, "_"));
                if (hit) setV({ ...v, timezone: hit });
              }}
              onBlur={() => setTzText(v.timezone.replace(/_/g, " "))}
            />
            <datalist id="s-tz-list">
              {timezones.map((tz) => (
                <option key={tz} value={tz.replace(/_/g, " ")} />
              ))}
            </datalist>
          </div>
        </fieldset>
        {saveBar}
      </CardShell>

      <CardShell title={c.emails} subtitle={c.emailsHint}>
        <div className="divide-y">
          {toggle("reminders", c.reminders)}
          {toggle("weeklyMatch", c.weeklyMatch)}
          {toggle("newsletter", c.newsletter)}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{c.alertsNote}</p>
        {saveBar}
      </CardShell>

      <CardShell title={c.data}>
        <p className="text-sm text-muted-foreground">{c.exportHint}</p>
        <Button variant="outline" asChild className="mt-3">
          <a href={exportHref}>
            <Download /> {c.export}
          </a>
        </Button>
      </CardShell>

      <CardShell title={c.danger} className="border-destructive/30">
        <p className="text-sm text-muted-foreground">{c.deleteBody}</p>
        <Button variant="outline" className="mt-3 border-destructive/60 text-red-700 hover:text-red-700 dark:text-destructive dark:hover:text-destructive" onClick={() => setDel(true)}>
          <Trash2 /> {c.deleteTitle}
        </Button>
      </CardShell>

      <p className="text-xs text-muted-foreground">{c.contact}</p>

      <Dialog open={del} onOpenChange={setDel}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{c.deleteTitle}</DialogTitle>
            <DialogDescription>{c.deleteBody}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="s-confirm">{c.deleteConfirm}</Label>
            <Input id="s-confirm" type="email" autoComplete="off" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-10" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDel(false)}>
              {c.cancel}
            </Button>
            <Button
              variant="destructive"
              disabled={pending || confirm.trim().toLowerCase() !== email.toLowerCase()}
              onClick={() =>
                start(async () => {
                  const r = await deleteMyAccount(confirm);
                  if (r && !r.ok) toast.error(c.deleteErrors[r.error]);
                })
              }
            >
              {c.deleteButton}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
