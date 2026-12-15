"use client";

import * as React from "react";
import { toast } from "@/components/app/v2/ui/toast";
import { Button } from "@/components/app/v2/ui/button";
import { MascotSay } from "@/components/app/v2/ui/mascot-say";
import { Switch } from "@/components/app/v2/ui/switch";
import { useAviFlags } from "./avi-flags";
import { AVI_VOICE_COPY } from "@/lib/app/copy-avi-voice";
import { appLocale } from "@/lib/app/copy";
import { mayAsk, PUSH_ASK_SNOOZE_DAYS } from "@/lib/app/avi/push";
import { removePushSub, savePushSub } from "@/app/actions/app-avi-push";

/**
 * Avi fase 5 · notifications on this device (docs/AVI_FASE5_VOZ.md).
 * - `variant="ask"`: Avi's pre-ask, shown after a win (application ceremony). Only when push is usable (flag key), the browser
 *   supports it, and the browser permission is still undecided; "Agora não" hides it for 14 days. The browser prompt only
 *   ever appears after "Sim, lembra-me".
 * - `variant="settings"`: a switch for this device in Progresso › definições do jogo.
 * Renders nothing when push is off on the server or unsupported here, so screens stay as before.
 */
const SNOOZE_KEY = "soji-avi-push-snooze";

const supported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function keyBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function currentSub() {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

async function subscribe(key: string): Promise<"ok" | "denied" | "failed"> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return "denied";
  try {
    const reg = await navigator.serviceWorker.register("/app-sw.js");
    await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
    const r = await savePushSub(sub.toJSON());
    return r.ok ? "ok" : "failed";
  } catch {
    return "failed";
  }
}

export function AviPushAsk({ locale, variant = "ask" }: { locale: string; variant?: "ask" | "settings" }) {
  const { pushKey } = useAviFlags();
  const t = AVI_VOICE_COPY[appLocale(locale)].ask;
  const [state, setState] = React.useState<"hidden" | "ask" | "on" | "off">("hidden");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (!pushKey || !supported()) return;
    let alive = true;
    void (async () => {
      const sub = await currentSub().catch(() => null);
      if (!alive) return;
      if (variant === "settings") return setState(sub && Notification.permission === "granted" ? "on" : "off");
      const raw = Number(localStorage.getItem(SNOOZE_KEY));
      setState(mayAsk({ supported: true, permission: Notification.permission, snoozedUntil: Number.isFinite(raw) && raw > 0 ? raw : null, now: Date.now() }) ? "ask" : "hidden");
    })();
    return () => { alive = false; };
  }, [pushKey, variant]);

  if (!pushKey || state === "hidden") return null;

  const turnOn = async () => {
    setBusy(true);
    const r = await subscribe(pushKey);
    setBusy(false);
    if (r === "ok") { toast.success(t.done); setState(variant === "settings" ? "on" : "hidden"); }
    else if (r === "denied") { toast.error(t.denied); setState(variant === "settings" ? "off" : "hidden"); }
    else toast.error(t.failed);
  };
  const later = () => {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + PUSH_ASK_SNOOZE_DAYS * 86_400_000));
    setState("hidden");
  };
  const turnOff = async () => {
    setBusy(true);
    const sub = await currentSub().catch(() => null);
    if (sub) { await removePushSub(sub.endpoint).catch(() => null); await sub.unsubscribe().catch(() => false); }
    setBusy(false);
    setState("off");
  };

  if (variant === "settings") {
    return <Switch label={t.settingsTitle} description={state === "on" ? t.settingsOn : t.settingsOff} checked={state === "on"} disabled={busy} onCheckedChange={(x) => void (x ? turnOn() : turnOff())} />;
  }
  return (
    <div className="v2-push-ask" data-slot="avi-push-ask">
      <MascotSay pose="lembrar" size="sm">{t.say}</MascotSay>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" size="sm" disabled={busy} onClick={later}>{t.no}</Button>
        <Button size="sm" disabled={busy} onClick={() => void turnOn()}>{t.yes}</Button>
      </div>
    </div>
  );
}
