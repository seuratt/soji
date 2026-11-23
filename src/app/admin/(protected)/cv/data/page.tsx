import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { SectionCard } from "@/components/admin/section-card";
import { ResponsiveTable } from "@/components/admin/responsive-table";
import { Button } from "@/components/ui/button";
import { RETENTION_DAYS } from "@/lib/cv/constants";

export const dynamic = "force-dynamic";

type Item = { data: string; why: string; when: string; goes: string };

// Read from prisma/schema.prisma (CvReview) and src/lib/cv/purge.ts. If those change, update this list.
const ITEMS: Item[] = [
  {
    data: "The CV file (PDF/DOCX) and its hash",
    why: "To read the CV and run the check.",
    when: "On upload",
    goes: `Stage 1, ${RETENTION_DAYS.afterDelivery} days: file, hash and extracted text are deleted.`,
  },
  {
    data: "Extracted CV text and any URLs found in it",
    why: "Input for the rules and the AI analysis.",
    when: "On upload",
    goes: `Stage 1, ${RETENTION_DAYS.afterDelivery} days.`,
  },
  {
    data: "Email address",
    why: "To send the verification link, the result and the paid delivery.",
    when: "On submit",
    goes: `Stage 2, ${RETENTION_DAYS.neverPaid} days: replaced by a placeholder. Paid records keep it for the tax retention period.`,
  },
  {
    data: "Hash of the IP address (not the address)",
    why: "Abuse limits on the free check.",
    when: "On submit",
    goes: `Stage 1, ${RETENTION_DAYS.afterDelivery} days.`,
  },
  {
    data: "Target field, role or platform, goal, platform experience, first name",
    why: "To tailor the check and the result page.",
    when: "On submit / wizard",
    goes: "Role or platform: Stage 2. Field and goal stay as anonymous aggregates.",
  },
  {
    data: "Country and country source",
    why: "To choose the price tier and the matching roles.",
    when: "On submit",
    goes: "Kept as an anonymous aggregate (no email left after Stage 2).",
  },
  {
    data: "Wizard answers, the CV as rebuilt, preferences, matched roles",
    why: "The guided flow and the Market Match.",
    when: "During the wizard",
    goes: `Unpaid: Stage 1 (${RETENTION_DAYS.afterDelivery} days). Paid: with the record at Stage 2, because downloads need it.`,
  },
  {
    data: "Rule result, AI result, score",
    why: "The result shown to the person.",
    when: "After analysis",
    goes: "Detail deleted at Stage 2. The score stays as an anonymous aggregate.",
  },
  {
    data: "Consents: analysis (with version), newsletter, digital content",
    why: "Proof that the person agreed.",
    when: "At the matching step",
    goes: "Timestamps stay with the record.",
  },
  {
    data: "Funnel timestamps (result seen, plan viewed, checkout started)",
    why: "To measure the funnel on this page.",
    when: "As they happen",
    goes: "Kept as anonymous aggregates.",
  },
  {
    data: "Payment: Stripe session and payment intent, amount, currency, refund",
    why: "Accounting and refunds. Card data never reaches SOJI (Stripe holds it).",
    when: "At checkout",
    goes: "Kept for the tax retention period.",
  },
  {
    data: "Status events (who moved what to which state)",
    why: "Audit trail for support.",
    when: "On each change",
    goes: "Kept (no CV content).",
  },
];

export default function CvDataPage() {
  return (
    <>
      <PageHeader
        title="What CV Review stores, and why"
        description="One row per kind of data: why it is kept, when it arrives and when it is deleted."
        actions={
          <Button variant="outline" asChild>
            <Link href="/admin/cv?tab=ops">Back to CV Review</Link>
          </Button>
        }
      />
      <SectionCard
        title="Deletion in two stages"
        description="Runs on a schedule. A person can also ask for earlier deletion; that jumps to full anonymisation."
      >
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>
            <strong>Stage 1, {RETENTION_DAYS.afterDelivery} days:</strong> the uploaded file, extracted text and IP hash go. The result stays readable.
          </li>
          <li>
            <strong>Stage 2, {RETENTION_DAYS.neverPaid} days after upload</strong> (paid: after delivery): the whole record is anonymised. Only aggregates remain.
          </li>
        </ul>
      </SectionCard>
      <SectionCard title="Data by kind">
        <ResponsiveTable
          data={ITEMS}
          rowKey={(r) => r.data}
          columns={[
            { key: "data", header: "Data", primary: true, cell: (r) => <span className="break-words">{r.data}</span> },
            { key: "why", header: "Why", cell: (r) => r.why },
            { key: "when", header: "When it arrives", cell: (r) => r.when },
            { key: "goes", header: "When it goes", cell: (r) => r.goes },
          ]}
        />
      </SectionCard>
      <p className="text-sm text-muted-foreground">
        This lists what the code does. The legal basis for each item is not stated here: confirm it with a lawyer before relying on this page.
      </p>
    </>
  );
}
