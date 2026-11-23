import { PrismaClient } from "@prisma/client";

/**
 * Prisma opens `cpu cores x 2 + 1` connections by default. The shared host reports 64 cores, so one process tried to open about 129
 * connections, hit the MySQL per-user limit and failed with "Can't reach database server" (page loads returned 500 until a retry).
 * A small pool is plenty for this app. An explicit `connection_limit` in DATABASE_URL still wins.
 */
function datasourceUrl() {
  const url = process.env.DATABASE_URL;
  if (!url || /[?&]connection_limit=/.test(url)) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}connection_limit=5&pool_timeout=20`;
}

// P1001 can't reach server, P2024 pool timeout: the query never ran, so repeating it is safe for reads and writes.
const NEVER_RAN = new Set(["P1001", "P2024"]);
// P1002 timeout reaching the server, P1008 operation timed out, P1017 server closed the connection: safe to repeat reads only.
const MAYBE_RAN = new Set(["P1002", "P1008", "P1017"]);
const READS = new Set(["findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy", "queryRaw"]);
const ATTEMPTS = 3;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function create(): PrismaClient {
  const base = new PrismaClient({ datasourceUrl: datasourceUrl() });
  // A short database hiccup should cost a visitor a fraction of a second, not an error page.
  // The extension only wraps queries; it adds no models, so the plain client type is accurate.
  return base.$extends({
    query: {
      async $allOperations({ operation, args, query }) {
        for (let attempt = 1; ; attempt++) {
          try {
            return await query(args);
          } catch (e) {
            const code = (e as { code?: string }).code ?? "";
            const retryable = NEVER_RAN.has(code) || (MAYBE_RAN.has(code) && READS.has(operation));
            if (!retryable || attempt >= ATTEMPTS) throw e;
            await wait(150 * attempt * attempt);
          }
        }
      },
    },
  }) as unknown as PrismaClient;
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

// One client for the whole process, in production too: route bundles must not each open their own pool.
export const prisma = globalForPrisma.prisma ?? create();
globalForPrisma.prisma = prisma;
