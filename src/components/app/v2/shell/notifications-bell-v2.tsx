"use client";

import * as React from "react";

import { AlarmClock, Bell, Briefcase, CreditCard, FileText, Flame, Info, LifeBuoy, Sparkles, type LucideIcon } from "lucide-react";
import { Button } from "../ui/button";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../ui/menu";
import { getBell, readAllBell, type BellItem } from "@/app/actions/app-notifications";
import { fmtRelative } from "@/lib/app/format";
import { SHELL_COPY } from "@/lib/app/copy-shell";
import { appLocale } from "@/lib/app/copy";
import { Skeleton } from "@/components/app/v2/ui/skeleton";
import { useDelayedFlag } from "@/components/app/v2/hooks/use-delayed-flag";
import { useNavigate } from "@/components/app/v2/hooks/use-navigate";

/**
 * Notifications bell of the v2 shell (APP-514): a Menu from the library, one item per notification with an icon by kind,
 * relative time, bold + dot while unread, "Mark all as read". 44 px on phones (icon button). The unread count is in the
 * button's accessible name. Same data as v1 (`getBell`, refreshed on open and every 5 minutes).
 */
export const BELL_ICON: Record<string, LucideIcon> = {
  MM_READY: Sparkles,
  REMINDER: AlarmClock,
  NEW_JOBS: Briefcase,
  BILLING: CreditCard,
  SYSTEM: Info,
  CV_AI_READY: FileText,
  SUPPORT_REPLY: LifeBuoy,
  JOB_PREP_READY: Sparkles,
  /** APP-554 · the daily streak reminder. */
  STREAK: Flame,
};

/** Pure: the accessible name of the bell button for an unread count. */
export function bellLabel(c: { open: string; openUnread: string }, unread: number) {
  return unread > 0 ? c.openUnread.replace("{n}", String(unread)) : c.open;
}

export function NotificationsBellV2({ locale }: { locale: string }) {
  const c = SHELL_COPY[appLocale(locale)].bell;
  const nav = useNavigate();
  const [data, setData] = React.useState<{ items: BellItem[]; unread: number }>({ items: [], unread: 0 });
  const [busy, setBusy] = React.useState(false);
  // After "Mark all as read" the item stays (disabled, "All read") until the menu closes, so keyboard focus is not
  // dropped to <body> when the item it sits on would otherwise disappear (APP-514 QA F1).
  const [cleared, setCleared] = React.useState(false);

  // APP-545: until the first answer arrives, an open menu shows item-shaped placeholders after 300 ms.
  const [loaded, setLoaded] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const showSkel = useDelayedFlag(menuOpen && !loaded);
  const load = React.useCallback(() => {
    getBell()
      .then((d) => d && setData(d))
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);
  React.useEffect(() => {
    load();
    const t = setInterval(load, 5 * 60_000);
    return () => clearInterval(t);
  }, [load]);

  const readAll = async () => {
    setBusy(true);
    try {
      await readAllBell();
      setData((d) => ({ unread: 0, items: d.items.map((i) => ({ ...i, read: true })) }));
      setCleared(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Menu
      onOpenChange={(o) => {
        setMenuOpen(o);
        if (o) load();
        else setCleared(false);
      }}
    >
      <MenuTrigger asChild>
        <Button variant="icon" className="v2-bell" aria-label={bellLabel(c, data.unread)}>
          <Bell aria-hidden="true" />
          {data.unread > 0 && <span className="v2-bell-dot" aria-hidden="true" />}
        </Button>
      </MenuTrigger>
      <MenuContent className="v2-bell-menu" aria-label={c.title}>
        <div className="v2-bell-head">
          <span className="v2-bell-title">{c.title}</span>
          {(data.unread > 0 || cleared) && (
            // A menu item (not a loose button) so arrow keys reach it; it keeps the menu open.
            <MenuItem
              className="v2-bell-readall"
              disabled={busy || cleared}
              onSelect={(e) => {
                e.preventDefault();
                void readAll();
              }}
            >
              {cleared ? c.allRead : c.readAll}
            </MenuItem>
          )}
        </div>
        <div className="v2-bell-list" aria-busy={showSkel || undefined}>
          {showSkel &&
            [0, 1, 2].map((i) => (
              <div key={`s${i}`} className="v2-bell-item v2-bell-skel" aria-hidden="true">
                <Skeleton width={20} height={20} radius={6} />
                <span className="v2-bell-item-text"><Skeleton width="70%" height={11} /><Skeleton width="50%" height={9} /></span>
              </div>
            ))}
          {data.items.map((n) => {
            const I = BELL_ICON[n.kind] ?? Info;
            return (
              <MenuItem
                key={n.id}
                className="v2-bell-item"
                data-unread={!n.read ? "" : undefined}
                icon={<I />}
                onSelect={() => { if (n.href) { nav.push(n.href); } }}
              >
                <span className="v2-bell-item-text">
                  <span className="v2-bell-item-title">{n.title}</span>
                  {n.body && <span className="v2-bell-item-body">{n.body}</span>}
                  <span className="v2-bell-item-when num">{fmtRelative(new Date(n.at), locale)}</span>
                </span>
                {!n.read && <span className="v2-bell-unread" aria-hidden="true" />}
              </MenuItem>
            );
          })}
          {!data.items.length && <div className="v2-bell-empty">{c.empty}</div>}
        </div>
      </MenuContent>
    </Menu>
  );
}
