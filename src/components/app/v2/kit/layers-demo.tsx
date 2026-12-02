"use client";

import * as React from "react";
import { Bookmark, Copy, ExternalLink, Pencil, ShieldCheck, Trash2, Ellipsis, Sun, Search, Banknote, Clock, Settings } from "lucide-react";
import { Button } from "../ui/button";
import { Section } from "../ui/section";
import { FilterChips, FilterOption, FilterSection, FilterSubhead } from "../ui/filter-panel";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "../ui/sheet";
import { Field, Input } from "../ui/field";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "../ui/dialog";
import { AlertDialog } from "../ui/alert-dialog";
import { Menu, MenuCheckboxItem, MenuContent, MenuItem, MenuLabel, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from "../ui/menu";
import { toast } from "../ui/toast";
import { CommandDialog, commandMatches, type CommandGroup } from "../ui/command-dialog";
import { FloatingBar } from "../ui/floating-bar";
import { Tip } from "../ui/tip";
import { playCelebration } from "../ui/celebrate";
import { useUndoable } from "../hooks/use-undoable";
import { useUrlLayer } from "../hooks/use-url-layer";

/**
 * Layers for the v2 kit (/app/kit, APP-510) and the screenshot bank: Sheet (button and URL `?panel=`), Dialog (normal
 * and wide), Menu (items, danger, label, checkbox, radio), toasts (plain, success, error, with Desfazer through
 * useUndoable, a failing action) and the AlertDialog. Counters let tests check what ran.
 */
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function LayersDemo() {
  const panel = useUrlLayer("panel");
  const run = useUndoable();
  const [log, setLog] = React.useState<string[]>([]);
  const add = (s: string) => setLog((l) => [...l, s]);
  const [alerts, setAlerts] = React.useState("daily");
  const [onlyMine, setOnlyMine] = React.useState(true);
  const [rows, setRows] = React.useState(["A", "B", "C"]);

  return (
    <div data-demo="layers">
      <Section title="Painel (Sheet)" meta={<span data-testid="layers-log">{log.join(" · ") || "—"}</span>}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="secondary" data-testid="open-sheet">Abrir painel</Button>
            </SheetTrigger>
            <SheetContent aria-describedby={undefined}>
              <SheetHeader>
                <SheetTitle>Avaliador de QA de Folhas de Cálculo</SheetTitle>
                <SheetDescription>Mercor · Remoto · Mundo · há 2 dias</SheetDescription>
              </SheetHeader>
              <SheetBody>
                <p className="v2-body" style={{ color: "var(--v2-fg-2)", marginTop: 0 }}>
                  A Mercor procura especialistas para rever e avaliar respostas geradas por IA quanto a precisão, clareza e rigor técnico.
                </p>
                {Array.from({ length: 14 }, (_, i) => (
                  <p key={i} className="v2-body" style={{ color: "var(--v2-fg-2)" }}>Parágrafo {i + 1} da descrição, para o corpo fazer scroll.</p>
                ))}
              </SheetBody>
              <SheetFooter>
                <Button size="lg" block onClick={() => add("prep")}>Preparar CV e mensagem com IA</Button>
                <div style={{ display: "flex", gap: 8 }}>
                  <Button
                    variant="secondary"
                    style={{ flex: 1 }}
                    data-testid="sheet-toast"
                    onClick={() => run({ do: () => add("save"), undo: () => add("unsave"), message: "Guardada em Candidaturas" })}
                  >
                    <Bookmark aria-hidden="true" />Guardar
                  </Button>
                  <Button variant="secondary" style={{ flex: 1 }}><ExternalLink aria-hidden="true" />Anúncio</Button>
                </div>
              </SheetFooter>
            </SheetContent>
          </Sheet>

          <Button variant="secondary" data-testid="open-url-sheet" onClick={() => panel.open("demo")}>Abrir por URL (?panel=demo)</Button>
          <Sheet open={panel.isOpen} onOpenChange={panel.onOpenChange}>
            <SheetContent aria-describedby={undefined}>
              <SheetHeader>
                <SheetTitle>Painel pelo URL · {panel.value}</SheetTitle>
              </SheetHeader>
              <SheetBody>
                <p className="v2-body" style={{ marginTop: 0 }}>O botão voltar do browser fecha este painel.</p>
              </SheetBody>
              <SheetFooter>
                <Button variant="secondary" block onClick={panel.close}>Fechar</Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>
      </Section>

      <FilterPanelDemo />

      <Section title="Diálogo">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary">Um só campo (initialFocus)</Button>
            </DialogTrigger>
            <DialogContent initialFocus="field" aria-describedby={undefined}>
              <DialogHeader>
                <DialogTitle>Meta de novembro</DialogTitle>
              </DialogHeader>
              <Field label="Valor (EUR)">
                <Input name="amount" inputMode="decimal" defaultValue="2 000" data-v2-autofocus />
              </Field>
              <DialogFooter>
                <DialogClose asChild>
                  <Button block size="lg">Guardar meta</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary" data-testid="open-dialog">Abrir diálogo</Button>
            </DialogTrigger>
            <DialogContent aria-describedby={undefined}>
              <DialogHeader>
                <DialogTitle>Registar</DialogTitle>
              </DialogHeader>
              <p className="v2-body" style={{ margin: 0, color: "var(--v2-fg-2)" }}>Formulário do APP-513.</p>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">Cancelar</Button>
                </DialogClose>
                <DialogClose asChild>
                  <Button onClick={() => add("saved")}>Guardar</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="secondary" data-testid="open-dialog-wide">Diálogo largo</Button>
            </DialogTrigger>
            <DialogContent wide>
              <DialogHeader>
                <DialogTitle>Comparar 3 vagas</DialogTitle>
                <DialogDescription>Tabela do APP-518.</DialogDescription>
              </DialogHeader>
              <div style={{ height: 160, borderRadius: 14, background: "var(--v2-surface-2)" }} />
            </DialogContent>
          </Dialog>
        </div>
      </Section>

      <Section title="Menu" meta={`alertas: ${alerts} · só as minhas: ${onlyMine ? "sim" : "não"}`}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <Menu>
            <MenuTrigger asChild>
              <Button variant="icon" aria-label="Mais ações" data-testid="open-menu"><Ellipsis aria-hidden="true" /></Button>
            </MenuTrigger>
            <MenuContent>
              <MenuItem icon={<Pencil />} onSelect={() => add("edit")}>Editar</MenuItem>
              <MenuItem icon={<Copy />} onSelect={() => add("dup")}>Duplicar</MenuItem>
              <MenuItem icon={<ShieldCheck />} disabled>Indisponível</MenuItem>
              <MenuSeparator />
              <MenuItem icon={<Trash2 />} danger onSelect={() => add("delete")}>Apagar</MenuItem>
            </MenuContent>
          </Menu>
          <Menu>
            <MenuTrigger asChild>
              <Button variant="secondary" data-testid="open-filter-menu">Filtros</Button>
            </MenuTrigger>
            <MenuContent>
              <MenuLabel>Filtros</MenuLabel>
              <MenuCheckboxItem checked={onlyMine} onCheckedChange={(v) => setOnlyMine(v === true)} onSelect={(e) => e.preventDefault()}>Só as que posso</MenuCheckboxItem>
              <MenuSeparator />
              <MenuLabel>Alertas de vagas por email</MenuLabel>
              <MenuRadioGroup value={alerts} onValueChange={setAlerts}>
                <MenuRadioItem value="daily">Diários · 08:00</MenuRadioItem>
                <MenuRadioItem value="weekly">Semanais · segunda</MenuRadioItem>
                <MenuRadioItem value="off">Desligados</MenuRadioItem>
              </MenuRadioGroup>
            </MenuContent>
          </Menu>
        </div>
      </Section>

      <CommandDemo onRun={add} />

      <Section title="Avisos (toast)">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <Button variant="secondary" data-testid="toast-plain" onClick={() => toast("Guardada em Candidaturas")}>Simples</Button>
          <Button variant="secondary" data-testid="toast-success" onClick={() => toast.success("Ganho registado")}>Sucesso</Button>
          <Button variant="secondary" data-testid="toast-error" onClick={() => toast.error("Não foi possível guardar.")}>Erro</Button>
          <Button
            variant="secondary"
            data-testid="toast-undo"
            onClick={() =>
              run({
                do: async () => { await wait(150); add("do"); },
                undo: async () => { await wait(150); add("undo"); },
                message: "Movimento apagado",
              })
            }
          >
            Apagar com Desfazer
          </Button>
          <Button
            variant="secondary"
            data-testid="toast-fail"
            onClick={() =>
              run({
                do: async () => { await wait(150); add("fail"); throw new Error("x"); },
                undo: async () => undefined,
                message: "Nunca aparece",
              })
            }
          >
            Ação que falha
          </Button>
        </div>
      </Section>

      <Section title="Foco depois de apagar">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {rows.map((r, i) => (
            <Button
              key={r}
              variant="secondary"
              data-row={r}
              data-testid={`del-${r}`}
              onClick={() =>
                run({
                  do: () => setRows((x) => x.filter((y) => y !== r)),
                  undo: () => setRows((x) => (x.includes(r) ? x : [...x, r].sort())),
                  message: `Linha ${r} apagada`,
                  // A: no target (falls back to the page main); B and C: the next or previous row.
                  focusAfter: r === "A" ? undefined : () => document.querySelector<HTMLElement>(`[data-row="${rows[i + 1] ?? rows[i - 1]}"]`),
                })
              }
            >
              Apagar {r}
            </Button>
          ))}
        </div>
      </Section>

      <Section title="Confirmação (AlertDialog)">
        <AlertDialog
          trigger={<Button variant="danger" data-testid="open-alert">Apagar CV</Button>}
          title="Apagar “CV base”?"
          description="Está ligado a 1 candidatura, que fica sem CV. Não dá para desfazer."
          confirmLabel="Apagar CV"
          onConfirm={async () => { await wait(400); add("cv-deleted"); }}
        />
      </Section>

      <TipDemo />
      <CelebrateDemo />

      <FloatingBarDemo />
    </div>
  );
}

/** Tip (APP-536): a first-visit tip beside one control; in the App it opens once per account (useTipProps). */
function TipDemo() {
  const [open, setOpen] = React.useState(true);
  return (
    <Section title="Dica de primeira visita (Tip)" meta={open ? "aberta" : "fechada"}>
      <div style={{ display: "flex", gap: 12, alignItems: "center", paddingBottom: open ? 96 : 0 }}>
        <Tip open={open} onClose={() => setOpen(false)} text="Marca até 3 vagas para as comparar lado a lado." closeLabel="Percebi" side="bottom" align="start">
          <Button variant="secondary">Comparar</Button>
        </Tip>
        {!open && (
          <Button variant="ghost" onClick={() => setOpen(true)}>
            Mostrar outra vez
          </Button>
        )}
      </div>
    </Section>
  );
}

/** Celebrate (APP-535): confetti + toast. In the App the server decides when (claimCelebration); here it plays on demand. */
function CelebrateDemo() {
  return (
    <Section title="Celebração" meta="só com movimento; com reduzir movimento fica só o aviso">
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <Button variant="secondary" onClick={() => playCelebration("Oferta da Mercor! Parabéns, Ana.")}>
          Testar celebração
        </Button>
      </div>
    </Section>
  );
}

/** FloatingBar (APP-518): sticky at the end of its container, inverted; open with 1–3 picks. */
function FloatingBarDemo() {
  const [n, setN] = React.useState(2);
  return (
    <Section title="Barra flutuante (FloatingBar)" meta={`${n} escolhidas`}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <Button variant="secondary" size="sm" data-testid="fbar-add" onClick={() => setN((v) => Math.min(3, v + 1))}>Escolher mais</Button>
          <Button variant="ghost" size="sm" onClick={() => setN(0)}>Fechar barra</Button>
        </div>
        <FloatingBar open={n > 0} label="Exemplo de seleção">
          <span className="num" aria-live="polite" style={{ padding: "0 4px" }}>{n} de 3 selecionadas</span>
          <Button variant="ghost" size="sm" onClick={() => setN(0)}>Limpar</Button>
          <Button variant="secondary" size="sm" disabledReason={n < 2 ? "Marca pelo menos 2" : undefined} reasonPlacement="tooltip">Comparar</Button>
        </FloatingBar>
      </div>
    </Section>
  );
}

/** CommandDialog (APP-514): the same component as the ⌘K of the shell, with sample groups. */
function CommandDemo({ onRun }: { onRun: (s: string) => void }) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const item = (id: string, label: string, icon: React.ReactNode, extra: { description?: string; keywords?: string; disabled?: boolean } = {}) => ({ id, label, icon, ...extra, onSelect: () => onRun(`cmd:${id}`) });
  const base: CommandGroup[] = [
    { id: "go", label: "Ir para", items: [item("today", "Hoje", <Sun />), item("jobs", "Vagas", <Search />)] },
    { id: "act", label: "Ações", items: [item("earning", "Registar ganho", <Banknote />, { keywords: "pagamento" }), item("hours", "Registar horas", <Clock />), item("off", "Ação indisponível", <Clock />, { disabled: true })] },
    { id: "tools", label: "Ferramentas", items: [item("settings", "Definições", <Settings />, { description: "Conta, notificações e dados" })] },
  ];
  return (
    <Section title="Comandos (CommandDialog)" meta="⌘K do shell">
      <Button variant="secondary" data-testid="open-command" onClick={() => setOpen(true)}>Abrir comandos</Button>
      <CommandDialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) setQ("");
        }}
        title="Pesquisa"
        placeholder="Procurar páginas e ações…"
        query={q}
        onQueryChange={setQ}
        groups={commandMatches(base, q)}
        emptyText="Sem resultados."
      />
    </Section>
  );
}

