import { AuthShell } from "@/components/app/v2/screens/auth/auth-shell";

/** Sign-in pages of the app: no sidebar (APP-030), in the v2 AuthShell (APP-534). */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  return <AuthShell>{children}</AuthShell>;
}
