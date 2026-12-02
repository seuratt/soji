/**
 * 02/12 · Wizard count vs Vagas fits, and the list's load time, for test personas on the LOCAL databases only. Each persona
 * is a throwaway account (deleted at the end); "pedro" copies the answers of the owner's local profile (read only).
 *   npx tsx scripts/ux/wizard-count-measure.mts
 */
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { allJobsForAccount, clearWorldFitPages, moreWorldFits } from "@/lib/app/jobs-feed";
import { withListTexts } from "@/lib/app/job-list-texts";
import { forYouCandidates } from "@/lib/app/for-you-pick";

const u = new URL(process.env.DATABASE_URL ?? "");
if (!["localhost", "127.0.0.1"].includes(u.hostname)) throw new Error("Local database only");
process.env.APP_DB = "mysql";

const OWNER = "cmw59i1yt0000l0h6qaectz7a";
type Data = Record<string, unknown>;
async function personas(): Promise<[string, Data][]> {
  const own = await prisma.proProfile.findUnique({ where: { accountId: OWNER } });
  const pedro: Record<string, unknown> = { ...((own ?? {}) as Record<string, unknown>) };
  for (const k of ["id", "accountId", "createdAt", "updatedAt"]) delete pedro[k];
  return [
    ["pedro (cópia das respostas)", pedro],
    ["motorista PT presencial", { profession: "Motorista", country: "PT", workplaces: ["ONSITE"], workCountries: ["PT"], nationalities: ["PT"] }],
    ["enfermeira PT", { profession: "Enfermeira", country: "PT", nationalities: ["PT"] }],
    ["nurse (inglês), sem país", { profession: "Nurse" }],
    ["só data_qa", { targetRoles: ["data_qa"], country: "PT" }],
  ];
}

async function main() {
  for (const [name, data] of await personas()) {
    const acc = await prisma.academyLearner.create({ data: { email: `wcm-${randomUUID().slice(0, 8)}@example.test`, name: "Medição" } });
    try {
      await prisma.proProfile.create({ data: { accountId: acc.id, ...(data as object) } as never });
      if (name.startsWith("pedro")) {
        const skills = await prisma.proSkill.findMany({ where: { accountId: OWNER }, select: { name: true } });
        if (skills.length) await prisma.proSkill.createMany({ data: skills.map((s) => ({ accountId: acc.id, name: s.name })) as never });
      }
      const t0 = performance.now();
      const rows = await allJobsForAccount(acc.id, "pt", { scored: true, world: true });
      const cold = Math.round(performance.now() - t0);
      const t1 = performance.now();
      await allJobsForAccount(acc.id, "pt", { scored: true, world: true });
      const warm = Math.round(performance.now() - t1);
      const fits = forYouCandidates(rows);
      const world = fits.filter((j) => j.source === "world").length;
      // Payload as the page sends it (rows with their server texts): all rows (before) vs the first page (after).
      const allKB = Math.round(JSON.stringify(withListTexts(rows, "pt", true)).length / 1024);
      const first = await allJobsForAccount(acc.id, "pt", { scored: true, world: true, worldPage: true });
      const firstKB = Math.round(JSON.stringify(withListTexts(first, "pt", true)).length / 1024);
      let p2warm = "—", p2cold = "—";
      if (first.worldScored?.next) {
        const a = performance.now();
        await moreWorldFits(acc.id, "pt", { early: true, cursor: first.worldScored.next });
        p2warm = `${Math.round(performance.now() - a)} ms`;
        clearWorldFitPages();
        const b = performance.now();
        await moreWorldFits(acc.id, "pt", { early: true, cursor: first.worldScored.next });
        p2cold = `${Math.round(performance.now() - b)} ms`;
      }
      // The wizard total is forYouCandidates of the full list (wizardResult), so it equals `fits.length` by construction.
      console.log(`| ${name} | ${fits.length} | ${world} | ${rows.length} → ${first.length} rows | ${allKB} → ${firstKB} KB | ${cold} / ${warm} ms | 2nd page ${p2warm} (expired: ${p2cold}) |`);
    } finally {
      await prisma.proSkill.deleteMany({ where: { accountId: acc.id } });
      await prisma.proProfile.deleteMany({ where: { accountId: acc.id } });
      await prisma.academyLearner.delete({ where: { id: acc.id } });
    }
  }
  process.exit(0);
}
void main();
