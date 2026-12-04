"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Columns3, List as ListIcon, Search } from "lucide-react";
import { Checkbox } from "../ui/checkbox";
import { FileDrop } from "../ui/file-drop";
import { Field, Input, Textarea } from "../ui/field";
import { InfoTip } from "../ui/info-tip";
import { PageTabs } from "../ui/page-tabs";
import { Section } from "../ui/section";
import { Segmented } from "../ui/segmented";
import { Select } from "../ui/select";
import { Combobox } from "../ui/combobox";
import { Switch } from "../ui/switch";
import { ChoiceList } from "../ui/choice-list";

/**
 * Controls for the v2 kit (/app/kit, APP-510) and the screenshot bank: Segmented (normal, sm, block, with icons),
 * PageTabs bound to `?tab=`, Field + Input (hint, error, icon, disabled, forced states, InfoTip after the label), Select (Radix ≥ 560 px, native
 * below), Checkbox (states, label, indeterminate). Same look as the prototype's Vagas, Dinheiro and Registar.
 */
export function ControlsDemo() {
  const params = useSearchParams();
  const tab = (params.get("tab") as "summary" | "movements" | "platforms" | null) ?? "summary";
  const [view, setView] = React.useState("foryou");
  const [kind, setKind] = React.useState("ganho");
  const [layout, setLayout] = React.useState("list");
  const [currency, setCurrency] = React.useState("USD");
  const [alerts, setAlerts] = React.useState<string>("");
  const [a, setA] = React.useState(false);
  const [b, setB] = React.useState(true);
  const [freq, setFreq] = React.useState<string>("");
  const [sent, setSent] = React.useState<string | null>(null);
  const [plat, setPlat] = React.useState("");
  const [job, setJob] = React.useState("");
  const [jobSlug, setJobSlug] = React.useState("");
  const [q, setQ] = React.useState("Mercor");

  const href = (t: string) => {
    const q = new URLSearchParams(params.toString());
    q.set("tab", t);
    return `?${q.toString()}`;
  };

  return (
    <div className="v2-body" style={{ maxWidth: 760 }}>
      <Section title="Segmentado" meta={`vista: ${view} · tipo: ${kind}`}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "flex-start" }}>
          <Segmented
            ariaLabel="Vista"
            value={view}
            onChange={setView}
            options={[
              { value: "foryou", label: "Para ti" },
              { value: "all", label: "Todas" },
              { value: "saved", label: "Guardadas" },
              { value: "prepared", label: "Preparadas" },
            ]}
          />
          <Segmented
            ariaLabel="Vista de candidaturas"
            size="sm"
            value={layout}
            onChange={setLayout}
            options={[
              { value: "list", label: "Lista", icon: <ListIcon aria-hidden="true" /> },
              { value: "board", label: "Quadro", icon: <Columns3 aria-hidden="true" /> },
              { value: "off", label: "Indisponível", disabled: true },
            ]}
          />
          <div style={{ width: "100%", maxWidth: 440 }}>
            <Segmented
              ariaLabel="Tipo de registo"
              block
              value={kind}
              onChange={setKind}
              options={[
                { value: "ganho", label: "Ganho" },
                { value: "horas", label: "Horas" },
                { value: "app", label: "Candidatura" },
                { value: "lembrete", label: "Lembrete" },
              ]}
            />
          </div>
        </div>
      </Section>

      <Section title="Separadores de página" meta={`?tab=${tab}`}>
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
      </Section>

      <Section title="Campos">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", columnGap: 16 }}>
          <Field label="Plataforma" hint="Escreve ou escolhe da lista.">
            <Input placeholder="Ex.: Mercor" />
          </Field>
          <Field label="Procurar" hint="Com × para limpar (onClear, APP-516).">
            <Input icon={<Search />} placeholder="Título ou empresa" role="searchbox" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ("")} clearLabel="Limpar pesquisa" />
          </Field>
          <Field label="Valor" error="Escreve um valor maior do que 0." required>
            <Input inputMode="decimal" defaultValue="0" />
          </Field>
          <Field label="Nota" hint="Textarea (APP-519): a mesma caixa, cresce na vertical.">
            <Textarea placeholder="Falar com a recrutadora na terça." rows={3} />
          </Field>
          <Field label="Data" disabled hint="Definida pela plataforma.">
            <Input defaultValue="26 nov" />
          </Field>
          <Field
            label="Custos mensais"
            info={<InfoTip label="O que é: Custos mensais" text="O que pagas todos os meses para poderes trabalhar: internet, software, coworking, contabilista. Ex.: 100." />}
          >
            <Input inputMode="decimal" defaultValue="100" />
          </Field>
          <Field label="Hover (forçado)">
            <Input force="hover" defaultValue="Mercor" />
          </Field>
          <Field label="Focus (forçado)">
            <Input force="focus" defaultValue="Mercor" />
          </Field>
        </div>
      </Section>

      <Section title="Seleção" meta={`moeda: ${currency} · alertas: ${alerts || "—"}`}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", columnGap: 16 }}>
          <Field label="Moeda">
            <Select
              name="currency"
              value={currency}
              onValueChange={setCurrency}
              options={[
                { value: "EUR", label: "Euro (EUR)" },
                { value: "USD", label: "Dólar (USD)" },
                { value: "GBP", label: "Libra (GBP)" },
                { value: "BRL", label: "Real (BRL)", disabled: true },
              ]}
            />
          </Field>
          <Field label="Alertas de vagas" error={alerts ? undefined : "Escolhe uma frequência."}>
            <Select
              value={alerts}
              onValueChange={setAlerts}
              placeholder="Escolher…"
              options={[
                { value: "daily", label: "Diários · 08:00" },
                { value: "weekly", label: "Semanais · segunda" },
                { value: "off", label: "Desligados" },
              ]}
            />
          </Field>
          <Field label="Período" disabled>
            <Select value="nov" onValueChange={() => {}} options={[{ value: "nov", label: "Novembro 2026" }]} />
          </Field>
        </div>
      </Section>

      <Section title="Combobox" meta={`plataforma: ${plat || "—"} · vaga: ${jobSlug || (job ? "texto livre" : "—")}`}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", columnGap: 16 }}>
          <Field label="Plataforma" hint="Escreve ou escolhe da lista.">
            <Combobox value={plat} onValueChange={setPlat} placeholder="Ex.: Mercor" options={["Appen", "Mercor", "Micro1", "Outlier", "Scale AI", "TELUS Digital", "Welocalize"].map((x) => ({ value: x, label: x }))} />
          </Field>
          <Field label="Vaga" hint="Grupos e descrição; texto livre continua válido.">
            <Combobox
              value={job}
              onValueChange={(v) => { setJob(v); setJobSlug(""); }}
              onSelect={(o) => setJobSlug(o.value)}
              placeholder="Procura nas vagas SOJI"
              emptyText="Não está na SOJI: fica com o título que escreveste."
              options={[
                { value: "qa-sheets", label: "Avaliador de QA de Folhas de Cálculo", description: "Mercor", group: "Vagas SOJI" },
                { value: "red-teamer", label: "AI Safety Red Teamer", description: "Mercor", group: "Vagas SOJI" },
                { value: "tech:red-team-lead", label: "Red Team Lead", description: "Supabase", group: "Tech & Startups" },
              ]}
            />
          </Field>
        </div>
      </Section>

      <Section title="Formulário (validação nativa)" meta={sent ?? "por enviar"}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(`enviado: ${new URLSearchParams(new FormData(e.currentTarget) as unknown as Record<string, string>).toString()}`);
          }}
          style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", columnGap: 16, alignItems: "start" }}
        >
          <Field label="Frequência" required>
            <Select name="freq" value={freq} onValueChange={setFreq} placeholder="Escolher…" options={[{ value: "daily", label: "Diários" }, { value: "weekly", label: "Semanais" }]} />
          </Field>
          <Field label="Nome" required>
            <Input name="nome" />
          </Field>
          <Field label="Termos" required invalidMessage="Aceita os termos para continuar.">
            <Checkbox name="termos" value="sim" label="Aceito" />
          </Field>
          <div><button type="submit" className="v2-btn v2-btn--primary">Enviar</button></div>
        </form>
      </Section>

      <Section title="Caixas de seleção" meta={`a: ${a} · b: ${b}`}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center" }}>
          <Checkbox aria-label="Comparar vaga A" checked={a} onCheckedChange={(v) => setA(v === true)} />
          <Checkbox label="Só as que posso" checked={b} onCheckedChange={(v) => setB(v === true)} />
          <Checkbox label="Algumas" checked="indeterminate" onCheckedChange={() => {}} />
          <Checkbox label="Desligada" disabled />
          <Checkbox label="Desligada marcada" disabled checked />
          <Checkbox aria-label="Hover" force="hover" />
          <Checkbox aria-label="Pressed" force="press" checked />
          <Checkbox aria-label="Focus" force="focus" />
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", marginTop: 16 }}>
          <Checkbox aria-label="Comparar vaga D" unavailableReasonId="kit-check-reason" />
          <span id="kit-check-reason" className="v2-caption">
            Indisponível com motivo (unavailableReasonId): focável, aria-disabled, não muda · 3 de 3 marcadas · desmarca uma para trocar
          </span>
        </div>
      </Section>

      <SwitchDemo />

      <FileDropDemo />
      <ChoiceDemo />
    </div>
  );
}

