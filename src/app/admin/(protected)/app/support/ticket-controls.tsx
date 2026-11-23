"use client";

import { useId, useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { applySupportCommand } from "@/app/admin/support-actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { label, priorities, reopenReasons, resolveReasons } from "@/lib/admin/support-inbox-config";

type Intent = { action: string } & Record<string, string | boolean>;
type Operator = { id: string; label: string };
const errors = {
  CONFLICT: "O pedido foi atualizado entretanto. Revê a conversa e tenta novamente.",
  RESOLVED: "Este pedido está resolvido. Reabre-o antes de responder.",
  INVALID_ASSIGNEE: "Esta pessoa já não tem acesso ao suporte. Escolhe outro responsável.",
  INTAKE_PAUSED: "A entrada do piloto está suspensa.",
  INVALID: "Confirma os campos e tenta novamente.",
  NOT_FOUND: "Este pedido já não está disponível.",
  SIGNED_OUT: "A sessão terminou. Volta a iniciar sessão.",
  FAILED: "Não foi possível guardar. Tenta novamente.",
} as const;

function useTicketCommand(ticketId: string, version: number) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const running = useRef(false);
  const attempts = useRef(new Map<string, { payload: string; key: string }>());

  function submit(intent: Intent, done: () => void, status: string) {
    if (running.current) return;
    running.current = true;
    setError("");
    setFeedback("");
    const payload = JSON.stringify(intent);
    const previous = attempts.current.get(intent.action);
    const requestKey = previous?.payload === payload ? previous.key : crypto.randomUUID();
    attempts.current.set(intent.action, { payload, key: requestKey });
    start(async () => {
      try {
        const result = await applySupportCommand(ticketId, { ...intent, requestKey, expectedVersion: version });
        if (!result.ok) {
          setError(errors[result.code]);
          if (result.code === "CONFLICT" || result.code === "RESOLVED" || result.code === "INVALID_ASSIGNEE") router.refresh();
          return;
        }
        attempts.current.delete(intent.action);
        done();
        setFeedback(status);
        router.refresh();
      } catch {
        setError(errors.FAILED);
      } finally {
        running.current = false;
      }
    });
  }

  return { submit, pending, error, feedback, resetError: () => setError("") };
}

