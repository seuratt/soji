import { checkFollows } from "./follow";
import { searchCron } from "./search";

/** Avi agent work of the 10-minute cron (api/cron/application-emails): followed boards, then searches left over and weekly repeats. */
export async function runAviCron(now = new Date(), budgetMs = 25_000) {
  const follows = await checkFollows(now, { budgetMs, maxBoards: 15 });
  const searches = await searchCron(now);
  return { follows, searches };
}
