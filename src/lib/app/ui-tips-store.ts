import { accountTransaction } from "./account-transaction";
import { readUiTips, type UiTips } from "./ui-tips";

/**
 * APP-535 QA I1 · the only way to change `AcademyLearner.uiTips`: one transaction that locks the account row
 * (`SELECT … FOR UPDATE`, MySQL/MariaDB and Postgres, via `accountTransaction`), reads the current value, applies `fn`
 * and writes only when something changed. Two requests at the same time are serialized, so no write is lost and a
 * "first time" check (celebrations) is true for exactly one of them.
 * Returns `changed: true` only to the call that actually changed the value.
 */
export async function updateUiTips(accountId: string, fn: (t: UiTips) => UiTips): Promise<{ before: UiTips; after: UiTips; changed: boolean }> {
  return accountTransaction(accountId, async (tx) => {
    const row = await tx.academyLearner.findUnique({ where: { id: accountId }, select: { uiTips: true } });
    const before = readUiTips(row?.uiTips);
    const after = fn(before);
    const changed = JSON.stringify(after) !== JSON.stringify(before);
    if (changed) await tx.academyLearner.update({ where: { id: accountId }, data: { uiTips: after } });
    return { before, after, changed };
  });
}
