"use client";

import * as React from "react";
import { Section } from "../ui/section";
import { LeagueTable } from "../ui/league-table";
import { InviteLink } from "../ui/invite-link";
import { toast } from "../ui/toast";

/** APP-554 phase 2 · league table and invite link for the v2 kit (/app/kit#progresso). Example values only. */
export function Game2Demo() {
  return (
    <div className="v2-body" style={{ maxWidth: 760 }}>
      <Section title="Liga" meta="LeagueTable">
        <LeagueTable
          caption="Liga desta semana, por XP de qualidade"
          cols={{ rank: "Posição", who: "Pessoa", xp: "XP de qualidade" }}
          meLabel="Tu"
          pausedLabel="Em pausa"
          rows={[
            { key: "1", place: "1.º", pseudonym: "Farol 42", avatar: "chama", xp: "180", me: false, paused: false },
            { key: "2", place: "2.º", pseudonym: "Cometa 17", avatar: "celebrar", xp: "125", me: true, paused: false },
            { key: "3", place: "3.º", pseudonym: "Bússola 88", avatar: "pensar", xp: "90", me: false, paused: false },
            { key: "4", place: "", pseudonym: "Nuvem 23", avatar: "lembrar", xp: "0", me: false, paused: true },
          ]}
        />
      </Section>
      <Section title="Convite" meta="InviteLink">
        <InviteLink url="https://hiring.sojistudio.com/app/register?ref=ABCD2345" label="O teu link de convite" copyLabel="Copiar link" onCopy={() => toast.success("Link copiado.")} />
      </Section>
    </div>
  );
}
