// APP-554 capture seed: gamification tables only (+ uiTips snapshot/restore) for the local test accounts.
// node seed554.mjs seed | milestone | cleanup
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import dotenv from "dotenv";
import prismaPkg from "@prisma/client";
dotenv.config({ path: ".env", quiet: true });
const url = new URL(process.env.DATABASE_URL);
if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("local only");
const db = new prismaPkg.PrismaClient();
const SNAP = process.env.SNAP;
const EMAILS = ["app.test@example.test", "academy.test@example.test"];
const day = (d) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const add = (d, n) => { const t = new Date(`${d}T12:00:00Z`); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const monday = (d) => { const t = new Date(`${d}T12:00:00Z`); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
const mode = process.argv[2];
const accs = await db.academyLearner.findMany({ where: { email: { in: EMAILS } }, select: { id: true, email: true, uiTips: true } });
if (mode === "seed") {
  const snap = existsSync(SNAP) ? JSON.parse(readFileSync(SNAP, "utf8")) : {};
  for (const a of accs) {
    if (!(a.id in snap)) snap[a.id] = { uiTips: a.uiTips ?? null, hadState: !!(await db.proGameState.findUnique({ where: { accountId: a.id } })) };
  }
  writeFileSync(SNAP, JSON.stringify(snap));
  const today = day(new Date());
  const wk = monday(today);
  for (const a of accs) {
    await db.proGameEvent.deleteMany({ where: { accountId: a.id, ref: { startsWith: "seed554" } } });
    const rows = [];
    for (let i = 9; i >= 0; i--) {
      if (i === 4) continue; // frozen day
      const d = add(today, -i);
      for (const j of ["a", "b", "c"]) rows.push({ accountId: a.id, kind: "view", ref: `seed554:${d}:${j}`, day: d, xp: 2 });
    }
    rows.push({ accountId: a.id, kind: "followup", ref: `seed554:f1:${today}`, day: today, xp: 25 });
    if (add(today, -1) >= wk) rows.push({ accountId: a.id, kind: "followup", ref: `seed554:f2:${add(today, -1)}`, day: add(today, -1), xp: 25 });
    await db.proGameEvent.createMany({ data: rows, skipDuplicates: true });
    const data = { weeklyGoal: 3, freezes: 1, frozenDays: [add(today, -4)], goalWeeks: [add(wk, -28), add(wk, -21), add(wk, -14), add(wk, -7)], startedDay: add(today, -35), settledDay: add(today, -1), bestStreak: 9, hidden: false, sound: false, reminderHour: null, pauses: [] };
    await db.proGameState.upsert({ where: { accountId: a.id }, update: data, create: { accountId: a.id, ...data } });
  }
  console.log("seeded", accs.map((a) => a.email).join(", "));
} else if (mode === "milestone") {
  // Make "4 semanas seguidas" pending again (everything else already stored), so the next Hoje load celebrates it.
  for (const a of accs) {
    const t = a.uiTips && typeof a.uiTips === "object" ? a.uiTips : { seen: [], celebrated: [] };
    const celebrated = [...new Set([...(t.celebrated ?? []), "first-application", "m:profile-complete", "m:first-interview", "m:first-offer", "m:first-payment"])].filter((k) => k !== "m:weeks-4");
    await db.academyLearner.update({ where: { id: a.id }, data: { uiTips: { seen: t.seen ?? [], celebrated } } });
  }
  console.log("milestone ready");
} else if (mode === "cleanup") {
  const snap = existsSync(SNAP) ? JSON.parse(readFileSync(SNAP, "utf8")) : {};
  for (const a of accs) {
    await db.proGameEvent.deleteMany({ where: { accountId: a.id } });
    const s = snap[a.id];
    if (s && !s.hadState) await db.proGameState.deleteMany({ where: { accountId: a.id } });
    if (s) await db.academyLearner.update({ where: { id: a.id }, data: { uiTips: s.uiTips ?? prismaPkg.Prisma.DbNull } });
  }
  console.log("cleaned");
}
await db.$disconnect();
