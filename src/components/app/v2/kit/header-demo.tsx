"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { BellRing, CalendarDays, Download, MessagesSquare, Pencil, Plus, Upload, Wrench } from "lucide-react";
import { PageHeader } from "../ui/page-header";
import { PageTabs } from "../ui/page-tabs";
import { toast } from "../ui/toast";

/**
 * PageHeader and BackLink for the v2 kit (/app/kit, APP-512): the four shapes the App uses. Below 900 px of App width
 * the actions fold into the ⋯ (primary first), so resize the window to see both.
 */
export function HeaderDemo() {
  const params = useSearchParams();
  const tab = (params.get("htab") as "summary" | "movements" | "platforms" | null) ?? "summary";
  const href = (t: string) => {
    const q = new URLSearchParams(params.toString());
    q.set("htab", t);
    return `?${q.toString()}#cabecalhos`;
  };
  const say = (msg: string) => () => toast(msg);
  // APP-516: a secondary that is a setting (radio group in a menu); hidden below 900 px, the page offers it in Filtros.
  const [alerts, setAlerts] = React.useState("DAILY");
  const ALERTS: Record<string, [string, string]> = { DAILY: ["diários", "Diários · 08:00"], WEEKLY: ["semanais", "Semanais · segunda"], OFF: ["desligados", "Desligados"] };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {/* APP-521: Hoje's greeting (variant="greeting"): display title + state line in body text. */}
      <PageHeader
        variant="greeting"
        title="Bom dia, Ana"
        description={
          <>
            Quinta, 26 de novembro · <b>4 coisas</b> para hoje e <b>2 vagas novas</b> para ti.
          </>
        }
      />
      {/* APP-529: Perfil's header, the 64 px avatar before the name (`leading`), secondary "Editar perfil". */}
      <PageHeader
        leading={<span className="v2-avatar v2-avatar--lg" aria-hidden="true">AM</span>}
        title="Ana Martins"
        description="Avaliadora de respostas de IA · Portugal · PT, EN, FR"
        secondary={{ label: "Editar perfil", icon: <Pencil />, onSelect: say("Abre o editor do perfil") }}
        menuLabel="Mais ações"
        menu={[{ label: "Importar do CV", icon: <Upload />, onSelect: say("Importar do CV") }]}
      />
      <PageHeader
        title="Candidaturas"
        description="Tudo o que guardaste ou a que te candidataste."
        primary={{ label: "Candidatura", icon: <Plus />, onSelect: say("Abre o Registar (APP-513)") }}
        menuLabel="Mais ações"
        menu={[
          { label: "Agenda", icon: <CalendarDays />, onSelect: say("Agenda") },
          { label: "Treino de entrevista", icon: <MessagesSquare />, onSelect: say("Treino de entrevista") },
          { label: "Importar candidaturas", icon: <Upload />, onSelect: say("Importar") },
          { label: "Exportar CSV", icon: <Download />, onSelect: say("Exportar") },
        ]}
      />
      <PageHeader
        title="Dinheiro"
        description="Registo pessoal, não é contabilidade."
        primary={{ label: "Ganho", icon: <Plus />, onSelect: say("Abre o Registar com Ganho"), mobile: "hide" }}
        secondary={{
          // APP-525: a secondary with `items` opens a Menu of destinations (chevron after the label).
          label: "Ferramentas",
          icon: <Wrench />,
          mobile: "hide",
          items: [
            { label: "Cofre de impostos", onSelect: say("Cofre de impostos") },
            { label: "Relatório anual", onSelect: say("Relatório anual") },
            { label: "Calculadora de tarifa", onSelect: say("Calculadora de tarifa") },
          ],
        }}
        menuLabel="Mais ações"
        tabs={
          <PageTabs
            ariaLabel="Secções de Dinheiro"
            value={tab}
            hrefFor={href}
            tabs={[
              { value: "summary", label: "Resumo" },
              { value: "movements", label: "Movimentos" },
              { value: "platforms", label: "Plataformas" },
            ]}
          />
        }
      />
      <PageHeader
        title="Vagas"
        description="Secundário com escolhas (APP-516): abre um menu com uma só opção marcada."
        secondary={{
          label: `Alertas: ${ALERTS[alerts][0]}`,
          icon: <BellRing />,
          mobile: "hide",
          choices: {
            heading: "Alertas de vagas por e-mail",
            value: alerts,
            options: Object.entries(ALERTS).map(([value, [, label]]) => ({ value, label })),
            onChange: (v) => {
              setAlerts(v);
              toast.success("Alertas atualizados");
            },
          },
        }}
      />
      <PageHeader title="Cofre de impostos" description="Até 3 perfis. Não é aconselhamento fiscal." back={{ href: "#cabecalhos", label: "Dinheiro" }} />
      <PageHeader
        title="Vagas"
        description="Escolhe uma vaga, vê se te serve e prepara CV e mensagem com IA."
        primary={{ label: "Preparar com IA", disabled: true, disabledReason: "Usaste as 10 desta semana. Renovam segunda." }}
        menuLabel="Mais ações"
      />
    </div>
  );
}
