import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { setRequestLocale } from "next-intl/server";
import { Container } from "@/components/container";
import { Link } from "@/i18n/navigation";
import { prisma } from "@/lib/prisma";
import { cvMessages } from "@/lib/cv/i18n";
import { purgeCv } from "@/lib/cv/purge";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Delete my data", robots: { index: false, follow: false } };

export default async function CvDeletePage({ params }: { params: Promise<{ locale: string; token: string }> }) {
  const { locale, token } = await params;
  setRequestLocale(locale);
  const row = /^[a-f0-9]{48}$/.test(token) ? await prisma.cvReview.findUnique({ where: { token }, select: { id: true, status: true, reportLocale: true } }) : null;
  const m = cvMessages(row?.reportLocale ?? locale);

  async function remove() {
    "use server";
    // Read the status now (not the one captured when the page opened), then re-render so the person sees "deleted".
    // Before 2026-11-25 the page stayed unchanged after the click and people pressed the button again and again.
    const fresh = /^[a-f0-9]{48}$/.test(token) ? await prisma.cvReview.findUnique({ where: { token }, select: { id: true, status: true } }) : null;
    if (fresh && fresh.status !== "PURGED") await purgeCv(fresh.id);
    revalidatePath("/[locale]/cv-review/delete/[token]", "page");
  }

  const done = !row || row.status === "PURGED";
  return (
    <Container className="py-14 sm:py-20">
      <div className="mx-auto max-w-xl rounded-2xl border border-surface-border bg-surface p-8 text-center">
        <h1 className="font-display text-2xl font-semibold text-text">{m.cv.delete.title}</h1>
        {done ? (
          <>
            <p className="mt-3 text-text-muted">{m.cv.delete.done}</p>
            <Link href="/" className="mt-6 inline-block text-sm font-semibold text-accent-strong hover:underline">
              {m.cv.delete.back}
            </Link>
          </>
        ) : (
          <form action={remove}>
            <p className="mt-3 text-text-muted">{m.cv.delete.body}</p>
            <button type="submit" className="mt-6 rounded-full bg-accent-button px-6 py-3 text-sm font-semibold text-white hover:opacity-90">
              {m.cv.delete.button}
            </button>
          </form>
        )}
      </div>
    </Container>
  );
}
