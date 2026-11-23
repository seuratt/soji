"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link } from "@/i18n/navigation";

/** Account menu of the Academy top bar: who is signed in, what they have, and the way out. Closes on outside click and Escape. */
export function AccountMenu({ name, email, initials, paid, labels, logoutAction }: { name: string; email: string; initials: string; paid: boolean; labels: { account: string; myPath: string; terms: string; backToSite: string; logout: string; full: string; free: string; signedAs: string }; logoutAction: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const item = "flex min-h-11 w-full items-center rounded-xl px-3 text-left text-sm text-text hover:bg-white/[0.06] focus-visible:outline-2 focus-visible:outline-accent";
  return (
    <div ref={root} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" aria-label={`${labels.account}: ${name}`} className="flex min-h-11 items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-accent">
        <span aria-hidden className="grid size-9 place-items-center rounded-full bg-accent-button text-sm font-semibold text-white">{initials}</span>
        <span className="hidden max-w-[10rem] truncate text-sm font-medium text-text sm:block">{name}</span>
        <ChevronDown aria-hidden className={`size-4 text-text-muted transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-72 rounded-2xl border border-line bg-paper-soft p-2 shadow-2xl">
          <div className="px-3 py-2">
            <p className="text-xs text-text-muted">{labels.signedAs}</p>
            <p className="truncate font-medium text-text">{name}</p>
            <p className="truncate text-sm text-text-muted">{email}</p>
            <p className={`mt-2 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${paid ? "bg-success/10 text-success" : "bg-white/[0.06] text-text-muted"}`}>{paid ? `✓ ${labels.full}` : labels.free}</p>
          </div>
          <div className="my-1 border-t border-line" />
          <Link href="/academy/me" role="menuitem" onClick={() => setOpen(false)} className={item}>{labels.myPath}</Link>
          <Link href="/academy/legal" role="menuitem" target="_blank" className={item}>{labels.terms}</Link>
          <Link href="/" role="menuitem" className={item}>{labels.backToSite}</Link>
          <div className="my-1 border-t border-line" />
          <form action={logoutAction}><button type="submit" role="menuitem" className={item}>{labels.logout}</button></form>
        </div>
      )}
    </div>
  );
}
