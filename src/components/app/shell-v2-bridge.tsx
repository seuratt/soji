"use client";

import { AppShellV2, type AppShellV2Props } from "./v2/shell/app-shell-v2";
import { CommandPalette } from "./command-palette";
import { NotificationsBell } from "./notifications-bell";
import { SectionNav, paletteItems } from "./app-shell";
import type { APP_COPY } from "@/lib/app/copy";

/**
 * Bridge between the v2 shell and the pieces it still reuses from v1 (APP-511): the bell and the ⌘K palette (restyled in
 * APP-514) and the v1 section tabs over v1 page content (replaced by PageTabs/menus in APP-512). It lives outside
 * `v2/` so the v2 shell itself never imports v1 code (library guard, APP-541).
 */
type Copy = (typeof APP_COPY)["en"];

export function ShellV2Bridge({ copy, hiddenTabs = [], ...props }: Omit<AppShellV2Props, "bell" | "palette" | "sectionNav"> & { copy: Copy; hiddenTabs?: string[] }) {
  return (
    <AppShellV2
      {...props}
      bell={<NotificationsBell locale={props.locale} labels={{ ...copy.bell, open: copy.top.notifications }} />}
      palette={<CommandPalette items={paletteItems(copy, props.base, hiddenTabs)} labels={{ ...copy.palette }} />}
      sectionNav={<SectionNav copy={copy} base={props.base} hidden={hiddenTabs} />}
    />
  );
}
