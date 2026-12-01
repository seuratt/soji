import dotenv from "dotenv"; import prismaPkg from "@prisma/client"; import { writeFileSync, readFileSync } from "node:fs";
dotenv.config({ path: process.cwd() + "/.env", quiet: true });
const u = new URL(process.env.DATABASE_URL); if (!["localhost","127.0.0.1"].includes(u.hostname)) throw Error("local only");
const p = new prismaPkg.PrismaClient();
const emails = ["qa-f1-percurso@example.test", "academy.test@example.test"];
const mode = process.argv[2], file = process.argv[3];
if (mode === "save") {
  const out = {};
  for (const e of emails) {
    const a = await p.academyLearner.findUnique({ where: { email: e } });
    out[e] = { learner: a, profile: await p.proProfile.findUnique({ where: { accountId: a.id } }), skills: await p.proSkill.findMany({ where: { accountId: a.id } }), alert: await p.jobAlertPref.findUnique({ where: { accountId: a.id } }) };
  }
  writeFileSync(file, JSON.stringify(out, null, 1));
  for (const e of emails) console.log(e, out[e].learner.wizardAt, out[e].learner.wizardStep, JSON.stringify(out[e].profile?.workTypes), out[e].profile?.workTypeMain, out[e].skills.length, out[e].alert?.frequency);
} else if (mode === "restore") {
  const snap = JSON.parse(readFileSync(file, "utf8"));
  const fix = (o) => { const r = { ...o }; for (const k of Object.keys(r)) { if (typeof r[k] === "string" && /^\d{4}-\d\d-\d\dT/.test(r[k])) r[k] = new Date(r[k]); if (r[k] === null && false) delete r[k]; } return r; };
  const nullsToDbNull = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) r[k] = v === null ? null : v; return r; };
  for (const e of emails) {
    const s = snap[e]; const id = s.learner.id;
    const { id: _i, ...learner } = fix(s.learner);
    await p.academyLearner.update({ where: { id }, data: learner });
    if (s.profile) {
      const { id: _pid, accountId: _a, ...prof } = fix(s.profile);
      for (const [k, v] of Object.entries(prof)) if (v === null) prof[k] = (await isJson(k)) ? prismaPkg.Prisma.DbNull : null;
      await p.proProfile.update({ where: { accountId: id }, data: prof });
    }
    await p.proSkill.deleteMany({ where: { accountId: id } });
    if (s.skills.length) await p.proSkill.createMany({ data: s.skills.map(fix) });
    await p.jobAlertPref.deleteMany({ where: { accountId: id } });
    if (s.alert) await p.jobAlertPref.create({ data: fix(s.alert) });
    console.log("restored", e);
  }
} else if (mode === "set") {
  const [e, json] = [process.argv[3], process.argv[4]];
  const a = await p.academyLearner.findUnique({ where: { email: e } });
  await p.proProfile.update({ where: { accountId: a.id }, data: JSON.parse(json) }); console.log("set", e);
}
async function isJson(k) { const f = prismaPkg.Prisma.dmmf.datamodel.models.find((m) => m.name === "ProProfile").fields.find((x) => x.name === k); return f?.type === "Json"; }
await p.$disconnect();
