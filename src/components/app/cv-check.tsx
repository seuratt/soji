"use client";

import { FileDrop } from "./file-drop";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileUp, Info, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CardShell } from "./card-shell";
import { GoalRing } from "./goal-ring";
import { Pill } from "./states";
import { runCvCheck, type CheckResult } from "@/app/actions/app-cv-check";
import { callUpload, fileTooLarge } from "@/lib/app/upload-guard";
import type { CVCHECK_COPY } from "@/lib/app/copy-cvcheck";

type C = (typeof CVCHECK_COPY)["en"];
const TONE = { critical: "danger", warning: "warning", info: "info" } as const;

/** CV check screen (APP-062): upload or reuse the profile CV, score ring, category bars, the top issues with why and how to fix. */
export function CvCheck({ c, left, hasProfileCv, billingHref, file, versionsHref }: { c: C; left: number | "unlimited"; hasProfileCv: boolean; billingHref: string; file: { pick: string; hint: string }; /** Paid plans: link to the CV versions page. */ versionsHref?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [res, setRes] = useState<Extract<CheckResult, { ok: true }> | null>(null);
  const [remaining, setRemaining] = useState(left);
  const blocked = remaining === 0;

  const submit = (fd: FormData) =>
    start(async () => {
      if (fileTooLarge(fd)) return void toast.error(c.errors.file_too_large);
      const r = await callUpload(() => runCvCheck(fd));
      if (!r.ok) return void toast.error(c.errors[r.error]);
      setRes(r);
      setRemaining(r.left);
      router.refresh();
    });

  return (
    <div className="grid max-w-4xl gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{c.title}</h1>
          <p className="text-muted-foreground">{c.intro}</p>
          {versionsHref && (
            <a href={versionsHref} className="mt-1 inline-block text-sm text-brand underline-offset-2 hover:underline">
              {c.versions} →
            </a>
          )}
        </div>
        <Pill tone={remaining === "unlimited" ? "brand" : remaining === 0 ? "danger" : "neutral"}>
          {remaining === "unlimited" ? c.unlimited : c.left.replace("{n}", String(remaining))}
        </Pill>
      </div>

      {blocked ? (
        <div className="rounded-xl border bg-card p-6 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-full bg-brand-soft text-brand">
            <Lock className="size-5" aria-hidden />
          </span>
          <h2 className="mt-3 text-lg font-semibold">{c.limitTitle}</h2>
          <p className="mt-1 text-muted-foreground">{c.limitBody}</p>
          <Button asChild className="mt-4 bg-brand-button text-white hover:bg-brand-button/90">
            <Link href={billingHref}>{c.upgrade}</Link>
          </Button>
        </div>
      ) : (
        <CardShell title={c.run}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(new FormData(e.currentTarget));
            }}
            className="grid gap-3"
          >
            <FileDrop label={file.pick} hint={file.hint} />
            {hasProfileCv && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="useProfile" value="1" className="size-4" defaultChecked />
                {c.useProfile}
              </label>
            )}
            <Button type="submit" disabled={pending} className="justify-self-start bg-brand-button text-white hover:bg-brand-button/90">
              {pending ? c.running : c.run}
            </Button>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Info className="size-3.5" aria-hidden /> {c.privacy}
            </p>
          </form>
        </CardShell>
      )}

      {res && (
        <div className="grid gap-4 lg:grid-cols-12" aria-live="polite">
          <CardShell className="lg:col-span-4" title={c.score}>
            <div className="flex items-center gap-4">
              <GoalRing percent={res.score} size={88} label={`${res.score}${c.outOf}`} />
              <p className="text-3xl font-semibold tabular-nums">
                {res.score}
                <span className="text-base font-normal text-muted-foreground">{c.outOf}</span>
              </p>
            </div>
            <ul className="mt-5 grid gap-3">
              {res.categories.map((k) => (
                <li key={k.key}>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{c.categories[k.key] ?? k.key}</span>
                    <span className="tabular-nums">
                      {k.score}/{k.max}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <span className="block h-full rounded-full bg-brand" style={{ width: `${k.max ? (k.score / k.max) * 100 : 0}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </CardShell>
          <CardShell className="lg:col-span-8" title={c.issues} bodyClassName="p-0">
            {res.findings.length === 0 ? (
              <p className="p-5 text-sm text-muted-foreground">{c.none}</p>
            ) : (
              <ol className="divide-y">
                {res.findings.map((f) => (
                  <li key={f.id} className="grid gap-1.5 px-5 py-4">
                    <div className="flex items-start gap-2">
                      <Pill tone={TONE[f.severity]}>{c.severity[f.severity]}</Pill>
                      <p className="font-medium">{f.title}</p>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      <b className="font-medium text-foreground">{c.why}:</b> {f.why}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      <b className="font-medium text-foreground">{c.fix}:</b> {f.fix}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </CardShell>
        </div>
      )}
    </div>
  );
}