export function SupportComposer({ ticketId, version, resolved }: { ticketId: string; version: number; resolved: boolean }) {
  const inputId = useId();
  const [mode, setMode] = useState<"reply" | "note">("reply");
  const [drafts, setDrafts] = useState({ reply: "", note: "" });
  const send = useTicketCommand(ticketId, version);
  const selected = resolved ? "note" : mode;
  const note = selected === "note";
  const draft = drafts[selected];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim()) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const intent: Intent = note ? { action: "NOTE", body: draft } : {
      action: "REPLY", body: draft, waitForCustomer: submitter?.value === "wait",
    };
    send.submit(intent, () => setDrafts((current) => ({ ...current, [selected]: "" })), note ? "Nota guardada." : "Resposta enviada.");
  }

  return (
    <form onSubmit={handleSubmit} aria-busy={send.pending} className="grid gap-3 border-t px-4 py-4">
      <div role="group" aria-label="Tipo de mensagem" className="flex w-fit flex-wrap gap-1 rounded-lg bg-muted p-1">
        <Button type="button" size="sm" variant={!note ? "secondary" : "ghost"} aria-pressed={!note}
          className={!note ? "bg-background shadow-xs" : undefined}
          disabled={resolved || send.pending} onClick={() => { setMode("reply"); send.resetError(); }}>Responder</Button>
        <Button type="button" size="sm" variant={note ? "secondary" : "ghost"} aria-pressed={note}
          className={note ? "bg-background shadow-xs" : undefined}
          disabled={send.pending} onClick={() => { setMode("note"); send.resetError(); }}>Nota interna</Button>
      </div>
      {resolved && <p className="text-sm text-muted-foreground">Reabre o pedido para enviar uma resposta.</p>}
      <Label htmlFor={inputId}>{note ? "Escrever nota interna" : "Escrever resposta"}</Label>
      <Textarea id={inputId} placeholder={note ? "Escreve uma nota para a equipa…" : "Escreve uma resposta…"}
        className={note ? "max-h-48 min-h-24 bg-warning/5" : "max-h-48 min-h-24"} value={draft}
        aria-describedby={`${inputId}-visibility`} onChange={(event) => setDrafts((current) => ({ ...current, [selected]: event.target.value }))}
        required maxLength={5000} disabled={send.pending} />
      {send.error && <p role="alert" className="text-sm text-destructive">{send.error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={`${inputId}-visibility`} className="text-xs text-muted-foreground">{note ? "Visível só para a equipa" : "Visível para o titular"}</span>
        <Button type="submit" disabled={send.pending || !draft.trim()}>{note ? "Guardar nota" : "Enviar resposta"}</Button>
      </div>
      {!note && <Button type="submit" value="wait" variant="outline" className="w-fit whitespace-normal"
        disabled={send.pending || !draft.trim()}>Enviar e aguardar cliente</Button>}
      <p role="status" className="text-xs text-muted-foreground empty:hidden">{send.feedback}</p>
    </form>
  );
}

const operationLabels = {
  ASSIGN: "Atribuir responsável", ESCALATE: "Escalar para a equipa", SET_PRIORITY: "Alterar prioridade",
  RESOLVE: "Resolver pedido", REOPEN: "Reabrir pedido",
} as const;
type Operation = keyof typeof operationLabels;

export function SupportTicketActions({ ticketId, version, resolved, assignee, priority, currentOperatorId, operators }: {
  ticketId: string;
  version: number;
  resolved: boolean;
  assignee: { id: string; label: string } | null;
  priority: string;
  currentOperatorId: string;
  operators: Operator[];
}) {
  const controlId = useId();
  const [dialog, setDialog] = useState<Operation | null>(null);
  const [value, setValue] = useState("");
  const [handoff, setHandoff] = useState("");
  const trigger = useRef<HTMLButtonElement | null>(null);
  const send = useTicketCommand(ticketId, version);

  function open(action: Operation, button: HTMLButtonElement) {
    trigger.current = button;
    send.resetError();
    setValue(action === "SET_PRIORITY" ? priority : action === "ASSIGN" ? assignee?.id ?? "" : "");
    setHandoff("");
    setDialog(action);
  }

  const choices = dialog === "ASSIGN" || dialog === "ESCALATE"
    ? Object.fromEntries(operators.map((person) => [person.id, person.id === currentOperatorId ? `${person.label} (eu)` : person.label]))
    : dialog === "SET_PRIORITY" ? priorities : dialog === "RESOLVE" ? resolveReasons : reopenReasons;
  const field = dialog === "ASSIGN" || dialog === "ESCALATE" ? "Responsável" : dialog === "SET_PRIORITY" ? "Prioridade" : "Motivo";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!dialog || !Object.hasOwn(choices, value)) return;
    const intent: Intent = { action: dialog };
    if (dialog === "ASSIGN" || dialog === "ESCALATE") intent.assigneeId = value;
    if (dialog === "ESCALATE") intent.body = handoff;
    if (dialog === "SET_PRIORITY") intent.priority = value;
    if (dialog === "RESOLVE" || dialog === "REOPEN") intent.reason = value;
    send.submit(intent, () => setDialog(null), "Pedido atualizado.");
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {resolved
          ? <Button type="button" size="sm" variant="outline" onClick={(event) => open("REOPEN", event.currentTarget)}>Reabrir</Button>
          : <>
            <Button type="button" size="sm" variant="outline" className="max-w-full whitespace-normal" onClick={(event) => open("ASSIGN", event.currentTarget)}>
              {assignee ? `Responsável · ${assignee.label}` : "Atribuir"}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={(event) => open("SET_PRIORITY", event.currentTarget)}>Prioridade · {label(priorities, priority)}</Button>
            <Button type="button" size="sm" variant="outline" onClick={(event) => open("ESCALATE", event.currentTarget)}>Escalar</Button>
            <Button type="button" size="sm" variant="outline" onClick={(event) => open("RESOLVE", event.currentTarget)}>Resolver</Button>
          </>}
      </div>
      <p role="status" className="text-xs text-muted-foreground empty:hidden">{send.feedback}</p>
      <Dialog open={!!dialog} onOpenChange={(open) => { if (!open && !send.pending) setDialog(null); }}>
        <DialogContent onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (trigger.current?.isConnected) trigger.current.focus();
          else document.getElementById("support-ticket-title")?.focus();
        }}>
          <DialogHeader>
            <DialogTitle>{dialog && operationLabels[dialog]}</DialogTitle>
            <DialogDescription>A alteração fica registada no histórico do pedido.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="grid gap-4" aria-busy={send.pending}>
            <div className="grid gap-2">
              <Label htmlFor={controlId}>{field}</Label>
              <Select value={Object.hasOwn(choices, value) ? value : ""} onValueChange={setValue} disabled={send.pending}>
                <SelectTrigger id={controlId} className="w-full"><SelectValue placeholder={`Escolhe: ${field.toLowerCase()}`} /></SelectTrigger>
                <SelectContent>{Object.entries(choices).map(([id, text]) => <SelectItem key={id} value={id}>{text}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {dialog === "ESCALATE" && <div className="grid gap-2">
              <Label htmlFor={`${controlId}-note`}>Nota interna de contexto</Label>
              <Textarea id={`${controlId}-note`} value={handoff} onChange={(event) => setHandoff(event.target.value)} required maxLength={5000} disabled={send.pending} />
            </div>}
            {send.error && <p role="alert" className="text-sm text-destructive">{send.error}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={send.pending} onClick={() => setDialog(null)}>Cancelar</Button>
              <Button type="submit" disabled={send.pending || !Object.hasOwn(choices, value) || (dialog === "ESCALATE" && !handoff.trim())}>Confirmar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
