"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setSupportPilotIntake } from "@/app/admin/app-actions";
import { StatusPill } from "@/components/admin/status-pill";
import { Button } from "@/components/ui/button";

export function PilotIntakeControl({ open }: { open: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  const label = open ? "Suspender entrada do piloto" : "Reabrir entrada do piloto";

  function changeIntake() {
    if (running.current) return;
    running.current = true;
    setFailed(false);
    start(async () => {
      try {
        await setSupportPilotIntake(open ? "pause" : "open");
        router.refresh();
      } catch {
        setFailed(true);
      } finally {
        running.current = false;
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3" aria-busy={pending}>
      <div role="status"><StatusPill tone={open ? "neutral" : "warning"}>{open ? "Entrada aberta" : "Entrada suspensa"}</StatusPill></div>
      <Button type="button" variant="outline" onClick={changeIntake} disabled={pending}>{label}</Button>
      {failed && <p role="alert" className="text-sm text-destructive">Não foi possível alterar a entrada do piloto. Tenta novamente.</p>}
    </div>
  );
}
