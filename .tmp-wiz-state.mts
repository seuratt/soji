import { writeFileSync, readFileSync, existsSync } from "node:fs";
const url = process.env.DATABASE_URL ?? "";
if (!/@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url)) { console.error("refusing: not localhost"); process.exit(1); }
const { prisma } = await import("@/lib/prisma");
const FILE = "/private/tmp/claude-501/-Users-pedroserra-Documents-Projects-Candidaturas-em-Bulk/65ca12c8-0353-436a-b429-55e9b889f201/scratchpad/wiz546b-snapshot.json";
const emails = ["qa-f1-percurso@example.test", "academy.test@example.test"];
const F = ["goals","goal","goalMain","workTypes","workTypeMain","workplaces","remoteScope","tzRange","cities","maxDistanceKm","nationalities","workCountries","relocate","relocateCountries","relocateWhen","visaNeed","remoteAbroad","sectorsAvoid","country"] as const;
const mode = process.argv[2];
if (mode === "up") {
  if (existsSync(FILE)) { console.error("snapshot exists; run down first"); process.exit(1); }
  const snap: any[] = [];
  for (const email of emails) {
    const a = await prisma.academyLearner.findUnique({ where: { email }, select: { id: true, wizardAt: true, wizardStep: true, onboardingStep: true } });
    if (!a) continue;
    const p = await prisma.proProfile.findUnique({ where: { accountId: a.id } });
    snap.push({ a, p: p ? Object.fromEntries(F.map((k) => [k, (p as any)[k]])) : null, hadProfile: !!p });
    await prisma.academyLearner.update({ where: { id: a.id }, data: { wizardAt: "done" } });
    const data = { goals: ["stable", "abroad"], goalMain: "stable", workplaces: ["REMOTE", "HYBRID"], remoteScope: ["EU"], tzRange: "h3", cities: [{ city: "Lisboa", country: "PT", lat: 38.7223, lng: -9.1393 }, { city: "Toronto", country: "CA", lat: 43.6532, lng: -79.3832 }], maxDistanceKm: 25, nationalities: ["PT"], workCountries: ["EU"], relocate: "countries", relocateCountries: ["CA"], relocateWhen: "m6", visaNeed: "sponsor", remoteAbroad: true };
    await prisma.proProfile.upsert({ where: { accountId: a.id }, update: data, create: { accountId: a.id, ...data } });
  }
  writeFileSync(FILE, JSON.stringify(snap));
  console.log("up", snap.length);
} else if (mode === "down") {
  const snap = JSON.parse(readFileSync(FILE, "utf8"));
  for (const s of snap) {
    await prisma.academyLearner.update({ where: { id: s.a.id }, data: { wizardAt: s.a.wizardAt, wizardStep: s.a.wizardStep, onboardingStep: s.a.onboardingStep } });
    if (!s.hadProfile) await prisma.proProfile.deleteMany({ where: { accountId: s.a.id } });
    else await prisma.proProfile.update({ where: { accountId: s.a.id }, data: Object.fromEntries(Object.entries(s.p).map(([k, v]) => [k, v === null ? (["goals","workTypes","workplaces","remoteScope","cities","nationalities","workCountries","relocateCountries","sectorsAvoid"].includes(k) ? (null as any) : null) : v])) as any });
  }
  const { unlinkSync } = await import("node:fs"); unlinkSync(FILE);
  console.log("down", snap.length);
}
process.exit(0);
