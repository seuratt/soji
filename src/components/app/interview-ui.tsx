"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CardShell } from "./card-shell";
import { createInterviewSim, submitInterviewSim } from "@/app/actions/app-interview";
import { MAX_ANSWER, type Feedback } from "@/lib/app/interview/core";
import type { INTERVIEW_COPY } from "@/lib/app/copy-interview";

type C = (typeof INTERVIEW_COPY)["en"];

/** New interview practice: from an application or a typed job (spec 2026-11-18 §6). */
export function InterviewNew({ c, apps, base, canStart }: { c: C; apps: { id: string; label: string }[]; base: string; canStart: boolean }) {
  const router = useRouter();
  const [appId, setAppId] = useState("");
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [desc, setDesc] = useState("");
  const [pending, start] = useTransition();
  return (
    <CardShell title={c.new}>
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await createInterviewSim(appId ? { applicationId: appId } : { title, company, description: desc });
            if (r.ok && r.id) router.push(`${base}/interview/${r.id}`);
            else toast.error(c.error);
          });
        }}
      >
        {apps.length > 0 && (
          <div className="grid gap-1.5">
            <Label htmlFor="iv-app">{c.fromApp}</Label>
            <select id="iv-app" value={appId} onChange={(e) => setAppId(e.target.value)} className="h-10 rounded-md border bg-background px-2 text-sm">
              <option value="">{c.pick}</option>
              {apps.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </div>
        )}
        {!appId && (
          <>
            {apps.length > 0 && <p className="text-sm text-muted-foreground">{c.orType}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="iv-title">{c.jobTitle}</Label>
                <Input id="iv-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="iv-co">{c.company}</Label>
                <Input id="iv-co" value={company} maxLength={120} onChange={(e) => setCompany(e.target.value)} />
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="iv-desc">{c.description}</Label>
              <Textarea id="iv-desc" rows={5} value={desc} maxLength={6000} onChange={(e) => setDesc(e.target.value)} />
            </div>
          </>
        )}
        <Button type="submit" disabled={pending || !canStart || (!appId && !title.trim())} className="justify-self-start bg-brand-button text-white hover:bg-brand-button/90">
          {c.start}
        </Button>
      </form>
    </CardShell>
  );
}

/** Answer the questions, then read the feedback. */
export function InterviewSession({ c, id, status, questions, answers: saved, feedback }: { c: C; id: string; status: string; questions: string[]; answers: string[] | null; feedback: Feedback | null }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<string[]>(saved ?? questions.map(() => ""));
  const [pending, start] = useTransition();
  if (status === "DRAFT") {
    return (
      <form
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (answers.every((a) => !a.trim())) return void toast.error(c.empty);
          start(async () => {
            const r = await submitInterviewSim(id, answers);
            if (r.ok) router.refresh();
            else toast.error(r.error === "limit" ? c.limit : c.error);
          });
        }}
      >
        {questions.map((q, i) => (
          <CardShell key={i} title={`${i + 1}. ${q}`}>
            <Label htmlFor={`iv-a-${i}`} className="sr-only">
              {c.answer}
            </Label>
            <Textarea id={`iv-a-${i}`} rows={6} maxLength={MAX_ANSWER} value={answers[i]} onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))} placeholder={c.answer} />
          </CardShell>
        ))}
        <Button type="submit" disabled={pending} className="justify-self-start bg-brand-button text-white hover:bg-brand-button/90">
          {pending ? c.sending : c.submit}
        </Button>
      </form>
    );
  }
  if (status !== "DONE" || !feedback) return <p className="rounded-xl border bg-card px-5 py-6 text-sm text-muted-foreground">{status === "FAILED" ? c.failed : c.waiting}</p>;
  return (
    <div className="grid gap-4">
      <CardShell title={c.overall}>
        <p className="text-sm leading-relaxed">{feedback.overall}</p>
      </CardShell>
      {questions.map((q, i) => {
        const f = feedback.items[i];
        if (!f) return null;
        return (
          <CardShell key={i} title={`${i + 1}. ${q}`} action={<span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand">{c.score.replace("{n}", String(f.score))}</span>}>
            <div className="grid gap-3 text-sm">
              <p className="whitespace-pre-wrap text-muted-foreground">{saved?.[i]}</p>
              <p>
                <b>{c.strengths}:</b> {f.strengths}
              </p>
              <p>
                <b>{c.improve}:</b> {f.improve}
              </p>
              <div className="rounded-lg bg-muted/50 p-3">
                <p className="text-xs font-semibold text-muted-foreground">{c.better}</p>
                <p className="mt-1 whitespace-pre-wrap">{f.better}</p>
              </div>
            </div>
          </CardShell>
        );
      })}
    </div>
  );
}
