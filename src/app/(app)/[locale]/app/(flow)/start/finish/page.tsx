import { CvFirstFinish } from "@/components/cv-first/cv-first-finish";
import { cvFirstCopy } from "@/lib/app/copy-cv-first";
import { appLocale, appPath } from "@/lib/app/copy";

/** After the e-mail code of a CV-first sign-up: the browser draft goes into the new account, then the job panel opens. */
export const dynamic = "force-dynamic";

export default async function CvFirstFinishPage({ params }: { params: Promise<{ locale: string }> }) {
  const l = appLocale((await params).locale);
  return <CvFirstFinish copy={cvFirstCopy(l)} fallback={appPath(l, "/jobs")} />;
}
