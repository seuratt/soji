import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { NewsletterCampaignForm } from "../../newsletter-form";
import { campaignOptions } from "../../campaign-options";
import { saveCampaign } from "@/app/admin/campaign-actions";
import { parseAudience } from "@/lib/newsletter-campaign-render";
import { PageHeader } from "@/components/admin/page-header";

export default async function EditNewsletterPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ msg?: string }> }) {
  const { id } = await params;
  const { msg } = await searchParams;
  const c = await prisma.newsletter.findUnique({ where: { id } });
  if (!c) notFound();
  if (c.startedAt) redirect(`/admin/newsletter/${id}`);
  const a = parseAudience(c.audience);

  return (
    <>
      <PageHeader title="Edit campaign" description={msg} />
      <NewsletterCampaignForm
        action={saveCampaign.bind(null, id)}
        defaultValues={{
          subject: c.subject,
          body: c.body,
          subjectPt: c.subjectPt ?? "",
          bodyPt: c.bodyPt ?? "",
          subjectEs: c.subjectEs ?? "",
          bodyEs: c.bodyEs ?? "",
          promotional: c.promotional,
          utmCampaign: c.utmCampaign ?? "",
          locales: a.locales ?? [],
          fields: a.fields ?? [],
          country: a.country ?? "",
        }}
        submitLabel="Save changes"
        {...campaignOptions()}
      />
    </>
  );
}
