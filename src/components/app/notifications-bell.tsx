"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Bell, Bell as BellIcon, CreditCard, Info, Sparkles, Briefcase, AlarmClock, FileText, LifeBuoy } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { getBell, readAllBell, type BellItem } from "@/app/actions/app-notifications";
import { intlLocale } from "@/lib/app/money";
import { cn } from "@/lib/utils";

const ICON: Record<string, typeof BellIcon> = { MM_READY: Sparkles, REMINDER: AlarmClock, NEW_JOBS: Briefcase, BILLING: CreditCard, SYSTEM: Info, CV_AI_READY: FileText, SUPPORT_REPLY: LifeBuoy, JOB_PREP_READY: Sparkles };

/** Bell in the top bar (DS8, APP-025): red dot when unread, list in a popover, "mark all as read". Refreshes when opened. */
export function NotificationsBell({ locale, labels }: { locale: string; labels: { title: string; empty: string; readAll: string; open: string } }) {
  const [data, setData] = useState<{ items: BellItem[]; unread: number }>({ items: [], unread: 0 });
  const load = useCallback(() => {
    getBell()
      .then((d) => d && setData(d))
      .catch(() => {});
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 5 * 60_000);
    return () => clearInterval(t);
  }, [load]);
  const fmt = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <Popover onOpenChange={(o) => o && load()}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative size-9" aria-label={data.unread ? `${labels.open} (${data.unread})` : labels.open}>
          <Bell className="size-4" />
          {data.unread > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-destructive" aria-hidden />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center border-b px-4 py-3">
          <p className="text-sm font-semibold">{labels.title}</p>
          {data.unread > 0 && (
            <button
              type="button"
              className="ml-auto text-xs font-medium text-brand hover:underline"
              onClick={async () => {
                await readAllBell();
                load();
              }}
            >
              {labels.readAll}
            </button>
          )}
        </div>
        <ul className="max-h-96 divide-y overflow-y-auto">
          {data.items.map((n) => {
            const Icon = ICON[n.kind] ?? Info;
            const body = (
              <div className={cn("flex gap-3 px-4 py-3", !n.read && "bg-brand-soft/40")}>
                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm", !n.read && "font-medium")}>{n.title}</p>
                  {n.body && <p className="text-xs text-muted-foreground">{n.body}</p>}
                  <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">{fmt.format(new Date(n.at))}</p>
                </div>
              </div>
            );
            return <li key={n.id}>{n.href ? <Link href={n.href} className="block hover:bg-muted/60">{body}</Link> : body}</li>;
          })}
          {!data.items.length && <li className="px-4 py-8 text-center text-sm text-muted-foreground">{labels.empty}</li>}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
