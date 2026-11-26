"use client";

import { AppShellV2, type AppShellV2Props } from "./v2/shell/app-shell-v2";
import { SectionNav } from "./app-shell";
import type { APP_COPY } from "@/lib/app/copy";

/**
 * Bridge between the v2 shell and the only piece it still reuses from v1: the v1 section tabs shown over v1 page content
 * while a destination's v2 screen is not live (`V2_SCREENS`, APP-512). The bell and ⌘K moved into `v2/shell` (APP-514).
 * It lives outside `v2/` so the v2 shell itself never imports v1 code (library guard, APP-541). It goes away when every
 * destination is live (APP-539).
 */
type Copy = (typeof APP_COPY)["en"];

export function ShellV2Bridge({ copy, hiddenTabs = [], ...props }: Omit<AppShellV2Props, "sectionNav"> & { copy: Copy; hiddenTabs?: string[] }) {
  return <AppShellV2 {...props} sectionNav={<SectionNav copy={copy} base={props.base} hidden={hiddenTabs} />} />;
}
