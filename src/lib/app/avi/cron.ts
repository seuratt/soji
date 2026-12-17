import { checkFollows } from "./follow";

/** Avi agent work of the 10-minute cron (api/cron/application-emails): followed boards first. */
export async function runAviCron(now = new Date(), budgetMs = 25_000) {
  const follows = await checkFollows(now, { budgetMs, maxBoards: 15 });
  return { follows };
}
