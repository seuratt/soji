"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setIntakeSwitch, type IntakeSwitch } from "@/app/admin/app-actions";
import { StatusPill } from "@/components/admin/status-pill";
import { Button } from "@/components/ui/button";

const COPY = {
  support: {
    title: "Novos pedidos de suporte",
    body: "Pedidos novos na App e no formulário público. As conversas existentes continuam a receber respostas.",
    on: "Pedidos abertos", off: "Pedidos suspensos", pause: "Suspender novos pedidos", open: "Reabrir novos pedidos",
  },
  admissions: {
    title: "Novas adesões à App",
    body: "Registo, entrada com Google ou LinkedIn, trials, lista de espera e convites para quem ainda não usa a App. Login e contas existentes não mudam.",
    on: "Adesões abertas", off: "Adesões suspensas", pause: "Suspender novas adesões", open: "Reabrir novas adesões",
  },
} as const;

export function PilotIntakeControl({ which, open }: { which: IntakeSwitch; open: boolean }) {
  const c = COPY[which];
  const router = useRouter();
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  const label = open ? c.pause : c.open;

  function changeIntake() {
    if (running.current) return;
    running.current = true;
    setFailed(false);
    start(async () => {
      try {
        await setIntakeSwitch(which, open ? "pause" : "open");
        router.refresh();
      } catch {
        setFailed(true);
      } finally {
        running.current = false;
      }
    });
  }

  return (
    <div className="grid gap-2 border-b py-3 first:pt-0 last:border-b-0 last:pb-0" aria-busy={pending}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{c.title}</h3>
        <div role="status"><StatusPill tone={open ? "neutral" : "warning"}>{open ? c.on : c.off}</StatusPill></div>
      </div>
      <p className="text-sm text-muted-foreground">{c.body}</p>
      <Button type="button" variant="outline" className="w-fit" onClick={changeIntake} disabled={pending}>{label}</Button>
      {failed && <p role="alert" className="text-sm text-destructive">Não foi possível guardar. Tenta novamente.</p>}
    </div>
  );
}
