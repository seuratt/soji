"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Section } from "@/components/app/v2/ui/section";
import { Panel } from "@/components/app/v2/ui/panel";
import { Switch } from "@/components/app/v2/ui/switch";
import { Field } from "@/components/app/v2/ui/field";
import { Select } from "@/components/app/v2/ui/select";
import { toast } from "@/components/app/v2/ui/toast";
import { saveGamePrefs } from "@/app/actions/app-gamification";
import { fillGame, GAME_COPY } from "@/lib/app/copy-gamification";
import { appLocale } from "@/lib/app/copy";
import { AviPushAsk } from "@/components/app/v2/screens/avi/push-ask";

/**
 * Definições › Progresso e metas (APP-554, `id="game"`): "Mostrar progresso e metas" (off hides everything, top bar
 * included), sounds (off by default) and the daily reminder hour (bell only, at most once a day; off by default). Each
 * control saves at once, like the AI consent section. Shown only while the game switch is on.
 */
export type GamePrefs = { hidden: boolean; sound: boolean; reminderHour: number | null };

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22];

export function GameSettingsSection({ initial, locale }: { initial: GamePrefs; locale: string }) {
  const c = GAME_COPY[appLocale(locale)].settings;
  const router = useRouter();
  const [val, setVal] = React.useState(initial);
  const save = async (patch: Partial<GamePrefs>) => {
    const prev = val;
    setVal({ ...val, ...patch });
    const r = await saveGamePrefs(patch).catch(() => null);
    if (!r || !r.ok) {
      setVal(prev);
      toast.error(c.error);
      return;
    }
    toast.success(c.saved);
    router.refresh();
  };
  const options = [{ value: "off", label: c.off }, ...HOURS.map((h) => ({ value: String(h), label: fillGame(c.at, { time: `${String(h).padStart(2, "0")}:00` }) }))];
  return (
    <Section title={c.title} id="game">
      <Panel>
        <Switch label={c.show} description={c.showHint} checked={!val.hidden} onCheckedChange={(x) => void save({ hidden: !x })} />
        <Switch label={c.sound} description={c.soundHint} checked={val.sound} disabled={val.hidden} onCheckedChange={(x) => void save({ sound: x })} />
        <Field label={c.reminder} hint={c.reminderHint} id="game-reminder" disabled={val.hidden}>
          <Select
            options={options}
            value={val.reminderHour == null ? "off" : String(val.reminderHour)}
            onValueChange={(v) => void save({ reminderHour: v === "off" ? null : Number(v) })}
          />
        </Field>
        {/* Avi fase 5: push on this device (renders nothing while push is off on the server). */}
        {!val.hidden && <AviPushAsk locale={locale} variant="settings" />}
      </Panel>
    </Section>
  );
}
