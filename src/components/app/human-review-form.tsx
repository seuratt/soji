"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { requestHumanReview } from "@/app/actions/app-plus";
import type { PLUS_COPY } from "@/lib/app/copy-plus";

type C = (typeof PLUS_COPY)["en"];

/** Human review request (spec 2026-11-18 §10–11). */
export function HumanReviewForm({ c, cvs }: { c: C; cvs: { id: string; label: string }[] }) {
  const router = useRouter();
  const r = c.review;
  const [kind, setKind] = useState<"CV" | "APPLICATION">("CV");
  const [cv, setCv] = useState(cvs[0]?.id ?? "");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();
  const sel = "h-10 w-full rounded-md border bg-background px-2 text-sm";
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await requestHumanReview({ kind, cvVersionId: cv || null, jobUrl: url.trim() || null, note: note.trim() || null });
          if (res.ok) {
            toast.success(r.sent);
            setNote("");
            setUrl("");
            router.refresh();
          } else toast.error(c.errors[res.error] ?? c.errors.closed);
        });
      }}
    >
      <fieldset className="grid gap-2">
        <legend className="text-sm font-medium">{r.kind}</legend>
        <div className="flex gap-4 text-sm">
          {(["CV", "APPLICATION"] as const).map((k) => (
            <label key={k} className="flex items-center gap-2">
              <input type="radio" name="hr-kind" checked={kind === k} onChange={() => setKind(k)} />
              {k === "CV" ? r.cv : r.application}
            </label>
          ))}
        </div>
      </fieldset>
      {cvs.length > 0 && (
        <div className="grid gap-1.5">
          <Label htmlFor="hr-cv">{r.version}</Label>
          <select id="hr-cv" value={cv} onChange={(e) => setCv(e.target.value)} className={sel}>
            {cvs.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </div>
      )}
      {kind === "APPLICATION" && (
        <div className="grid gap-1.5">
          <Label htmlFor="hr-url">{r.jobUrl}</Label>
          <Input id="hr-url" type="url" placeholder="https://" value={url} maxLength={500} onChange={(e) => setUrl(e.target.value)} />
        </div>
      )}
      <div className="grid gap-1.5">
        <Label htmlFor="hr-note">{r.note}</Label>
        <Textarea id="hr-note" rows={4} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <Button type="submit" disabled={pending || (kind === "CV" && !cv)} className="justify-self-start bg-brand-button text-white hover:bg-brand-button/90">
        {r.send}
      </Button>
    </form>
  );
}
