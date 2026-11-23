"use client";

import { useState, useTransition } from "react";
import { Send } from "lucide-react";
import { telegramConnect, telegramDisconnect } from "@/app/actions/telegram";

type L = { title: string; body: string; connect: string; linked: string; unlink: string; steps: string };

/** "Get alerts on Telegram" on the alerts page (spec 2026-11-18 §2). Opens the bot with a one-time code. */
export function TelegramCard({ token, linked: initial, labels }: { token: string; linked: boolean; labels: L }) {
  const [linked, setLinked] = useState(initial);
  const [url, setUrl] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <section className="mt-10 rounded-2xl border border-line bg-paper-soft p-5">
      <h2 className="flex items-center gap-2 font-semibold text-text">
        <Send className="size-4 text-accent-strong" aria-hidden />
        {labels.title}
      </h2>
      <p className="mt-1.5 text-sm text-text-muted">{labels.body}</p>
      {linked ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <span className="text-success">{labels.linked}</span>
          <button
            type="button"
            disabled={pending}
            onClick={() => start(async () => void ((await telegramDisconnect(token)) && setLinked(false)))}
            className="text-text-muted underline underline-offset-2 hover:text-text"
          >
            {labels.unlink}
          </button>
        </div>
      ) : url ? (
        <div className="mt-4">
          <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center rounded-xl bg-white px-5 text-sm font-semibold text-[#09090b] hover:bg-white/90">
            {labels.connect} →
          </a>
          <p className="mt-2 text-xs text-text-muted">{labels.steps}</p>
        </div>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const r = await telegramConnect(token);
              if (r.ok) setUrl(r.url);
            })
          }
          className="mt-4 inline-flex h-11 items-center rounded-xl border border-line px-5 text-sm font-semibold text-text hover:border-accent/50 disabled:opacity-60"
        >
          {labels.connect}
        </button>
      )}
    </section>
  );
}
