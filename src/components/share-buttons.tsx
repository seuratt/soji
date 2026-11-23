"use client";

import { useState } from "react";

type Labels = { title: string; copy: string; copied: string };

const NETWORKS = [
  { id: "whatsapp", label: "WhatsApp", href: (u: string, t: string) => `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`)}` },
  { id: "linkedin", label: "LinkedIn", href: (u: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}` },
  { id: "x", label: "X", href: (u: string, t: string) => `https://twitter.com/intent/tweet?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}` },
  { id: "facebook", label: "Facebook", href: (u: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}` },
  { id: "telegram", label: "Telegram", href: (u: string, t: string) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}` },
] as const;

/** Share links carry a utm_source so shared traffic shows up per network in analytics. */
function withUtm(url: string, source: string) {
  const u = new URL(url);
  u.searchParams.set("utm_source", source);
  u.searchParams.set("utm_medium", "share");
  return u.toString();
}

export function ShareButtons({ url, text, labels }: { url: string; text: string; labels: Labels }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(withUtm(url, "copy"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable (insecure context): the network buttons still work */
    }
  }

  const chip =
    "rounded-full border border-line px-3 py-1.5 text-xs font-medium text-text-muted transition-colors hover:border-accent/50 hover:text-text";

  return (
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="text-sm font-semibold text-text">{labels.title}</h3>
      <div className="mt-3 flex flex-wrap gap-2">
        {NETWORKS.map((n) => (
          <a
            key={n.id}
            href={n.href(withUtm(url, n.id), text)}
            target="_blank"
            rel="noopener noreferrer"
            className={chip}
          >
            {n.label}
          </a>
        ))}
        <button type="button" onClick={copy} className={chip}>
          {copied ? labels.copied : labels.copy}
        </button>
      </div>
    </div>
  );
}
