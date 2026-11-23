import { appDb } from "@/lib/app/db";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { deleteQuestion, saveQuestion } from "@/app/admin/academy-actions";
import { parseOptions } from "@/lib/academy/content";

export const dynamic = "force-dynamic";
const LOCALES = ["en", "pt", "es"] as const;

export default async function QuestionEditor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const { saved, error } = await searchParams;
  const q = id === "new" ? null : await appDb().academyQuestion.findUnique({ where: { id }, include: { translations: true } });
  if (id !== "new" && !q) notFound();
  const modules = await appDb().academyModule.findMany({ orderBy: { order: "asc" }, select: { id: true, order: true, slug: true } });
  const tr = (loc: string) => q?.translations.find((t) => t.locale === loc);
  // Stored 0-based, edited 1-based ("2, 1, 3").
  const correct = q ? (() => { try { const v = JSON.parse(q.correct); return (Array.isArray(v) ? v : [v]).map((n: number) => n + 1).join(", "); } catch { return ""; } })() : "";

  return (
    <>
      <PageHeader title={q ? "Edit question" : "New question"} description="The right answer is stored on the server and never sent to a learner before they answer." actions={<Button asChild variant="outline"><Link href="/admin/academy?tab=questions">Back</Link></Button>} />
      {saved && <p role="status" className="mt-3 rounded-md bg-emerald-500/10 p-3 text-sm">Saved.</p>}
      {error && <p role="alert" className="mt-3 rounded-md bg-destructive/10 p-3 text-sm">{error}</p>}
      <form action={saveQuestion} className="mt-6 flex flex-col gap-6">
        <input type="hidden" name="id" value={q?.id ?? "new"} />
        <Card>
          <CardHeader><CardTitle>Settings</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1"><Label htmlFor="type">Type</Label>
              <select id="type" name="type" defaultValue={q?.type ?? "single"} className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"><option value="single">Single choice</option><option value="multiple">Multiple choice</option><option value="order">Put in order</option></select></div>
            <div className="space-y-1"><Label htmlFor="moduleId">Module quiz</Label>
              <select id="moduleId" name="moduleId" defaultValue={q?.moduleId ?? ""} className="h-9 w-full rounded-md border bg-transparent px-3 text-sm"><option value="">Exam only</option>{modules.map((m) => <option key={m.id} value={m.id}>{m.order}. {m.slug}</option>)}</select></div>
            <div className="space-y-1"><Label htmlFor="correct">Right option number(s)</Label><Input id="correct" name="correct" defaultValue={correct} placeholder="2  or  1, 3  or  3, 1, 2" required /><p className="text-xs text-muted-foreground">Count options from 1. Order questions: the right sequence of all options.</p></div>
            <div className="flex items-center gap-2"><Switch id="inExam" name="inExam" defaultChecked={q?.inExam ?? true} /><Label htmlFor="inExam">Can appear in the exam</Label></div>
            <div className="flex items-center gap-2"><Switch id="published" name="published" defaultChecked={q?.published ?? false} /><Label htmlFor="published">Published</Label></div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Text</CardTitle><CardDescription>English is required. Other languages need the same number of options in the same order. Never use real questions from a platform test.</CardDescription></CardHeader>
          <CardContent>
            <Tabs defaultValue="en" className="gap-4">
              <TabsList>{LOCALES.map((l) => <TabsTrigger key={l} value={l}>{l.toUpperCase()}{l === "en" && " *"}</TabsTrigger>)}</TabsList>
              {LOCALES.map((l) => (
                <TabsContent key={l} value={l} forceMount className="space-y-3 data-[state=inactive]:hidden">
                  <div className="space-y-1"><Label htmlFor={`prompt_${l}`}>Question</Label><Textarea id={`prompt_${l}`} name={`prompt_${l}`} rows={2} defaultValue={tr(l)?.prompt ?? ""} /></div>
                  <div className="space-y-1"><Label htmlFor={`options_${l}`}>Options (one per line)</Label><Textarea id={`options_${l}`} name={`options_${l}`} rows={5} defaultValue={tr(l) ? parseOptions(tr(l)!.options).join("\n") : ""} /></div>
                  <div className="space-y-1"><Label htmlFor={`explanation_${l}`}>Explanation (shown after a module quiz answer)</Label><Textarea id={`explanation_${l}`} name={`explanation_${l}`} rows={2} defaultValue={tr(l)?.explanation ?? ""} /></div>
                  <div className="space-y-1"><Label htmlFor={`topic_${l}`}>Topic (used for the topics to review after a failed exam)</Label><Input id={`topic_${l}`} name={`topic_${l}`} defaultValue={tr(l)?.topic ?? ""} /></div>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>
        <div className="flex gap-3"><Button type="submit">Save question</Button></div>
      </form>
      {q && <form action={deleteQuestion} className="mt-4"><input type="hidden" name="id" value={q.id} /><Button type="submit" variant="outline">Delete question</Button></form>}
    </>
  );
}
