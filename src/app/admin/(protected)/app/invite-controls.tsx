"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { retryInvitation, submitInvitation } from "../../invitation-actions";
import { invitationFeedback, type InvitationAdminFeedback } from "@/lib/admin/invitation-feedback";

export function InvitePerson({ back }: { back: string }) {
  const [error, submit, pending] = useActionState(submitInvitation, "" as InvitationAdminFeedback);
  const [draft, setDraft] = useState({ email: "", name: "", locale: "pt" });
  return (
    <Dialog>
      <DialogTrigger asChild><Button>Convidar pessoa</Button></DialogTrigger>
      <DialogContent lang="pt-PT">
        <DialogHeader>
          <DialogTitle>Convidar pessoa</DialogTitle>
          <DialogDescription>Envia um link de utilização única, válido durante sete dias.</DialogDescription>
        </DialogHeader>
        <form action={submit} className="grid gap-4">
          <input type="hidden" name="back" value={back} />
          <div className="grid gap-2">
            <Label htmlFor="invite-email">Email</Label>
            <Input id="invite-email" name="email" type="email" autoComplete="off" maxLength={190} required value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} placeholder="pessoa@example.test" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="invite-name">Nome (opcional)</Label>
            <Input id="invite-name" name="name" maxLength={120} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="Nome da pessoa" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="invite-locale">Idioma</Label>
            <select id="invite-locale" name="locale" value={draft.locale} onChange={e => setDraft({ ...draft, locale: e.target.value })} className="min-h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
              <option value="pt">Português</option>
              <option value="en">Inglês</option>
              <option value="es">Espanhol</option>
            </select>
          </div>
          {error && <p className="text-sm font-medium text-destructive" role="alert">{invitationFeedback[error]}</p>}
          <Button type="submit" className="justify-self-start" disabled={pending}>{pending ? "A enviar…" : "Enviar convite"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ResendInvite({ id, revision }: { id: string; revision: number }) {
  const [error, submit, pending] = useActionState(() => retryInvitation(id, revision), "" as InvitationAdminFeedback);
  return (
    <form action={submit} className="grid w-fit gap-2">
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "A reenviar…" : "Reenviar convite"}</Button>
      {error && <p className="text-sm font-medium text-destructive" role="alert">{invitationFeedback[error]}</p>}
    </form>
  );
}
