"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CardShell } from "./card-shell";
import { savePublicProfile } from "@/app/actions/app-public-profile";
import type { PUBLIC_PROFILE_COPY } from "@/lib/app/copy-public-profile";

/** Public profile settings (spec 2026-11-18 §8). */
export function PublicProfileCard({ c, initial, siteBase }: { c: (typeof PUBLIC_PROFILE_COPY)["en"]; initial: { on: boolean; slug: string; name: "FULL" | "INITIALS"; index: boolean }; siteBase: string }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <CardShell title={c.title}>
      <p className="text-sm text-muted-foreground">{c.body}</p>
      <form
        className="mt-4 grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const r = await savePublicProfile(v);
            if (r.ok) {
              setV({ ...v, slug: r.slug });
              toast.success(c.saved);
              router.refresh();
            } else toast.error(c.errors[r.error]);
          });
        }}
      >
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={v.on} onChange={(e) => setV({ ...v, on: e.target.checked })} className="size-4" />
          {c.on}
        </label>
        <div className="grid gap-1.5">
          <Label htmlFor="pp-slug">{c.slug}</Label>
          <div className="flex items-center gap-1 text-sm">
            <span className="text-muted-foreground">{siteBase}/p/</span>
            <Input id="pp-slug" value={v.slug} maxLength={40} onChange={(e) => setV({ ...v, slug: e.target.value.toLowerCase() })} className="max-w-56" />
          </div>
        </div>
        <fieldset className="grid gap-1.5">
          <legend className="text-sm font-medium">{c.name}</legend>
          {(["INITIALS", "FULL"] as const).map((k) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="radio" name="pp-name" checked={v.name === k} onChange={() => setV({ ...v, name: k })} />
              {k === "FULL" ? c.full : c.initials}
            </label>
          ))}
        </fieldset>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={v.index} disabled={!v.on} onChange={(e) => setV({ ...v, index: e.target.checked })} className="mt-0.5 size-4" />
          <span>
            {c.index}
            <span className="block text-xs text-muted-foreground">{c.indexHint}</span>
          </span>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending}>
            {c.save}
          </Button>
          {initial.on && initial.slug && (
            <Button asChild variant="outline">
              <a href={`${siteBase}/p/${initial.slug}`} target="_blank" rel="noopener noreferrer">
                {c.open}
              </a>
            </Button>
          )}
        </div>
      </form>
    </CardShell>
  );
}
