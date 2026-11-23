import { cookies } from "next/headers";

/**
 * Non-secret hint that this browser has a signed-in SOJI App account (APP-073). It carries no identity ("1") and grants nothing:
 * it only lets public, cached pages (job pages) decide in the browser whether to ask the server for app state, so signed-out
 * visitors cost no extra request or database query (the 2026-11-07 pool incident). The real check is the httpOnly session.
 */
import { APP_HINT_COOKIE } from "./hint-cookie-name";
export { APP_HINT_COOKIE };

export async function setAppHint() {
  (await cookies()).set(APP_HINT_COOKIE, "1", { httpOnly: false, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 90 * 86400 });
}

export async function clearAppHint() {
  (await cookies()).delete(APP_HINT_COOKIE);
}
