import { requireApp } from "@/lib/app/gate";
import { currentAccess } from "@/lib/app/entitlements-server";
import { exportAccount, recordDataEvent } from "@/lib/app/account-data";

export const dynamic = "force-dynamic";

/** "Download my data" (spec §12, APP-130): one JSON file with everything SOJI holds about the account. Any plan. */
export async function GET() {
  await requireApp();
  const { account } = await currentAccess();
  if (!account) return new Response(null, { status: 401 });
  const data = await exportAccount(account.id);
  await recordDataEvent(account.id, "DATA_EXPORT");
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="soji-my-data-${new Date().toISOString().slice(0, 10)}.json"`,
      "cache-control": "no-store",
    },
  });
}
