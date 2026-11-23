/** Local testing only: creates a FREE_READY CV request from a synthetic fixture, so the paid flow can be tried without uploading a file. */
import { prisma } from "../src/lib/prisma";
import { analyzeCv } from "../src/lib/cv/analyze";
import { extractPasted } from "../src/lib/cv/extract";
import { newCvToken } from "../src/lib/cv/tokens";
import { setCvSetting } from "../src/lib/cv/settings";
import * as texts from "../src/lib/cv/__fixtures__/texts";

async function main() {
  const email = process.argv[2] ?? `buyer+${Date.now()}@example.test`;
  const key = (process.argv[3] ?? Object.keys(texts)[0]) as keyof typeof texts;
  const text = String(texts[key]);
  await setCvSetting("cv_review_enabled", "true");
  await setCvSetting("cv_paid_enabled", "true");
  const ex = extractPasted(text.padEnd(220, " "));
  const a = analyzeCv(ex, { field: "healthcare", country: "BR", fileType: "text" });
  const token = newCvToken();
  const row = await prisma.cvReview.create({
    data: {
      token, email, locale: "en", reportLocale: "en", country: "BR", priceTier: "LOW", targetField: "healthcare", status: "FREE_READY",
      extractedText: ex.text, originalUrls: ex.urls, extractMeta: { pages: 1, fileType: "text" } as never, score: a.score, ruleResult: a as never,
      detectedCvLanguage: a.cvLanguage, verifiedAt: new Date(), consentAnalysisAt: new Date(), consentAnalysisVer: "test",
      purgeAfter: new Date(Date.now() + 7 * 86_400_000),
    },
  });
  console.log(JSON.stringify({ id: row.id, token, email, fixture: key, score: a.score }));
}
main().finally(() => prisma.$disconnect());
