import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
const w = { accountId: { startsWith: "app528" } };
console.log(await p.academyLearner.count({ where: { id: { startsWith: "app528" } } }), await p.proSession.count({ where: w }), await p.proWork.count({ where: w }), await p.proPlatform.count({ where: w }));
await p.$disconnect();
