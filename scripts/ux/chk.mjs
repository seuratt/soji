import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
const e = "pedromserra1@gmail.com";
const tables = Object.keys(p).filter(k=>!k.startsWith("$")&&!k.startsWith("_"));
const cands = tables.filter(t=>/account|learner|user/i.test(t));
console.log(cands);
for (const t of cands) { try { const r = await p[t].findFirst({ where: { email: e } }); console.log(t, r ? {id:r.id, plan:r.plan, status:r.status} : null);} catch(err){ console.log(t,"n/a"); } }
await p.$disconnect();
