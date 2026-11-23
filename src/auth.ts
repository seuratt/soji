import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createRateLimiter } from "@/lib/rate-limit";
import { trustedClientIp } from "@/lib/client-ip";

/**
 * Admin login (security audit S3):
 * - 5 attempts per e-mail per 15 min, 20 per IP per 15 min, 100 in total per 15 min (in memory, per process);
 * - bcrypt always runs, also for an unknown e-mail, so timing does not reveal which e-mails exist;
 * - session lasts 8 hours (was the 30-day default);
 * - failed attempts are logged without the password.
 */
const perEmail = createRateLimiter({ limit: 5, windowMs: 15 * 60_000 });
const perIp = createRateLimiter({ limit: 20, windowMs: 15 * 60_000, globalLimit: 100 });
// Hash of a random string, compared against when the e-mail is unknown (made once per process).
const DUMMY_HASH = bcrypt.hashSync(randomBytes(16).toString("hex"), 10);

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  session: { strategy: "jwt", maxAge: 8 * 3600 },
  jwt: { maxAge: 8 * 3600 },
  callbacks: {
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
  pages: { signIn: "/admin/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials, request) => {
        const email = (credentials?.email as string | undefined)?.trim().toLowerCase().slice(0, 191);
        const password = credentials?.password as string | undefined;
        if (!email || !password || password.length > 200) return null;
        const ip = request instanceof Request ? trustedClientIp(request.headers) : "unknown";
        if (!perIp.check(ip).ok || !perEmail.check(email).ok) {
          console.warn("[admin] login rate-limited");
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email }, select: { id: true, email: true, name: true, password: true },
        });
        const valid = await bcrypt.compare(password, user?.password ?? DUMMY_HASH);
        if (!user || !valid) {
          console.warn("[admin] login failed");
          return null;
        }
        return { id: user.id, email: user.email, name: user.name };
      },
    }),
  ],
});