/** Switch (APP-532): setting rows (label + description), the bare control and its states. */
function SwitchDemo() {
  const [mail, setMail] = React.useState(true);
  const [news, setNews] = React.useState(false);
  return (
    <Section title="Interruptores" meta={`lembretes: ${mail ? "on" : "off"} · novidades: ${news ? "on" : "off"} · Switch · APP-532`}>
      <div style={{ maxWidth: 520 }}>
        <Switch label="Lembretes por e-mail" description="No dia e na véspera de cada lembrete." checked={mail} onCheckedChange={setMail} />
        <Switch label="Novidades da SOJI" checked={news} onCheckedChange={setNews} />
        <Switch label="Vagas para ti à segunda" unavailableReason="Faz parte do Pro." checked={false} />
        <Switch label="Desligado sem motivo" disabled checked />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center", marginTop: 16 }}>
        <Switch aria-label="Hover" force="hover" />
        <Switch aria-label="Pressed" force="press" checked />
        <Switch aria-label="Focus" force="focus" />
      </div>
    </Section>
  );
}

/** FileDrop (APP-520): rest, chosen and error, side by side. */
function FileDropDemo() {
  const [name, setName] = React.useState<string | null>(null);
  const [err, setErr] = React.useState<string | null>(null);
  return (
    <Section title="Largar ficheiro" meta="FileDrop · APP-520">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, alignItems: "start" }}>
        <FileDrop
          label="Escolher ficheiro CSV"
          hint="ou arrasta-o para aqui · .csv até 2 MB"
          accept=".csv,text/csv"
          extensions={[".csv"]}
          maxBytes={2_000_000}
          fileName={name}
          error={err}
          onFile={(f) => {
            setErr(null);
            setName(f.name);
          }}
          onError={(why) => {
            setName(null);
            setErr(why === "size" ? "Este ficheiro tem mais de 2 MB." : "Escolhe um ficheiro .csv.");
          }}
        />
        <FileDrop label="Escolher ficheiro CSV" hint=".csv até 2 MB" fileName="candidaturas-huntr.csv" onFile={() => {}} />
        <FileDrop label="Escolher ficheiro CSV" hint=".csv até 2 MB" error="Escolhe um ficheiro .csv." onFile={() => {}} />
      </div>
    </Section>
  );
}

