"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { renderCampaignHtml, utmSlug, type CampaignLocale } from "@/lib/newsletter-campaign-render";

export type CampaignFormValues = {
  subject: string;
  body: string;
  subjectPt: string;
  bodyPt: string;
  subjectEs: string;
  bodyEs: string;
  promotional: boolean;
  utmCampaign: string;
  locales: string[];
  fields: string[];
  country: string;
};

const VERSIONS: { key: CampaignLocale; label: string; s: "subject" | "subjectPt" | "subjectEs"; b: "body" | "bodyPt" | "bodyEs"; hint: string }[] = [
  { key: "en", label: "English", s: "subject", b: "body", hint: "Required. Also sent to subscribers in FR, DE, IT and HI, and to PT/ES when their version is empty." },
  { key: "pt", label: "Português", s: "subjectPt", b: "bodyPt", hint: "Optional. Empty subject or HTML = PT subscribers get the English version." },
  { key: "es", label: "Español", s: "subjectEs", b: "bodyEs", hint: "Optional. Empty subject or HTML = ES subscribers get the English version." },
];

const SUB_LOCALES = ["en", "pt", "es", "fr", "de", "it", "hi"];

/** Campaign editor: pasted HTML per language with a live preview, audience filters and the promotional switch. */
export function NewsletterCampaignForm({
  action,
  defaultValues,
  submitLabel,
  fieldOptions,
  countryOptions,
}: {
  action: (formData: FormData) => void;
  defaultValues?: Partial<CampaignFormValues>;
  submitLabel: string;
  fieldOptions: { value: string; label: string }[];
  countryOptions: { value: string; label: string }[];
}) {
  const [v, setV] = useState<CampaignFormValues>({
    subject: "", body: "", subjectPt: "", bodyPt: "", subjectEs: "", bodyEs: "", promotional: false, utmCampaign: "", locales: [], fields: [], country: "",
    ...defaultValues,
  });
  const [tab, setTab] = useState<CampaignLocale>("en");
  const cur = VERSIONS.find((x) => x.key === tab)!;
  const set = <K extends keyof CampaignFormValues>(k: K, val: CampaignFormValues[K]) => setV((p) => ({ ...p, [k]: val }));
  const toggle = (k: "locales" | "fields", val: string) => set(k, v[k].includes(val) ? v[k].filter((x) => x !== val) : [...v[k], val]);
  const preview = v[cur.b]
    ? renderCampaignHtml(v[cur.b], { locale: tab, unsubscribeUrl: "#unsubscribe", preferencesUrl: "#preferences", utmCampaign: v.utmCampaign || utmSlug(v.subject) })
    : "";
  const filled = (l: (typeof VERSIONS)[number]) => !!(v[l.s].trim() && v[l.b].trim());

  return (
    <form action={action} className="flex flex-col gap-6">
      {VERSIONS.map((x) => (
        <span key={x.key} hidden>
          <input type="hidden" name={x.s} value={v[x.s]} />
          <input type="hidden" name={x.b} value={v[x.b]} />
        </span>
      ))}
      <Card>
        <CardContent className="grid gap-5">
          <div role="tablist" aria-label="Language version" className="flex flex-wrap gap-1 border-b">
            {VERSIONS.map((x) => (
              <button
                key={x.key}
                type="button"
                role="tab"
                aria-selected={tab === x.key}
                onClick={() => setTab(x.key)}
                className={cn("-mb-px border-b-2 px-3 py-2 text-sm", tab === x.key ? "border-primary font-semibold" : "border-transparent text-muted-foreground hover:text-foreground")}
              >
                {x.label} {filled(x) ? "✓" : x.key === "en" ? "(required)" : "(uses English)"}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">{cur.hint}</p>
          <div className="grid gap-2">
            <Label htmlFor="c-subject">Subject ({cur.label})</Label>
            <Input id="c-subject" value={v[cur.s]} maxLength={255} onChange={(e) => set(cur.s, e.target.value)} required={tab === "en"} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="grid content-start gap-2">
              <Label htmlFor="c-body">HTML ({cur.label})</Label>
              <Textarea id="c-body" rows={22} value={v[cur.b]} onChange={(e) => set(cur.b, e.target.value)} className="font-mono text-xs" placeholder="<html>…</html>" />
              <p className="text-xs text-muted-foreground">
                Placeholders: <code>{"{{UNSUBSCRIBE_URL}}"}</code> and <code>{"{{PREFERENCES_URL}}"}</code> become each person&apos;s own links. Without{" "}
                <code>{"{{UNSUBSCRIBE_URL}}"}</code> a small footer with both links is added. Links to hiring.sojistudio.com get UTM tags.
              </p>
            </div>
            <div className="grid content-start gap-2">
              <span className="text-sm font-medium">Preview</span>
              {preview ? (
                <iframe title={`Preview ${cur.label}`} srcDoc={preview} sandbox="" className="h-[560px] w-full rounded-lg border bg-white" />
              ) : (
                <div className="grid h-[560px] place-items-center rounded-lg border border-dashed text-sm text-muted-foreground">Paste HTML to see it here</div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-5">
          <div>
            <h2 className="text-base font-semibold">Audience</h2>
            <p className="text-sm text-muted-foreground">Nothing ticked = every active subscriber. The exact count is shown before you send.</p>
          </div>
          <label className="flex items-start gap-3 rounded-lg border p-3">
            <input type="checkbox" name="promotional" checked={v.promotional} onChange={(e) => set("promotional", e.target.checked)} className="mt-1 size-4" />
            <span className="text-sm">
              <strong>Promotional</strong> (SOJI Pro, Academy, offers). Only goes to subscribers who ticked &quot;news and offers&quot;. Leave off for
              topic emails (jobs, application tips, site news), which go to every subscriber.
            </span>
          </label>
          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">Subscriber language</legend>
            <div className="flex flex-wrap gap-2">
              {SUB_LOCALES.map((l) => (
                <label key={l} className="flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm">
                  <input type="checkbox" name="aLocales" value={l} checked={v.locales.includes(l)} onChange={() => toggle("locales", l)} />
                  {l.toUpperCase()}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="text-sm font-medium">Field (only people who chose it in their alerts)</legend>
            <div className="flex flex-wrap gap-2">
              {fieldOptions.map((f) => (
                <label key={f.value} className="flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-sm">
                  <input type="checkbox" name="aFields" value={f.value} checked={v.fields.includes(f.value)} onChange={() => toggle("fields", f.value)} />
                  {f.label}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-2 md:max-w-sm">
            <Label htmlFor="c-country">Country (only people who chose it in their alerts)</Label>
            <select
              id="c-country"
              name="aCountry"
              value={v.country}
              onChange={(e) => set("country", e.target.value)}
              className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
            >
              <option value="">Any country</option>
              {countryOptions.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2 md:max-w-sm">
            <Label htmlFor="c-utm">utm_campaign</Label>
            <Input id="c-utm" name="utmCampaign" value={v.utmCampaign} placeholder={utmSlug(v.subject) || "from the subject"} onChange={(e) => set("utmCampaign", e.target.value)} />
            <p className="text-xs text-muted-foreground">Visits from this email show in GA4 under this campaign name.</p>
          </div>
        </CardContent>
      </Card>

      <div>
        <Button type="submit" className="w-full sm:w-auto" disabled={!v.subject.trim() || !v.body.trim()}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
