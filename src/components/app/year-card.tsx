"use client";

import { useState } from "react";
import { Download, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { YEAR_COPY } from "@/lib/app/copy-year";

/** Preview + download/share of the year card (spec 2026-11-18 §7). Money is off unless the person ticks the box. */
export function YearCard({ c, src, year }: { c: (typeof YEAR_COPY)["en"]; src: string; year: number }) {
  const [money, setMoney] = useState(false);
  const url = `${src}?y=${year}${money ? "&money=1" : ""}`;
  const share = async () => {
    try {
      const blob = await (await fetch(url)).blob();
      const file = new File([blob], `soji-${year}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: c.cardTitle.replace("{year}", String(year)) });
      else window.open(url, "_blank");
    } catch {}
  };
  return (
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,380px)_1fr]">
      {/* eslint-disable-next-line @next/next/no-img-element -- a private, generated image */}
      <img src={url} alt={c.cardTitle.replace("{year}", String(year))} width={1080} height={1350} className="h-auto w-full rounded-xl border" />
      <div className="grid content-start gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={money} onChange={(e) => setMoney(e.target.checked)} className="size-4" />
          {c.showMoney}
        </label>
        <div className="flex flex-wrap gap-2">
          <Button asChild className="bg-brand-button text-white hover:bg-brand-button/90">
            <a href={url} download={`soji-${year}.png`}>
              <Download /> {c.download}
            </a>
          </Button>
          <Button variant="outline" onClick={share}>
            <Share2 /> {c.share}
          </Button>
        </div>
      </div>
    </div>
  );
}