/** ChoiceList (APP-533): multi with a limit (visible reason) and single (radio, arrows). */
function ChoiceDemo() {
  const [roles, setRoles] = React.useState<string[]>(["eval", "rlhf"]);
  const [pace, setPace] = React.useState("part");
  const [sectors, setSectors] = React.useState<string[]>(["ai"]);
  const [cv, setCv] = React.useState("existing");
  const opts = [
    { value: "eval", label: "Avaliação de IA" },
    { value: "rlhf", label: "RLHF: ranking e avaliação" },
    { value: "anno", label: "Anotação de dados" },
    { value: "trans", label: "Tradução e localização" },
  ];
  return (
    <Section title="Escolhas" meta={`tipos: ${roles.join(", ") || "—"} · ritmo: ${pace} · ChoiceList · APP-533`}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, alignItems: "start" }}>
        <ChoiceList type="multi" label="Tipos de trabalho" options={opts} value={roles} onChange={setRoles} max={2} maxReason="Escolheste 2. Tira uma para escolher outra." />
        <ChoiceList
          type="single"
          label="Ritmo"
          options={[
            { value: "part", label: "Part-time", description: "Até 20 h por semana" },
            { value: "full", label: "Tempo inteiro", description: "30 h ou mais" },
          ]}
          value={pace}
          onChange={setPace}
        />
      </div>
      <p className="v2-meta" style={{ marginTop: 16 }}>density=&quot;compact&quot; · APP-546</p>
      <ChoiceList
        type="multi"
        density="compact"
        label="Setores de que gosto"
        options={["IA", "Tecnologia", "Saúde", "Educação", "Jogos", "Cripto"].map((x) => ({ value: x.toLowerCase(), label: x }))}
        value={sectors}
        onChange={setSectors}
      />
      <p className="v2-meta" style={{ marginTop: 16 }}>disabledReason · APP-552 (opção indisponível, focável, com o motivo visível)</p>
      <ChoiceList
        type="single"
        label="Com que CV te candidatas?"
        options={[
          { value: "ai", label: "CV personalizado para esta vaga", description: "A IA ajusta o teu CV e escreve uma mensagem.", disabledReason: "Com o Pro · 7 dias grátis, sem cartão" },
          { value: "existing", label: "Um CV que já tens", description: "Sem IA. Escolhes o CV e vais ao anúncio." },
        ]}
        value={cv}
        onChange={setCv}
      />
    </Section>
  );
}
