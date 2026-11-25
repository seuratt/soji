import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { cookies } from "next/headers";
import { localSupabaseFetch, requireSupabaseOrigin, supabasePublishableKey, supabaseUrl } from "./env";

/**
 * Supabase client for the signed-in person, in server components, actions and route handlers (spec B4/B9).
 * Authorise with `auth.getUser()` (validated by Supabase), never with `getSession()` alone. Data never goes through this
 * client: app tables are read with Prisma (DEC-18).
 */
export function supabaseWithCookies(store: CookieMethodsServer) {
  return createServerClient(requireSupabaseOrigin(supabaseUrl()), supabasePublishableKey(), {
    global: { fetch: localSupabaseFetch },
    cookieOptions: { httpOnly: true, sameSite: "lax" },
    cookies: store,
  });
}

export async function supabaseServer() {
  const store = await cookies();
  return supabaseWithCookies({
    getAll: () => store.getAll(),
    setAll: (list) => {
      try {
        for (const { name, value, options } of list) store.set(name, value, options);
      } catch {
        // Server components cannot set cookies; the middleware/route handler that refreshes the session does.
      }
    },
  });
}