/** APP-553 · Filter panel parts: sections with options and counts in a Sheet, and the active filter chips. */
function FilterPanelDemo() {
  const [on, setOn] = React.useState<Record<string, boolean>>({ PT: true, hybrid: true });
  const set = (k: string) => (v: boolean) => setOn((o) => ({ ...o, [k]: v }));
  const chips = Object.entries(on).filter(([, v]) => v).map(([k]) => ({ key: k, label: k === "PT" ? "Portugal" : k === "DE" ? "Alemanha" : k === "US" ? "Estados Unidos" : k === "hybrid" ? "Híbrido" : "Presencial" }));
  return (
    <Section title="Painel de filtros (APP-553)">
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <FilterChips items={chips} onRemove={(k) => set(k)(false)} onClear={() => setOn({})} ariaLabel="Filtros ativos" removeLabel={(l) => `Tirar o filtro ${l}`} clearLabel="Limpar filtros" />
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="secondary" data-testid="open-filters">Abrir filtros</Button>
          </SheetTrigger>
          <SheetContent aria-describedby={undefined}>
            <SheetHeader>
              <SheetTitle>Filtros</SheetTitle>
            </SheetHeader>
            <SheetBody>
              <FilterSection title="País" active={["PT", "DE", "US"].filter((k) => on[k]).length}>
                <FilterSubhead>Sem visto para ti</FilterSubhead>
                <FilterOption label="Portugal" count="1 204" checked={!!on.PT} onCheckedChange={set("PT")} />
                <FilterOption label="Alemanha" count="3 980" hint="12 patrocinam" checked={!!on.DE} onCheckedChange={set("DE")} />
                <FilterSubhead>Precisas de visto</FilterSubhead>
                <FilterOption label="Estados Unidos" count="52 310" hint="96 patrocinam" checked={!!on.US} onCheckedChange={set("US")} />
              </FilterSection>
              <FilterSection title="Modalidade" active={["hybrid", "onsite"].filter((k) => on[k]).length}>
                <FilterOption label="Híbrido" count="12 004" checked={!!on.hybrid} onCheckedChange={set("hybrid")} />
                <FilterOption label="Presencial" count={0} checked={!!on.onsite} onCheckedChange={set("onsite")} />
              </FilterSection>
              <FilterSection title="Nível" defaultOpen={false}>
                <FilterOption label="Sénior" count="430" checked={false} onCheckedChange={() => {}} />
              </FilterSection>
            </SheetBody>
            <SheetFooter>
              <Button block>Ver 1 204 vagas</Button>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </div>
    </Section>
  );
}
