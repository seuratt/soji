import { revalidatePath } from "next/cache";

/**
 * Public pages are cached (ISR). Call this after any change to jobs/articles so the site reflects it
 * immediately instead of waiting for the time-based revalidation.
 */
export function revalidatePublicSite() {
  try {
    revalidatePath("/", "layout");
  } catch (err) {
    console.error("revalidatePublicSite failed:", err);
  }
}
