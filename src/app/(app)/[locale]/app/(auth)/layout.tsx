import { AuthShell } from "@/components/app/v2/screens/auth/auth-shell";

/** Sign-in pages of the app: no sidebar (APP-030), in the v2 AuthShell (APP-534; OpenBot-style frame 2026-12-13). */
export default async function AuthLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  return <AuthShell locale={(await params).locale}>{children}</AuthShell>;
}
