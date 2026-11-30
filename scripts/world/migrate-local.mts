/** APP-549 · run the world database migrations against a LOCAL world database only. */
import { runWorldMigrations } from "@/lib/world/migrate";
const url = process.env.WORLD_DATABASE_URL ?? "";
if (!/@(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Local world database only");
console.log(JSON.stringify(await runWorldMigrations()));
process.exit(0);
