import { AuthShell } from "@/components/app/v2/screens/auth/auth-shell";
import { currentUiVersion } from "@/lib/app/v2-redirect-server";
import { pageReady } from "@/lib/app/v2-screens";

/**
 * Sign-in pages of the app: centred card, no sidebar (APP-030). APP-534: v2 accounts (by the same `uiVersion` as the
 * rest of the App: an unknown visitor follows the switch mode, so "on" = v2, "off"/"preview" = v1) get AuthShell.
 */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if ((await currentUiVersion()) === "v2" && pageReady("auth")) return <AuthShell>{children}</AuthShell>;
  return (
    <main className="grid min-h-screen place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-[400px]">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-brand-button font-bold text-white">S</span>
          <span className="text-lg font-semibold">SOJI</span>
        </div>
        <div className="rounded-xl border bg-card p-6 shadow-xs">{children}</div>
      </div>
    </main>
  );
}
