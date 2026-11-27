"use client";

import * as React from "react";
import { Download, FileText, Share2 } from "lucide-react";
import { Panel } from "@/components/app/v2/ui/panel";
import { Button } from "@/components/app/v2/ui/button";
import { Checkbox } from "@/components/app/v2/ui/checkbox";
import { EmptyState } from "@/components/app/v2/ui/empty-state";
import type { YEAR_COPY } from "@/lib/app/copy-year";
import type { ToolsV2Copy } from "@/lib/app/copy-tools-v2";
import { ToolPage } from "./tool-shell";

type C = (typeof YEAR_COPY)["en"];

/**
 * O teu ano v2 (APP-532 part B): the generated card (private image) and its actions. Money stays off unless the person ticks
 * the box (same rule as v1). Every plan sees its own year. Primary: download; share is secondary.
 */
export function YearScreen({
  c,
  v,
  year,
  src,
  empty,
  back,
  reportHref,
  reportLabel,
}: {
  c: C;
  v: ToolsV2Copy;
  year: number;
  src: string;
  empty: boolean;
  back: { href: string; label: string };
  reportHref: string | null;
  reportLabel: string;
}) {
  const [money, setMoney] = React.useState(false);
  const url = `${src}?y=${year}${money ? "&money=1" : ""}`;
  const title = c.cardTitle.replace("{year}", String(year));
  const share = async () => {
    try {
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], `soji-${year}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title });
      else window.open(url, "_blank", "noopener");
    } catch {
      /* the person closed the share sheet */
    }
  };
  return (
    <ToolPage
      header={{
        title: `${c.title} · ${year}`,
        description: c.intro,
        back,
        menu: reportHref ? [{ label: reportLabel, icon: <FileText />, href: reportHref }] : [],
      }}
    >
      {empty ? (
        <EmptyState illustration="applications" title={c.empty} headingLevel={2} />
      ) : (
        <div className="v2-year">
          {/* eslint-disable-next-line @next/next/no-img-element -- a private, generated image */}
          <img src={url} alt={title} width={1080} height={1350} className="v2-year-card" />
          <Panel className="v2-year-side" aria-label={v.year.preview}>
            <Checkbox label={c.showMoney} checked={money} onCheckedChange={(x) => setMoney(x === true)} />
            <div className="v2-form-actions v2-form-actions--start">
              <Button asChild>
                <a href={url} download={`soji-${year}.png`}>
                  <Download aria-hidden /> {c.download}
                </a>
              </Button>
              <Button variant="secondary" onClick={share}>
                <Share2 aria-hidden /> {c.share}
              </Button>
            </div>
          </Panel>
        </div>
      )}
    </ToolPage>
  );
}
