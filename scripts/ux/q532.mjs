import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
const n = await p.proReminder.count({ where: { title: { startsWith: "QA532" } } });
console.log("QA532 reminders:", n);
await p.$disconnect();
