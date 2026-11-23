import { appDb } from "@/lib/app/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { MarkdownField } from "@/components/admin/markdown-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { saveModule } from "@/app/admin/academy-actions";

export const dynamic = "force-dynamic";
const LOCALES = ["en", "pt", "es"] as const;
const KIND = { 1: "Read", 2: "Examples", 3: "Quiz" } as const;

export default async function ModuleEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { id } = await params;
  const { saved } = await searchParams;
  const mod = id === "new" ? null : await appDb().academyModule.findUnique({ where: { id }, include: { translations: true, steps: { orderBy: { order: "asc" }, include: { translations: true } } } });
  if (id !== "new" && !mod) notFound();
  const tr = (loc: string, f: "title" | "summary" | "goals") => mod?.translations.find((t) => t.locale === loc)?.[f] ?? "";
  const step = (n: number) => mod?.steps.find((s) => s.order === n);
  const st = (n: number, loc: string, f: "title" | "body") => step(n)?.translations.find((t) => t.locale === loc)?.[f] ?? "";
  const nextOrder = mod ? mod.order : ((await appDb().academyModule.aggregate({ _max: { order: true } }))._max.order ?? 0) + 1;

  return (
    <>
      <PageHeader title={mod ? "Edit module" : "New module"} description="Three fixed steps: read, examples, quiz. The quiz questions are edited under Questions." actions={<Button asChild variant="outline"><Link href="/admin/academy?tab=content">Back</Link></Button>} />
      {saved && <p role="status" className="mt-3 rounded-md bg-emerald-500/10 p-3 text-sm">Saved.</p>}
      <form action={saveModule} className="mt-6 flex flex-col gap-6">
        <input type="hidden" name="id" value={mod?.id ?? "new"} />
        <Card>
          <CardHeader><CardTitle>Module</CardTitle><CardDescription>Drafts are invisible to learners. Publish when the text is reviewed.</CardDescription></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-4">
            <div className="space-y-1"><Label htmlFor="slug">Slug (URL)</Label><Input id="slug" name="slug" defaultValue={mod?.slug ?? ""} placeholder="from the title" /></div>
            <div className="space-y-1"><Label htmlFor="order">Order</Label><Input id="order" name="order" type="number" min={1} defaultValue={nextOrder} /></div>
            <div className="space-y-1"><Label htmlFor="minutes">Minutes</Label><Input id="minutes" name="minutes" type="number" min={1} defaultValue={mod?.minutes ?? 30} /></div>
            <div className="flex flex-col justify-end gap-3">
              <div className="flex items-center gap-2"><Switch id="free" name="free" defaultChecked={mod?.free ?? false} /><Label htmlFor="free">Free module</Label></div>
              <div className="flex items-center gap-2"><Switch id="published" name="published" defaultChecked={mod?.published ?? false} /><Label htmlFor="published">Published</Label></div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Title, summary and goals</CardTitle><CardDescription>English is required. PT and ES: leave the title empty to leave that language out (learners then see English).</CardDescription></CardHeader>
          <CardContent>
            <Tabs defaultValue="en" className="gap-4">
              <TabsList>{LOCALES.map((l) => <TabsTrigger key={l} value={l}>{l.toUpperCase()}{l === "en" && " *"}</TabsTrigger>)}</TabsList>
              {LOCALES.map((l) => (
                <TabsContent key={l} value={l} forceMount className="space-y-3 data-[state=inactive]:hidden">
                  <div className="space-y-1"><Label htmlFor={`title_${l}`}>Title</Label><Input id={`title_${l}`} name={`title_${l}`} defaultValue={tr(l, "title")} required={l === "en"} /></div>
                  <div className="space-y-1"><Label htmlFor={`summary_${l}`}>Summary (one or two sentences)</Label><Textarea id={`summary_${l}`} name={`summary_${l}`} rows={2} defaultValue={tr(l, "summary")} /></div>
                  <div className="space-y-1"><Label htmlFor={`goals_${l}`}>What the learner will be able to do (Markdown list)</Label><Textarea id={`goals_${l}`} name={`goals_${l}`} rows={4} defaultValue={tr(l, "goals")} /></div>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>

        {[1, 2, 3].map((n) => (
          <Card key={n}>
            <CardHeader>
              <CardTitle>Step {n}: {KIND[n as 1 | 2 | 3]}</CardTitle>
              <CardDescription>{n === 3 ? "The quiz uses the module's questions. The text below is only the title shown on the step tab." : "Markdown. Never copy a real platform test or its questions."}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {n === 1 && <div className="flex items-center gap-2"><Switch id="step1_free" name="step1_free" defaultChecked={step(1)?.free ?? false} /><Label htmlFor="step1_free">Free sample (open to everyone even if the module is paid)</Label></div>}
              <Tabs defaultValue="en" className="gap-4">
                <TabsList>{LOCALES.map((l) => <TabsTrigger key={l} value={l}>{l.toUpperCase()}</TabsTrigger>)}</TabsList>
                {LOCALES.map((l) => (
                  <TabsContent key={l} value={l} forceMount className="space-y-3 data-[state=inactive]:hidden">
                    <div className="space-y-1"><Label htmlFor={`s${n}_title_${l}`}>Step title</Label><Input id={`s${n}_title_${l}`} name={`s${n}_title_${l}`} defaultValue={st(n, l, "title")} /></div>
                    {n !== 3 && <MarkdownField name={`s${n}_body_${l}`} defaultValue={st(n, l, "body")} label="Text (Markdown)" />}
                  </TabsContent>
                ))}
              </Tabs>
            </CardContent>
          </Card>
        ))}
        <div><Button type="submit">Save module</Button></div>
      </form>
    </>
  );
}
