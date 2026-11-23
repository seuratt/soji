"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Briefcase, FileText, Inbox, Mail, Plus } from "lucide-react";
import { toggleArticlePublished } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

export type DraftArticle = { id: string; title: string };

export function QuickActions({ drafts }: { drafts: DraftArticle[] }) {
  const router = useRouter();
  const [items, setItems] = useState(drafts);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function publish(id: string) {
    setPendingId(id);
    startTransition(async () => {
      try {
        await toggleArticlePublished(id, true);
        toast.success("Article published");
        setItems((prev) => prev.filter((a) => a.id !== id));
        router.refresh();
      } catch {
        toast.error("Could not publish the article");
      } finally {
        setPendingId(null);
      }
    });
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Quick actions</CardTitle>
        <CardDescription>Create content and clear your queue.</CardDescription>
      </CardHeader>
      <CardContent className="flex min-w-0 flex-col gap-4">
        <div className="grid grid-cols-2 gap-2">
          <Button asChild variant="outline" className="justify-start">
            <Link href="/admin/jobs/new">
              <Briefcase /> New job
            </Link>
          </Button>
          <Button asChild variant="outline" className="justify-start">
            <Link href="/admin/blog/new">
              <FileText /> New article
            </Link>
          </Button>
          <Button asChild variant="outline" className="justify-start">
            <Link href="/admin/newsletter/new">
              <Mail /> New newsletter
            </Link>
          </Button>
          <Button asChild variant="outline" className="justify-start">
            <Link href="/admin/applications">
              <Inbox /> Review
            </Link>
          </Button>
        </div>
        <Separator />
        <div className="flex min-w-0 flex-col gap-2">
          <p className="text-sm font-medium">Draft articles</p>
          {items.length === 0 ? (
            <p className="rounded-md border border-dashed py-6 text-center text-sm text-muted-foreground">
              No drafts waiting. <Plus className="inline size-3.5" />
            </p>
          ) : (
            <ul className="divide-y">
              {items.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
                  <Link
                    href={`/admin/blog/${a.id}/edit`}
                    className="min-w-0 truncate text-sm hover:underline"
                  >
                    {a.title}
                  </Link>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="shrink-0"
                    disabled={pendingId === a.id}
                    onClick={() => publish(a.id)}
                  >
                    {pendingId === a.id ? "Publishing…" : "Publish"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
