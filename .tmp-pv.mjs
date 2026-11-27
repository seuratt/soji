import dotenv from "dotenv"; dotenv.config({ quiet: true });
import { PrismaClient } from "@prisma/client";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL || "")) throw new Error("not local");
const p = new PrismaClient(); const op = process.argv[2];
const row = await p.appSetting.findUnique({ where: { key: "app_v2_preview" } });
if (op === "show") console.log(JSON.stringify(row));
if (op === "add") { await p.appSetting.update({ where: { key: "app_v2_preview" }, data: { value: `${row.value},qa-f1-percurso@example.test` } }); console.log("added"); }
if (op === "restore") { await p.appSetting.update({ where: { key: "app_v2_preview" }, data: { value: process.argv[3] } }); console.log("restored"); }
if (op === "clean") { const r = await p.academySession.deleteMany({ where: { id: { startsWith: "shots_" } } }); console.log("sessions removed", r.count); }
await p.$disconnect();
