import Link from "next/link";
import { accountsHref } from "@/lib/admin/app-accounts-config";
import { inboxHref } from "@/lib/admin/support-inbox-config";
import { cn } from "@/lib/utils";

export function AppTabs({ current, canViewSupport, canViewAccounts, canViewSubscriptions = false, canConfigure = false }: {
  current: "overview" | "jobs" | "config" | "support" | "accounts" | "subscriptions";
  canConfigure?: boolean;
  canViewSupport: boolean;
  canViewAccounts: boolean;
  canViewSubscriptions?: boolean;
}) {
  return (
    <nav aria-label="SOJI App" className="flex flex-wrap gap-2 border-b">
      {[
        { id: "overview", href: "/admin/app", label: "Visão geral", visible: true },
        { id: "jobs", href: "/admin/app?tab=jobs", label: "Vagas", visible: canConfigure },
        { id: "config", href: "/admin/app?tab=config", label: "Configuração", visible: canConfigure },
        { id: "support", href: inboxHref(), label: "Suporte", visible: canViewSupport },
        { id: "accounts", href: accountsHref(), label: "Contas", visible: canViewAccounts },
        { id: "subscriptions", href: "/admin/app?tab=subscriptions", label: "Subscrições", visible: canViewSubscriptions },
      ].filter(tab => tab.visible).map((tab) => (
        <Link key={tab.id} href={tab.href} prefetch={false} aria-current={tab.id === current ? "page" : undefined}
          className={cn("-mb-px border-b-2 px-3 py-2 text-sm font-medium",
            tab.id === current ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
