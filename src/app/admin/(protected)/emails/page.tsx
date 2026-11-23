import Link from "next/link";
import { PageHeader } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import { getFollowupOverview, getLastRun, getMode } from "@/lib/followup-emails";
import { EmailsClient } from "./emails-client";

export const dynamic = "force-dynamic";

export default async function AdminEmailsPage() {
  const [mode, lastRun, overview] = await Promise.all([getMode(), getLastRun(), getFollowupOverview()]);
  return (
    <>
      <PageHeader
        title="Emails"
        description="Automatic confirmation and reminder emails for applications: queue, history and funnel."
        actions={<Button asChild variant="outline"><Link href="/admin/emails/coverage">Coverage report</Link></Button>}
      />
      <EmailsClient mode={mode} lastRun={lastRun} overview={overview} />
    </>
  );
}
