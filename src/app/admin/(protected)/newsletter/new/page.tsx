import { NewsletterCampaignForm } from "../newsletter-form";
import { campaignOptions } from "../campaign-options";
import { saveCampaign } from "@/app/admin/campaign-actions";
import { PageHeader } from "@/components/admin/page-header";

export default function NewNewsletterPage() {
  return (
    <>
      <PageHeader title="New campaign" description="Paste the HTML for each language, choose the audience, then save to test and send." />
      <NewsletterCampaignForm action={saveCampaign.bind(null, null)} submitLabel="Save campaign" {...campaignOptions()} />
    </>
  );
}
