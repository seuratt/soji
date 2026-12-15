# Biblioteca SOJI App · referência obrigatória

**Estado:** em vigor desde 26/11/2026, decidido pelo Pedro.
**Aplica-se a:** tudo o que se constrói ou muda na SOJI App (`/[locale]/app`): funcionalidades novas, melhorias, correções visuais e ecrãs novos. Não se aplica ao site público nem ao `/admin`.
**Código:**
- componentes em `src/components/app/v2/ui/`, hooks em `src/components/app/v2/hooks/`;
- tokens em `src/app/(app)/app-v2.css`, formatos em `src/lib/app/format.ts`.

**Catálogo vivo:** `/app/kit` em `npm run dev`. Cada secção do kit tem a ligação para a secção deste documento.

> **Regra única:** um ecrã da App usa só componentes desta biblioteca, tokens `--v2-*` e os formatos de `format.ts`. Se nenhum componente servir, não se improvisa no ecrã: acrescenta-se um componente à biblioteca (§8). O teste `src/lib/app/v2-library-guard.test.ts` falha quando esta regra é quebrada.

## Índice

1. [Princípios](#principios)
2. [Uma só interface (v2)](#ativar)
3. [Tokens](#tokens)
4. [Tipografia e classes de texto](#tipografia)
5. [Componentes](#componentes)
   - [Ações: Button](#button)
   - [Cabeçalho de página: PageHeader, BackLink](#page-header)
   - [Estrutura: Section, List, Panel, Row, RowIcon, RowControl, StatStrip, Chip, EligibilityIcon, FitScore, MatchLevel, PriceTag, CountFilters, StatusDot, RowGroup](#estrutura)
   - [Controlos: Segmented, PageTabs, Field, Input, Textarea, Select, Combobox, Checkbox, Switch, FileDrop, ChoiceList](#controlos)
   - [Camadas: Sheet, Dialog, AlertDialog, Menu, CommandDialog, Toast](#camadas)
   - [Vazios e carregamento: EmptyState, Illustration, Skeleton, RowSkeleton, LoadingStatus](#vazios)
   - [Progresso (gamificação): Mascot, StreakFlame, MissionCard, JourneyPath, StreakCalendar, LevelMeter, LeagueTable, InviteLink](#progresso)
   - [IA no CV: AiChangeList, GapCard, AiCostConfirm, FlagNote](#ia-no-cv)
   - [Internos](#internos)
6. [Hooks](#hooks)
7. [Padrões de ecrã](#padroes)
8. [Acrescentar um componente](#novo-componente)
9. [Textos, línguas e formatos](#textos)
10. [Regras automáticas (guard)](#guard)
11. [Checklist de entrega](#checklist)
12. [Decisões já tomadas (não reabrir sem motivo)](#decisoes)

---

<a id="principios"></a>
## 1. Princípios

1. **Uma só moldura.** A página é o fundo. As secções separam-se por título e espaço. Só existem duas molduras: `List` (grupo de linhas clicáveis) e `Panel` (bloco de leitura), e nunca uma dentro da outra. Não há cartões dentro de cartões.
2. **Um primário por ecrã.** Um só botão índigo cheio por vista; o resto é secundário, ghost, link ou fica no menu ⋯.
3. **Desfazer em vez de confirmar.** Apagar ou mudar de estado faz-se logo e mostra um aviso com **Desfazer** (`useUndoable`). Pedem diálogo só três perdas: apagar um CV inteiro, apagar a conta e cancelar a subscrição (`AlertDialog`). Um formulário longo com alterações por guardar pergunta antes de fechar ("Sair sem guardar?", editor do Perfil, decisão do Lead APP-529).
4. **Mobile-first.** Desenha-se para 390 px primeiro. O desktop adapta-se a partir de 900 px.
5. **Estados completos.** Tudo o que se clica tem hover, pressionado, foco visível, desligado com motivo e, quando é assíncrono, estado de carregamento.
6. **Cor com significado.** O índigo só marca a ação principal, o item ativo e as ligações. Verde, amarelo e vermelho mostram estados e vêm sempre acompanhados de texto.
7. **Motion subtil e funcional.** Só animam `transform` e `opacity`, sempre com os tokens. Com reduzir movimento, tudo fica parado.
8. **Acessível por omissão.** Contraste ≥ 4,5:1 no texto e ≥ 3:1 nas bordas de controlo. Teclado completo. O nome lido em voz alta coincide com o texto visível. Alvos de toque de 44 px.

---

<a id="ativar"></a>
## 2. Uma só interface (v2)

- Desde o APP-539 o v2 é a única interface da App: os ecrãs e componentes v1 foram apagados e já não há switch. As chaves `app_v2` e `app_v2_preview` continuam na base de dados, mas nada as lê para decidir a interface (o admin mostra-as só para leitura).
- O `<body class="soji-app">` do layout da App tem sempre `data-ui="v2"`: todos os tokens e estilos de `app-v2.css` vivem dentro desse atributo.
- Uma página da App desenha só o ecrã v2, com os dados do servidor e as server actions partilhadas. `?ui=v2` (ou `?ui=v1`) em links antigos é ignorado e nunca dá erro.
- Voltar atrás depois de publicado = voltar a publicar o build anterior; não há switch para desligar.

---

<a id="tokens"></a>
## 3. Tokens

Definidos em `src/app/(app)/app-v2.css`. Em claro ficam sob `.soji-app[data-ui="v2"]`; em escuro, sob `.dark .soji-app[data-ui="v2"]`. As cores principais também existem como utilitários Tailwind (`bg-v2-surface`, `text-v2-fg-3`, `border-v2-border`, `rounded-v2-lg`, `shadow-v2-pop`…).

**Nunca** se escrevem cores, tamanhos ou durações literais num ecrã. Usa-se sempre o token. O teste `src/lib/app/v2-docs-tokens.test.ts` garante que esta tabela e o CSS têm os mesmos nomes.

### 3.1 Cor

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--v2-bg` | `#f6f6f7` | `#09090b` | Fundo da página |
| `--v2-surface` | `#ffffff` | `#111114` | `List`, `Panel` |
| `--v2-surface-2` | `#f2f2f4` | `#1a1a1f` | Hover de linhas e botões, trilho do segmentado |
| `--v2-surface-3` | `#e9e9ec` | `#24242a` | Pressionado, trilho de barras |
| `--v2-surface-raised` | `#ffffff` | `#17171c` | Fundo das camadas (Sheet, Dialog, Menu, lista do Select) |
| `--v2-border` | `#e5e5e8` | `#25252b` | Divisórias e borda das molduras |
| `--v2-border-strong` | `#d2d2d7` | `#34343c` | Borda do botão secundário |
| `--v2-border-control` | `#8a8a93` | `#656570` | Borda de input, select e checkbox (≥ 3:1) |
| `--v2-fg` | `#0b0b0f` | `#f7f7f8` | Texto principal |
| `--v2-fg-2` | `#3f3f46` | `#d0d0d6` | Texto secundário |
| `--v2-fg-3` | `#6b6b74` | `#a0a0aa` | Meta, legendas (≥ 4,5:1) |
| `--v2-brand` | `#2f5fe0` | `#6b70f5` | Acento único: item ativo, foco, série principal |
| `--v2-brand-btn` | `#2f5fe0` | `#5a5fe6` | Botão primário |
| `--v2-brand-btn-hover` | `#2852c9` | `#4f54dc` | Hover do primário |
| `--v2-brand-btn-press` | `#2146ad` | `#464bcf` | Pressionado do primário |
| `--v2-brand-soft` | `#ebf0fd` | `rgba(107,112,245,.16)` | Item ativo, seleção, halo de foco do input |
| `--v2-brand-text` | `#2a55cc` | `#9599ff` | Ligações e ações em texto |
| `--v2-success` / `--v2-success-soft` | `#116b32` / `#e8f6ed` | `#4ade80` / `rgba(74,222,128,.12)` | Elegível, valores positivos |
| `--v2-warn` / `--v2-warn-soft` | `#8f4f05` / `#fdf3e2` | `#fbbf24` / `rgba(251,191,36,.12)` | Confirmar, sem resposta |
| `--v2-danger` / `--v2-danger-soft` | `#c62828` / `#fdeceb` | `#f87171` / `rgba(248,113,113,.12)` | Erro, apagar (texto) |
| `--v2-danger-btn` / `--v2-danger-btn-hover` / `--v2-danger-btn-press` | `#c62828` / `#b02121` / `#981b1b` | iguais | Botão `danger` (branco sobre vermelho, AA nos dois temas) |
| `--v2-scrim` | `rgba(10,10,15,.42)` | `rgba(0,0,0,.6)` | Fundo atrás de camadas |
| `--v2-layer-hover` / `--v2-layer-press` | `surface-2` / `surface-3` | `surface-3` / `border-strong` | Destaque de itens dentro de camadas |
| `--v2-toast-bg` / `--v2-toast-fg` | `#111114` / `#f7f7f8` | `#f4f4f6` / `#0b0b0f` | Aviso (superfície invertida) |
| `--v2-toast-action` / `--v2-toast-action-hover` | `#9fb4ff` / `rgba(255,255,255,.1)` | `#2a55cc` / `rgba(0,0,0,.06)` | Ação do aviso ("Desfazer") |

**Aura Pro** (04/12; só Pro e IA, ver kit `#aura`): `--v2-aura-core` `#2f5fe0` / `#3653e8`, `--v2-aura-glow` `#5b8cff` / `#6f86ff`, `--v2-aura-light` `#9fb9ff` / `#a9bcff`, `--v2-aura-tint` `#9d8cff` / `#8a6cff` (segundo tom, violeta suave), `--v2-aura-strength` `.9` / `.85` (claro / escuro). A luz é feita com paragens "eased" (sem `blur` nem `transform`, para nunca criar scroll num diálogo), grão fino em SVG (`--aura-noise`) e uma linha de luz de 1 px na borda (`::after`). Só dentro das classes `.v2-aura*`, `.v2-glass`, `.v2-pro-chip`, `.v2-row--invite` e `.v2-aura-cta`.

**Estados de candidatura** (sempre com o nome do estado ao lado):
- `--v2-st-guardada` `#a1a1aa`
- `--v2-st-candidatada` `#60a5fa`
- `--v2-st-teste` `#f59e0b`
- `--v2-st-entrevista` `#8b5cf6`
- `--v2-st-oferta` `#10b981`
- `--v2-st-trabalhar` (= `--v2-brand`)

**Categorias da Agenda** (APP-532; cores que a pessoa escolhe para as suas categorias de lembretes, iguais nos dois temas, sempre ao lado do nome; usadas por `StatusDot` com `categoryDot(cor)` e pelas amostras de cor do diálogo de categorias):
- `--v2-cat-indigo` `#6366f1`, `--v2-cat-sky` `#0ea5e9`, `--v2-cat-emerald` `#10b981`, `--v2-cat-amber` `#f59e0b`
- `--v2-cat-rose` `#f43f5e`, `--v2-cat-violet` `#8b5cf6`, `--v2-cat-slate` `#64748b`, `--v2-cat-orange` `#f97316`

**Papel do CV (APP-532 D).** A pré-visualização do editor de CV é uma página branca nos dois temas, como o PDF: `--v2-paper` `#ffffff`, `--v2-paper-fg` `#0f172a`, `--v2-paper-muted` `#64748b`, `--v2-paper-rule` `#cbd5e1`. O acento segue o modelo: `--v2-cv-classic` `#2f5fe0`, `--v2-cv-compact` `#1f2937`, `--v2-cv-modern` `#1f2937`, `--v2-cv-executive` `#334155`, `--v2-cv-minimal` `#000000`. Só dentro de `.v2-cv-paper`; nunca noutro sítio.

### 3.2 Forma, sombra e espaço

| Token | Valor | Uso |
|---|---|---|
| `--v2-r-sm` | 8px | Elementos pequenos |
| `--v2-r-md` | 10px | Botões, inputs, ícones de linha |
| `--v2-r-lg` | 14px | `List`, `Panel` |
| `--v2-r-xl` | 20px | Diálogos e folhas |
| `--v2-r-pill` | 999px | Chips |
| `--v2-shadow-pop` | ver CSS | Só camadas: menus, diálogos, painéis |
| `--v2-shadow-lift` | ver CSS | Arrasto e botão + |
| `--v2-s1` … `--v2-s12` | 4, 8, 12, 16, 20, 24, 28, 32, 40, 48 px (`--v2-s1`, `--v2-s2`, `--v2-s3`, `--v2-s4`, `--v2-s5`, `--v2-s6`, `--v2-s7`, `--v2-s8`, `--v2-s10`, `--v2-s12`) | Escala de espaço |
| `--v2-page-x` | 16px (32px ≥ 900) | Margem lateral da página |
| `--v2-fab-clearance` | 164px | Espaço livre no fundo da página abaixo de 900 px: barra inferior + botão + (84 + 56) + 24 px. Com a página no fim, a última linha nunca fica por baixo do +. APP-521 |
| `--v2-fade` | 24px | Largura do esbatimento nas barras que rolam |
| `--v2-z-scrim` / `--v2-z-layer` | 40 / 41 | Painel (`Sheet`) e o seu fundo |
| `--v2-z-dialog-scrim` / `--v2-z-dialog` | 50 / 51 | `Dialog` e o seu fundo (escurece um painel aberto por baixo) |
| `--v2-z-alert-scrim` / `--v2-z-alert` | 54 / 55 | `AlertDialog` e o seu fundo (por cima de painel e diálogo) |
| `--v2-z-menu` / `--v2-z-toast` | 60 / 80 | Menus e avisos. Ordem: painel < diálogo < alerta < menu < aviso (APP-532 D) |
| `--v2-z-tip` | 70 | Dicas de primeira visita (`Tip`, APP-536): por cima dos menus, por baixo dos avisos |
| `--v2-z-celebrate` | 75 | Confetti das celebrações (`CelebrationLayer`, APP-535): por cima da página e das dicas, por baixo dos avisos |

**Superfícies estáticas nunca têm sombra.** Na escala de espaço: 28 px entre secções, 10 px entre o título de secção e o conteúdo, e 16 px de padding horizontal nas linhas.

### 3.3 Motion

| Token | Valor | Uso |
|---|---|---|
| `--v2-dur-instant` | 80ms | Pressionado, checkbox |
| `--v2-dur-quick` | 150ms | Hover, cor, menus, tooltips |
| `--v2-dur-base` | 220ms | Separadores, diálogos, entrada de listas, expandir |
| `--v2-dur-slow` | 320ms | Painel lateral, folhas em mobile |
| `--v2-dur-exit` | 200ms | Saída de camadas |
| `--v2-dur-toast-exit` | 160ms | Saída de avisos |
| `--v2-dur-shimmer` | 1.3s | Brilho do skeleton |
| `--v2-dur-count` | 600ms | Números que animam quando mudam |
| `--v2-dur-celebrate` | 1.1s | Uma explosão de confetti (APP-535); o overlay sai do DOM aos 1,3 s |
| `--v2-ease-out` | `cubic-bezier(.2,.8,.2,1)` | Entradas |
| `--v2-ease-in` | `cubic-bezier(.4,0,1,1)` | Saídas |
| `--v2-stagger-step` | 30ms | Atraso entre itens de uma lista que entra (máx. 8) |
| `--v2-ease-spring` | `cubic-bezier(.16,1,.3,1)` | Chegada confiante, sem ressalto (separadores, encaixe, visto) |
| `--v2-dur-view` | 280ms | Troca do conteúdo de um separador (`TabContent`) |
| `--v2-dur-signature` | 700ms | O único momento de autor de uma superfície (brilho da compatibilidade) |
| `--v2-dur-success` | 900ms | Sucesso de um botão: visto desenhado, mantido e apagado; anel de erro |
| `--v2-dur-shake` | 320ms | Abanão de 4 px num botão com erro |
| `--v2-dur-highlight` | 2s | O que a IA mudou fica realçado depois de o resultado chegar (M10) |
| `--v2-dur-hello` | 2s | Gesto único da ilustração de um estado vazio (M16) |

**Classes de motion:**
- `.v2-stagger`: os filhos entram em sequência.
- `.v2-view-in`: entrada de uma vista.
- `.v2-pop`, `.v2-toast-in`, `.v2-toast-out`, `.v2-removing`, `.v2-shim`, `.v2-spin`.

Os keyframes têm prefixo `v2-` (`v2-rise`, `v2-fade`, `v2-pop`, `v2-collapse`…).

**Motion da especificação de 05/12** (`ESPECIFICACAO_MOTION_2026-12-05.md`, demo em `/app/kit#motion`):
- **M12 · Botões:** `Button feedback="success" | "error"` + `onFeedbackEnd`, ou `useButtonFeedback()` (`success()`, `error()`, `bind`; `success(then)` corre `then` depois de o visto ser visto, por exemplo fechar o diálogo, com uma margem se a animação não avisar o fim; `cancel()` larga esse `then` quando a pessoa fecha o diálogo à mão durante o visto, para o fecho agendado nunca fechar um diálogo reaberto). Em uso: Guardar do editor do perfil, Guardar do Registar (captura) e do diálogo de movimento (registar pagamento), e o botão que abre o anúncio no Candidatar (só o abanão: é um link, `asChild`). Com `asChild` o sucesso é ignorado (limpa logo); o abanão de erro continua. Sucesso desenha um visto sobre o rótulo (que fica, transparente, para largura e leitores de ecrã); erro abana 4 px com anel `--v2-danger`. É só visual: o resultado diz-se também em palavras (aviso, mensagem). `loading` ganha sempre ao `feedback`.
- **M3 · Separadores:** o conteúdo sob `PageTabs` / `Segmented` vai num `<TabContent tabKey>` (`v2/ui/tab-content.tsx`); quando a chave muda o conteúdo novo entra (opacidade + 4 px) em `--v2-dur-view`. Nunca na primeira pintura. Remonta o conteúdo (estado local dos filhos recomeça). Em uso: Dinheiro e Relatório anual.
- **M9 · Compatibilidade encaixa:** `FitScore motionKey="fit:<slug>"`. `fitCountParts(text, value)` separa "92 %" em número e sufixo para o contador. Uma vez por vaga e por sessão (`useOncePerSession`): se a pílula ainda não estava pintada conta de 0 (contador CSS com `@property`) e encaixa; se já veio pintada do servidor só passa o brilho; ≥ 80 % passa um brilho `--v2-aura-light`. Linhas abaixo da dobra guardam o momento até ficarem meio visíveis.
- **M10 · IA a preparar:** `<StepProgress items words readyText>` (`v2/ui/step-progress.tsx`) mostra os passos reais de uma espera (no Candidatar: fila → a preparar → pronto, do estado `QUEUED/RUNNING/READY` da preparação; nada avança por tempo). Quando o `READY` chega com a fila à vista, o passo fica `--v2-dur-success` para os últimos vistos se desenharem e só depois mostra a revisão (`applyShownStep`); pronto já ao abrir ou reduzir movimento: sem espera. Um passo que termina à frente da pessoa desenha o visto (`newlyDone` decide quais, testada); na primeira pintura os vistos já vêm inteiros. Quando o resultado chega com o diálogo aberto, o `ReviewStep` vai dentro de `[data-v2-reveal]`: as secções (`.v2-ai-block > *`, `.v2-ai-change`) descobrem-se de cima para baixo por ordem (máx. 8) e a coluna "depois" (`.v2-ai-change-after`) fica realçada `--v2-dur-highlight`.
- **M1 · Transições entre ecrãs:** o shell dá `data-dir` ao conteúdo (`viewDirection` em `v2/hooks/view-direction.ts`): ir mais fundo entra pela direita, voltar acima entra pela esquerda, entre irmãos só fade. O shell (sidebar, topo) nunca se mexe. (A flag `experimental.viewTransition` saiu no Next 16.3; usamos CSS por ecrã, sem `<ViewTransition>`.)
- **M2 · Título partilhado:** ao abrir o painel a partir de uma linha (Vagas, Candidaturas), `openWithSharedTitle(el, open)` (`v2/ui/shared-title.ts`) faz o título da linha voar para o título do painel (View Transitions, nome `SHARED_TITLE`; o `SheetTitle` leva `SHARED_TITLE_CLASS`). Painéis abertos pelo URL renderizam numa transição do React, depois de `open()` voltar: o callback da View Transition espera (no máximo `--v2-dur-slow`, com `waitForElement`) que o título do painel exista e resolve mesmo que não apareça. A folha aberta assim leva `data-v2-entered` (`markEntered`) e não faz o seu próprio deslize (nem o recomeça no fim); a marca sai quando a folha começa a fechar, por isso um painel reaberto durante a saída volta a deslizar. Ao fechar não há voo de volta: os painéis fecham por vários caminhos (X, Esc, scrim, gesto, voltar do browser) e mantêm a sua saída. Sem suporte, com reduzir movimento ou com um painel já aberto, abre como antes.
- **M5/M6 · FLIP:** `useFlip(ref, attr)` (`v2/hooks/use-flip.ts`, maths em `flip.ts`: `flipMoves`, `tokenMs`) faz deslizar as linhas cuja posição de layout mudou depois de cada render (Vagas `data-job`, Candidaturas `data-app-id`, quadro `data-bcard`). Um deslize por mudança real: as posições medem-se sem o deslize em curso (`slideOffset`), um re-render a meio não o recomeça nem soma outro, e uma nova mudança parte de onde a linha está desenhada. Só deslizam as linhas visíveis no ecrã; as de fora saltam. Filtrar ou ordenar é só deslize (M5). O realce `--v2-dur-highlight` (`data-flip-far`, M6) é opt-in: só quando a linha leva `data-flip-group` (Candidaturas e quadro: o estado; no kit, "Primeiro para o fim") e a chave mudou, mesmo que a linha fique no mesmo sítio (realce sem deslize; com reduzir movimento é o único sinal); com Desfazer faz o caminho inverso. Mais de 240 elementos: não anima.
- **M4 · Topo vidro:** a barra de topo passa a vidro com sombra nos primeiros 80 px de scroll (`animation-timeline: scroll(root)`, sem JS). Sem suporte ou com reduzir movimento, fica sólida.
- **M7 · Gráficos:** a linha da calculadora desenha-se da esquerda para a direita (clip) e a barra de uma estatística cresce de 0 até ao valor ao aparecer (`--v2-dur-signature`). As barras do `BarChart` já cresciam.
- **M8 · Skeleton → conteúdo:** `useSkeletonSwap(showSkeleton)` (`v2/hooks/use-skeleton-swap.ts`) diz quando um skeleton acabou de dar lugar ao conteúdo; o conteúdo leva `data-v2-loaded` e entra em fade onde estava o skeleton. Cargas rápidas (sem skeleton) não animam. Em uso: lista de Vagas, descrição no painel da vaga.
- **M11 · Aura Pro:** `useAuraFollow()` (montado pelo shell; `auraX` testada) inclina a luz de todos os `.v2-aura-cta` na direção do rato, só na horizontal (a luz fica sob o rótulo, o contraste não muda). Toque, teclado e reduzir movimento: centrada.
- **M13 · Controlos:** o visto do `Checkbox` desenha-se ao marcar; o polegar do `Switch` desliza com `--v2-ease-spring` em `--v2-dur-base`; um chip de filtro ativo (`.v2-fchips-list`) entra com `v2-pop`.
- **M14 · Folhas com gesto:** em telemóvel e tablet (folha em ecrã inteiro), o cabeçalho da folha arrasta-a para baixo com o dedo; ao soltar fecha (um terço da altura ou um gesto rápido, `sheetDragDecision` em `v2/ui/sheet-drag.ts`, com `SHEET_CLOSE_FRACTION`, `SHEET_FLICK_SPEED`, `SHEET_DRAG_SLOP`) ou volta com mola (no fim a folha e o scrim ficam sem `transition` inline); o scrim (`sheetScrimOpacity`) desvanece com o arrasto. Fecha pelo próprio X, por isso o foco e o URL comportam-se como sempre. Com reduzir movimento o arrasto funciona, sem a mola.
- **M15 · Celebrações:** `CELEBRATION_STYLE` (`src/lib/app/celebrations.ts`): Oferta e meta do mês com confetti; primeira candidatura com confetti pequeno (`CONFETTI_SMALL_PIECES`); objetivo semanal (`week-goal`, chave `week:<segunda>`; o servidor vê primeiro se a semana já foi celebrada e só depois confirma pelo `gameView`) com selo no anel e aviso com medalha, sem confetti; primeiro pagamento (`first-payment`, uma vez por conta: exatamente um ganho pago, registado agora) com confetti, disparado ao guardar um ganho pago (Registar ganho, Movimentos); se tocar, a meta do mês fica para o próximo registo (nunca duas celebrações juntas). `playCelebration(message, style)`.
- **M16 · Estados vazios:** a ilustração do `EmptyState` entra com um gesto curto (sobe, balança, assenta) uma vez por montagem, `--v2-dur-hello`. Sem loop; com reduzir movimento, parada.
- **Reduzir movimento** (política nova, Q2): tira deslocações e escalas, mantém opacidade e cor que dizem algo. O visto aparece inteiro e mantém-se (botões e passos); o erro fica só com o anel; o resultado da IA aparece de uma vez, com o realce; o separador só faz fade; a compatibilidade mostra logo o valor final, sem brilho. A regra global de 1 ms continua para o resto até cada ponto ter o seu caminho próprio.

### 3.4 Variáveis internas de componentes

Não se usam diretamente nos ecrãs. Estão aqui para estarem documentadas:
- `--v2-btn-h` e `--v2-btn-spin`: altura e cor do spinner do botão.
- `--v2-input-h`: altura de input e select (40, ou 44 em ecrã estreito).
- `--v2-row-hover-w`: coluna reservada às ações da linha (40, ou 44 em ecrã estreito).
- `--v2-tl-c`: cor do estado de um passo da linha do tempo do painel da candidatura (APP-520), igual à do `StatusDot`.
- `--v2-ring-p`: percentagem (0–100) do `ProgressRing` (APP-529), posta pelo componente em `style`.
- `--v2-btn-check`: cor do visto de sucesso do botão (motion M12), por variante.
- `--v2-ax`: posição horizontal (15–85 %) da luz do CTA Pro, posta por `useAuraFollow` (motion M11); 50 % por omissão.
- `--v2-fit-n` e `--v2-fit-to`: contador inteiro registado com `@property` e valor final do `FitScore` a encaixar (motion M9).
- Shell (APP-511): `--v2-side-w` (232 px) e `--v2-side-w-collapsed` (72 px) para a sidebar, `--v2-top-h` (56 px) para a barra de topo em telemóvel, `--v2-tabbar-h` (62 px) para a barra inferior, `--v2-z-shell` (20) e `--v2-z-fab` (21) para as camadas fixas do shell.

---

<a id="tipografia"></a>
## 4. Tipografia e classes de texto

Inter variável (pesos 400–700, incluindo 550 e 650). Todos os números levam `.num` (algarismos tabulares). Nunca há texto abaixo de 12 px.

| Classe | Tamanho / altura / peso | Uso |
|---|---|---|
| `.v2-money` | 40/44/650, −0,03em, algarismos tabulares | **Só** o número principal de dinheiro de um ecrã (Dinheiro › Resumo, "Recebido em novembro"). Um por ecrã; um teste impede outros usos. Valores longos encolhem com `data-size` (`moneyFigureSize(texto)`: até 12 caracteres normal, até 16 `m` 32/36, acima `s` 26/30) e podem quebrar linha. APP-526 |
| `.v2-display` | 28/34/650, −0,025em | Saudação de Hoje |
| `.v2-title` | 22/28/650, −0,02em | Título de página (`h1`) |
| `.v2-heading` | 16/22/600, −0,01em | Título de secção e de camada |
| `.v2-body` | 15/22/400 | Texto corrido |
| `.v2-label` | 14/20/500 | Botões, títulos de linha |
| `.v2-meta` | 13/18/400 `fg-3` | Segunda linha, descrições |
| `.v2-caption` | 12/16/400 `fg-3` | Mínimo absoluto |
| `.v2-prose` | corpo 15/22 `fg-2`; títulos internos e linhas só a negrito 14/20/600 `fg` | Texto longo vindo de Markdown (descrição da vaga, dicas da IA). Os títulos internos nunca passam o título de secção do ecrã (`.v2-heading`). APP-517 |
| `.v2-prose--pre` | com `.v2-prose`, mantém as mudanças de linha (`white-space: pre-line`) | Texto simples escrito por uma pessoa ou pela IA sem Markdown (resposta da revisão humana, feedback do treino). APP-532 C |

Os inputs ficam a 16 px no telemóvel (o iOS não faz zoom) e a 15 px no desktop. Os títulos `h1`–`h3` têm `text-wrap: balance`.

---

<a id="componentes"></a>
## 5. Componentes

As importações são sempre da biblioteca: `import { Button } from "@/components/app/v2/ui/button"`. Os exemplos usam textos em PT para ler melhor, mas nos ecrãs reais os textos vêm dos ficheiros `copy-*` (§9). A prop `force` existe em vários componentes só para o kit e o banco de capturas, e **nunca se usa num ecrã**.

<a id="button"></a>
### Button · `v2/ui/button.tsx` · kit `#botoes`

```tsx
import { Button } from "@/components/app/v2/ui/button";

<Button onClick={save}>Guardar</Button>
<Button variant="secondary" size="sm">Exportar</Button>
<Button variant="icon" aria-label="Mais ações"><Ellipsis aria-hidden /></Button>
<Button loading={pending}>Guardar</Button>
<Button loading loadingLabel="A preparar…">Preparar com IA</Button>
<Button disabledReason="Usaste as 10 desta semana. Renovam segunda.">Preparar com IA</Button>
<Button asChild variant="secondary"><Link href="/app/jobs">Ver vagas</Link></Button>
```

- **Props:**
  - `variant`: `primary` (por omissão), `secondary`, `ghost`, `link`, `danger`, `icon`;
    - `link` tem alvo de 24 px no desktop (`min-height`) e área de toque de 44 px no telemóvel e tablet (`::after`, sem a linha crescer). Vale para "Ver todas", "Ler tudo", "Definir meta" (APP-521 QA I2; teste em `button.test.ts`) Um `link` com texto longo quebra linha e nunca sai da largura (APP-531);
  - `size`: `sm` 34, `md` 40 (por omissão; **44 no telemóvel**, `data-app-w="narrow"`, APP-516) ou `lg` 48. Os botões de ícone têm 44 no telemóvel e no tablet;
  - `block`: largura total;
  - `loading`;
  - `loadingLabel` (APP-517): com `loading`, mostra o spinner **e** este texto no lugar do rótulo, para esperas longas (uma preparação de ~30 s diz "A preparar…" em vez de um spinner sozinho). Sem ele, `loading` mantém a largura do rótulo e mostra só o spinner (esperas curtas). Ignorado com `asChild`. Kit: `#botoes`, linha "loading-label";
  - `disabled`;
  - `disabledReason` e `reasonPlacement`, que pode ser `below` (por omissão) ou `tooltip`;
  - `asChild`;
  - todos os atributos de `<button>`.
- **Estados:** hover, pressionado (escala .97 com o tom *press*), foco (contorno de 2 px brand), desligado (fundo `surface-2`, texto `fg-3`, nunca com opacidade) e a carregar (spinner, largura mantida, `aria-busy`, clique bloqueado; com `loadingLabel`, spinner + texto).
- **Desligado com motivo:** com `disabledReason`, o botão continua focável (`aria-disabled`). O motivo é lido pelo leitor de ecrã (`aria-describedby`) e aparece por baixo ou num tooltip. Sem motivo, usa o `disabled` nativo e sai da ordem do Tab.
- **`variant="icon"`:** obriga a `aria-label` (o TypeScript impõe-no).
- **Quando usar:** qualquer ação. Mantém um só `primary` por ecrã.
- **Quando não usar:** para navegar entre secções da página (usar `PageTabs`) ou para escolher uma vista (usar `Segmented`). Para uma ação destrutiva frequente, usar `ghost` no menu ⋯ com Desfazer e não `danger`, que fica reservado para a confirmação final do `AlertDialog`.
- **Utilitário:** `buttonClasses({ variant, size, block })` aplica o visual a outro elemento (raro; prefere `asChild`).

<a id="page-header"></a>
### Cabeçalho de página · `v2/ui/page-header.tsx` · kit `#cabecalhos`

```tsx
import { PageHeader, BackLink, type PageAction, type PageMenuAction } from "@/components/app/v2/ui/page-header";
```

**`PageHeader`** (props em `PageHeaderProps`) é a cabeça de todas as páginas da App, sempre por esta ordem: `back` (opcional) → título + descrição, com as ações à direita → `tabs` → conteúdo da página.

| Prop | Tipo | Notas |
|---|---|---|
| `title` | ReactNode | `h1.v2-title`. Um só `h1` por página. |
| `description` | ReactNode | Meta de 13 px. Uma linha a partir de 900 px, duas abaixo. |
| `primary` | `PageAction & { mobile?: "menu" \| "hide" }` | **Um só** objeto (não uma lista): a regra "um primário por ecrã" vem no tipo. |
| `secondary` | `PageAction & { mobile?: "menu" \| "hide" }` | No máximo um, em botão secundário. `mobile: "hide"` quando a página o oferece noutro sítio abaixo de 900 px (Vagas põe os Alertas no fim de Filtros). |
| `menu` | `PageMenuAction[]` | O resto das ações, no ⋯ (`danger` para apagar). |
| `menuLabel` | string | Nome acessível do ⋯. Se faltar, usa o texto da App (`LAYERS_COPY.moreActions`: "Mais ações" / "More actions" / "Más acciones"), nunca "…". |
| `back` | `{ href, label }` | Mostra o `BackLink` por cima do título. |
| `tabs` | ReactNode | Normalmente `PageTabs`, logo por baixo do título. |
| `leading` | ReactNode | Algo que identifica o sujeito da página, antes do título: o avatar de 64 px do Perfil (`<span className="v2-avatar v2-avatar--lg" aria-hidden>`). Decorativo ou dado pelo título; nunca uma ação. APP-529 |
| `descriptionWrap` | boolean | A descrição aparece inteira (sem o corte a 1 linha, 2 abaixo de 900 px). Só quando ela diz algo que a pessoa tem de ler (Revisão humana: "avisamos-te no sino"). APP-532 C |
| `variant` | `"default"` \| `"greeting"` | `greeting` só em Hoje (APP-521): o `h1` passa a `.v2-display` (28/34/650, o elemento mais forte da página) e a descrição é a linha de estado em corpo (15/22, fg-2, quebra linha, pode ter `<b>` para os números). Mesmas regras de ações e ⋯. |

`PageAction` = `{ label, icon?, href?, onSelect?, disabled?, disabledReason?, loading?, choices? }`. Com `href` é uma ligação (`Link`); sem `href`, um botão. Um primário desligado mostra o motivo num tooltip.

**`choices`** (APP-516) transforma a ação numa **definição com poucos valores**, como "Alertas: diários": o botão abre um `Menu` com o título do grupo (`heading`, ou o `label`) e um só grupo de opções (`MenuRadioGroup`). O `label` já mostra o valor atual. `PageChoices` = `{ heading?, value, options: { value, label }[], onChange }`. No ⋯ abaixo de 900 px vira um grupo com título; desligada ou a carregar, é um botão desligado normal (sem menu). Usar só para definições da página; uma ação continua a ser `onSelect`.

```tsx
<PageHeader title="Vagas" description={c.intro}
  secondary={{ label: `Alertas: ${short[freq]}`, icon: <BellRing />, mobile: "hide",
    choices: { heading: "Alertas de vagas por e-mail", value: freq, options, onChange: setFreq } }} />
```

**`items`** (APP-525) transforma o botão num **menu de destinos**, como "Ferramentas" em Dinheiro: o botão leva um chevron a seguir ao texto e abre um `Menu` com os itens (`PageMenuAction[]`, cada um com `href` ou `onSelect`). No ⋯ abaixo de 900 px vira um grupo com o `label` como título; com `mobile: "hide"` a página oferece-o noutro sítio (Dinheiro põe um botão de ícone no fim dos `PageTabs`, via `end`). Lista vazia = botão normal.

**Regras do ⋯** (funções puras exportadas, testadas):
- `actionUsable(a)`: uma ação só se pode escolher quando não está `disabled` nem `loading`.
- `menuItemState(a, textoACarregar)`: no menu, um item em `loading` fica desligado (`aria-disabled`, não dispara, `aria-busy`) e acrescenta " · A carregar…". Um item desligado acrescenta o seu motivo.
- `pageMenuPlan(primary, secondary, menu)`: decide se há ⋯ a partir de 900 px (itens do `menu`) e abaixo (primário, secundário e `menu`). Um ⋯ em que **todos** os itens estariam indisponíveis não aparece, para nunca haver um menu morto. Consequência: abaixo de 900 px, o motivo de um primário desligado não se vê no cabeçalho; se for importante, a página mostra-o no conteúdo.

- **A partir de 900 px** (`data-app-w="wide"`): o secundário e o primário aparecem como botões, e o ⋯ só aparece se houver `menu`.
- **Abaixo de 900 px:** só ficam o título e a descrição, mais o ⋯. O primário e o secundário passam para o topo do menu ⋯. Exceção: `primary.mobile: "hide"`, quando a página já oferece essa ação no telemóvel (o + do shell abre o Registar, por isso o "+ Ganho" de Dinheiro usa `mobile: "hide"`).
- **Margens:** 12/24 px a partir de 900 px e 4/20 px abaixo.

```tsx
<PageHeader
  title={c.title}
  description={c.intro}
  primary={{ label: c.add, icon: <Plus />, onSelect: () => openCapture("candidatura") }}
  menuLabel={c.more}
  menu={[
    { label: c.agenda, icon: <CalendarDays />, href: appPath(locale, "/calendar") },
    { label: c.exportCsv, icon: <Download />, onSelect: exportCsv },
  ]}
/>
```

**`BackLink({ href, label })`**: "← Dinheiro", discreto (meta de 13 px, fg-3, sublinhado no hover, alvo de 44 px no telemóvel). Usa-se nas páginas abertas a partir do menu de um destino: Ferramentas de Dinheiro, ou páginas de Perfil como a Revisão humana. Normalmente entra pela prop `back` do `PageHeader`.

- **Quando usar:** em todas as páginas da App em v2.
- **Quando não usar:** dentro de painéis e diálogos, que têm o seu próprio cabeçalho (`SheetHeader`, `DialogHeader`), e para títulos de secção (`Section`).
- **Não fazer:** pôr separadores ou filtros por cima do título; ter dois botões índigo; meter ações soltas fora do `PageHeader`.

<a id="estrutura"></a>
### Estrutura · kit `#listas` e `#fundacoes`

#### Section · `v2/ui/section.tsx`
```tsx
<Section title="Para fazer" meta="4 por ordem de urgência" action={<Button variant="link">Ver todas</Button>}>
  <List>…</List>
</Section>
```
- **Props:** `title`, `meta?`, `action?`, `id?`, `headingLevel` (2 por omissão, ou 3), `className?`.
- **Âncoras:** uma `Section` com `id` (ex. `/profile#cvs`) e qualquer elemento com `data-v2-anchor` ficam abaixo da barra de topo fixa quando o browser salta para eles (`scroll-margin-top` = `--v2-top-h` + 16 px, APP-530 QA I3).
- **Comportamento:** a secção não tem moldura e fica a 28 px da anterior; o título fica a 10 px do conteúdo. O título nunca parte em duas linhas e o `meta` esconde-se abaixo de 560 px.
- **Quando usar:** para agrupar conteúdo da página.
- **Quando não usar:** como cartão, porque não tem fundo de propósito.

#### Banner · `v2/ui/banner.tsx` · APP-523
```tsx
<Banner aria-label="Configuração da conta" icon={<ListChecks />} title="Configuração: 3 de 5 passos" progress={60} progressLabel="3 de 5 passos" action={{ label: "Continuar", href: "/pt/app/onboarding" }} />
```
- **Props:** `icon`, `title`, `progress?` (0–100, desenha uma barra com `role="progressbar"`), `progressLabel?`, `action?` (`{ label, href? | onClick? }`), `aria-label?`, `className?`.
- **O que é:** uma faixa em brand-soft, raio 14, sem borda nem sombra, para a primeira coisa que a página pede (a configuração do Grátis em Hoje). A ação é o **primário da página**: enquanto o Banner está visível, nada mais na página é um botão índigo cheio (a nota da sidebar também se esconde).
- **Quando não usar:** avisos de sistema (são `toast`), convites ao Pro numa lista (são a linha de convite, `Row className="v2-row--invite"`), ou dois Banners na mesma página.

#### Linha de convite · `Row className="v2-row--invite"` · APP-523
- No fim de uma lista, para o upsell do Grátis: borda de cima tracejada (`--v2-border-control`), fundo surface-2, `RowIcon` sparkles brand, título e meta honestos e uma só ação de texto (`actionLabel`, "7 dias grátis"; continua visível no telemóvel). O clique chama `useUpgrade().open()` (ver Trial abaixo). Nunca um botão cheio.

#### List · `v2/ui/list.tsx` e Panel · `v2/ui/panel.tsx`
```tsx
<List>{items.map((j) => <Row key={j.id} … />)}</List>
<Panel><dl>…</dl></Panel>
```
- **O que são:** as duas únicas molduras. `List` agrupa linhas clicáveis; `Panel` é um bloco de leitura com 18 px de padding (resumo de dinheiro, preferências).
- **Regra:** nunca se põe uma dentro da outra. Em desenvolvimento aparece um aviso na consola quando isso acontece (`v2/ui/frame.tsx`).

#### Row · `v2/ui/row.tsx`
```tsx
<Row
  title="Avaliador de QA de Folhas de Cálculo"
  meta={["Mercor", <b key="r" className="num">45–60 US$/h</b>, "Remoto · Mundo", "há 2 dias"]}
  leading={<Checkbox aria-label="Comparar" />}
  trailing={<EligibilityIcon status="ok" label="Podes candidatar-te" />}
  hoverActions={<RowMenu />}
  chevron
  href="/app/jobs?job=avaliador-qa"
/>
```
- **Props:**
  - `title`, `titleText?` (texto simples para o tooltip quando o título não é texto);
  - `meta?`: um nó ou uma lista; com lista, os itens são separados por "·";
  - `leading?`, `trailing?`;
  - `actionLabel?`: texto ao lado do chevron, escondido abaixo de 560 px;
  - `hoverActions?`, `chevron?`;
  - `href?` ou `onClick?`;
  - `aria-label?`, só quando o título não chega.
- **Padrão único das linhas clicáveis (decisão 26/11):**
  - A linha é uma `div`; o título é o `<button>` ou `<Link>` real, esticado sobre a linha toda. Um clique em qualquer ponto ativa a linha e Cmd+clique abre a ligação num separador novo.
  - Nome acessível = título. O meta e o estado à direita são a descrição.
  - Os controlos (checkbox, ⋯, botão de estado) ficam por cima do título esticado e nunca disparam a linha. Assim não há botão dentro de botão.
  - No telemóvel e no tablet, um botão `sm` dentro de uma linha (o botão de estado de Candidaturas) mantém o aspeto de 34 px mas ganha uma área de toque de 44 px (`::after`, APP-519).
  - Um controlo personalizado que não seja `button`, `a` ou `input` vai dentro de `<RowControl>`.
- **Estados:** hover em `surface-2` com o chevron a avançar 3 px, pressionado em `surface-3` e anel de foco interior. As `hoverActions` aparecem no hover com rato e ficam sempre visíveis em ecrãs táteis.
- **Meta:**
  - um só item quebra linha normalmente;
  - com vários itens, cada um fica inteiro, o "·" nunca fica no início nem no fim de uma linha, e um item longo termina em reticências.
- **Coluna da direita:** fica alinhada entre linhas com e sem `hoverActions`.
- **Quando usar:** qualquer objeto numa lista (vaga, candidatura, movimento, CV, tarefa).
- **Quando não usar:** para conteúdo de leitura longa (usar `Panel`) ou dentro de um `Panel`.

#### RowIcon · em `v2/ui/row.tsx`
`<RowIcon icon={<Send />} tone="warn" />`: quadrado de 36 px. O tom pode ser `neutral`, `brand`, `warn` ou `ok`. É decorativo (`aria-hidden`).

#### RowControl · em `v2/ui/row.tsx`
Põe um controlo personalizado por cima do alvo esticado da linha.

#### StatStrip · `v2/ui/stat-strip.tsx`
```tsx
<StatStrip aria-label="Resumo" items={[
  { label: "Candidaturas ativas", value: 6, sub: "2 com resposta", href: "/app/applications" },
  { label: "Ganhos de novembro", value: 159267, format: (c) => fmtMoney(c, "EUR", locale), progress: 80, progressLabel: "80 % da meta" },
]} />
```
- **O que é:** até 3 números numa só moldura, com divisórias verticais. Abaixo de 560 px passa a 2 + 1.
- **Números:** aparecem já no valor final e só animam quando mudam (`useCountUp`).
- **Barra (`progress`):** é decorativa. A percentagem lê-se pelo `progressLabel`.
- **`sub`:** pode ocupar 2 linhas (depois reticências), para nunca haver corte seco na faixa 2 + 1 a 390 px (APP-521 QA M2).
- **Quando não usar:** para mais de 3 números, ou para números que não sejam KPI (uma data, por exemplo).

#### BarChart · `v2/ui/bar-chart.tsx` · APP-526
```tsx
import { BarChart, barChartSummary } from "@/components/app/v2/ui/bar-chart";

const items = [{ key: "2026-09", label: "set", value: 41200, valueText: "412,00 €" }, { key: "2026-11", label: "nov", value: 159267, valueText: "1 592,67 €", current: true }];
<BarChart items={items} ariaLabel={barChartSummary("Recebido nos últimos meses", items)} />
```
- **O que é:** barras verticais para uma série curta (até ~12 períodos), sem eixos nem grelha: mostra a forma; os números estão no resumo. O período atual (`current`) vai em brand, os outros em surface-3. Altura das barras por omissão 120 px (`height`), rótulo de 12 px por baixo.
- **Acessibilidade:** resumo em texto de todos os valores como nome do grupo (`barChartSummary(title, items)`), e cada barra tem nome próprio (ver Teclado e toque).
- **Motion:** as barras crescem a partir da base na primeira pintura (`v2-bar-grow`, `--v2-dur-slow`); com reduzir movimento não crescem.
- **Teclado e toque** (APP-526 QA M2): o gráfico é um grupo (`role="group"`, nome = resumo); cada barra é um `role="img"` com nome "set 1 592,67 €", com uma só paragem de Tab (o período atual, ou o último) e setas / Home / End para mudar de barra (`barKeyTarget`, pura). A barra focada ou com o rato mostra o valor exato numa etiqueta visível por cima; um toque foca a barra e mostra o mesmo.
- **Quando usar:** dentro de um `Panel`, para "como foram os últimos meses". **Quando não usar:** para um só período (mostrar uma frase, ver Dinheiro › Resumo), para KPI (é o `StatStrip`) ou para dados que precisam de valores lidos com precisão no ecrã (é uma lista).

#### ProgressRing · `v2/ui/progress-ring.tsx` · APP-529
```tsx
import { ProgressRing } from "@/components/app/v2/ui/progress-ring";

<Row leading={<ProgressRing value={88} />} title="Perfil 88% completo" meta="Faltam as horas por semana · melhora as vagas para ti" actionLabel="Completar" chevron onClick={openEditor} />
```
- **O que é:** anel cónico (brand sobre surface-3) com a percentagem dentro, em 12/16/650. 44 px; `size="lg"` 64 px (resultado do CV check). Valor arredondado e limitado a 0–100 (`progressRingValue`).
- **Acessibilidade:** decorativo por omissão (`aria-hidden`), porque o texto ao lado já diz o número. Só com `label` passa a `role="img"` com esse nome (quando está sozinho).
- **Quando usar:** um "quão completo está" ao lado do seu texto (completude do Perfil, pontuação do CV check). **Quando não usar:** KPI (é o `StatStrip`), progresso de uma meta numa faixa (é a barra do `Banner` ou do Resumo), carregamentos (é o spinner do `Button` ou o `Skeleton`).

#### Chip · `v2/ui/chip.tsx`
`<Chip tone="ok" size="sm" icon={<Check />}>Ativo</Chip>`
- **Tom:** `neutral`, `ok`, `warn`, `no` ou `brand`.
- **Tamanho:** `sm` tem 20 px, para usar dentro de linhas.
- **Regras:** só para estados e etiquetas curtas, nunca como botão, e no máximo um chip colorido por linha.

#### CountFilters e StatusDot · `v2/ui/count-filters.tsx` · APP-519
```tsx
import { CountFilters, StatusDot } from "@/components/app/v2/ui/count-filters";

<CountFilters ariaLabel="Filtrar por estado" value={st} onChange={setSt}
  items={[{ key: "SAVED", label: "Guardada", count: 3, dot: "guardada" }, { key: "OFFER", label: "Oferta", count: 1, dot: "oferta" }]} />
<StatusDot tone="entrevista" />
```
- **O que é:** uma só faixa sem moldura (decisão do Lead 26/11: nada de cartões por cima da `List`). Cada item é um número (20/26, `num`) por cima de um rótulo de 12 px com o ponto do estado, separados por divisórias finas (`--v2-border`, como no `StatStrip`). Cada item é um botão de alternar (`aria-pressed`); carregar no que está ativo limpa o filtro (`onChange(null)`). O grupo tem `role="group"` e nome (`ariaLabel`). O rótulo vem primeiro no DOM e o número é desenhado por cima (`column-reverse`), por isso o nome lido é "Guardada 3" e coincide com o texto visível (sem `aria-label`, WCAG 2.5.3). Kit: `#listas`, "Filtros com contagem e grupos".
- **Estados:** hover (`--v2-layer-hover`), pressionado (escala .98, `--v2-layer-press`), foco (contorno brand interior), ativo (`brand-soft` com número e rótulo em `brand-text`). A divisória esconde-se junto a um item com fundo. `force` só no kit.
- **Estreito:** scroll horizontal interno com o esbatido da biblioteca (`useEdgeFade`), itens com largura mínima de 92 px e 52 px de altura (alvo de toque acima de 44).
- **Categorias da Agenda (APP-532):** os tons `cat-indigo` … `cat-orange` (tipo `CategoryDotTone`) pintam as categorias que a pessoa escolhe; `categoryDot(chave)` converte a chave da paleta ("sky") no tom ("cat-sky") e cai em `cat-slate` quando não a conhece. Kit: `#listas`, linha das categorias.
- **`StatusDot({ tone, size? })`:** ponto decorativo de 8 px (10 com `size="md"`) com as cores dos tokens de estado (`--v2-st-guardada` e seguintes: `guardada`, `candidatada`, `teste`, `entrevista`, `oferta`, `trabalhar`) ou `closed` (fg-3) para os estados encerrados. Para eventos que não são estados há `brand` e `success` (APP-522, Hoje › Esta semana: "Vagas para ti" e pagamentos previstos). Vai sempre ao lado de um texto: a cor nunca tem significado sozinha. Tipo: `StatusDotTone`.
- **Quando usar:** filtrar uma lista por uma de poucas categorias em que o número importa (o funil de Candidaturas). **Quando não usar:** para escolher uma vista (é o `Segmented`) ou para KPI (é o `StatStrip`).

#### RowGroup · `v2/ui/row-group.tsx` · APP-519
```tsx
import { RowGroup } from "@/components/app/v2/ui/row-group";
import { List } from "@/components/app/v2/ui/list";

<RowGroup label="Entrevista" count={2} dot="entrevista" open={open} onOpenChange={setOpen}>
  <List>…</List>
</RowGroup>
```
- **O que é:** um grupo de linhas que recolhe. O cabeçalho é um `<button aria-expanded aria-controls>` dentro de um `h2` (ou `h3` com `headingLevel`): chevron que roda 90° ao recolher (`--v2-dur-base`), ponto do estado (`StatusDot md`), rótulo de 13/600 em maiúsculas com tracking .05em e a contagem em fg-3. Alvo de 44 px. Recolhido, o conteúdo sai do DOM.
- **Controlado:** `open` + `onOpenChange`. O ecrã decide onde se lembra (Candidaturas guarda por conta no `localStorage`).
- **Espaço:** 12 px entre grupos; o conteúdo é normalmente uma `List` (a única moldura).
- **Quando usar:** listas agrupadas por estado ou categoria, em que a pessoa quer esconder grupos que não interessam. **Quando não usar:** para secções de página com título fixo (é a `Section`).

#### EligibilityIcon · `v2/ui/eligibility-icon.tsx`
`<EligibilityIcon status="warn" label="Confirma no anúncio" />`
- **O que é:** círculo de 28 px.
- **Estado:** `ok`, `warn`, `no` ou `locked`. `locked` é para a conta Grátis.
- **Texto:** aparece num tooltip e em `sr-only`. O estado nunca depende só da cor.

#### FitScore · `v2/ui/fit-score.tsx` · APP-551
`<FitScore score={92} text="92 %" label="Compatibilidade 92 %" tip="Compatibilidade muito alta · 92 %" />`
- **O que é:** a compatibilidade de uma vaga, em pílula de 28 px (a altura do `EligibilityIcon`), 12/650, número tabular, mínimo 44 px de largura, sem quebra de linha. O valor é arredondado e limitado a 0–100 (`fitScoreValue`).
- **Faixas** (`fitBand` em `src/lib/app/fit-band.ts`, as mesmas da ordem da lista): muito alta ≥ 85 (`--v2-success` sobre `--v2-success-soft`), alta 70–84 (`--v2-brand-text` sobre `--v2-brand-soft`), média < 70 (`--v2-fg-2` sobre `--v2-surface-2`). O número está sempre escrito: a faixa nunca depende só da cor.
- **Acessibilidade:** o texto visível é `aria-hidden` e o leitor de ecrã lê `label` ("Compatibilidade 92 %"). `tip` mostra a faixa num tooltip para rato. `inline` tira o tooltip e a marca de controlo de linha (dentro de um título, como no painel).
- **Quando usar:** na linha de uma vaga compatível (Pro e trial), no lugar do visto de elegibilidade; ao lado de "Porque te serve" no painel. **Quando não usar:** no Grátis (sem pontuação, fica o cadeado), em vagas que não são compatíveis, para completude (é o `ProgressRing`) ou para estados (é o `Chip`).

#### MatchRing (`src/components/app/v2/ui/match-ring.tsx`) · 14/12

- **O que é:** o match perfil ↔ vaga como anel (SVG, classes `v2-mring*`, não confundir com o `ProgressRing` cónico) preenchido até ao %, número ao centro. `sm` 32 px (linhas, Hoje), `md` 48 px (cabeçalho do painel). O `FitScore` (Pro) desenha-se com este anel (`RingShape`), cores das faixas (≥ 85 verde, 70–84 índigo, resto cinza); entra uma vez por sessão a encher de 0 enquanto o número conta.
- **Grátis (`MatchRingLocked`):** anel e número desfocados (decisão do Pedro 14/12: tudo desfocado, sem palavra de nível). O número é um marcador fixo e o enchimento é decorativo: o % real nunca chega ao browser. Leitores de ecrã ouvem o que o Pro acrescenta.
- **Sem CV (`MatchRingEmpty`):** só o trilho e um "?" desfocado, com "Adiciona o CV para veres o teu match" no painel. Nas linhas não aparece nada.
- **Substitui** o `MatchLevel` nas linhas, no Hoje, no painel e no passo 3 do wizard. O `MatchLevel` fica na biblioteca mas sem uso nos ecrãs.

#### MatchLevel · `v2/ui/match-level.tsx` · Onda A (13/12)
`<MatchLevel level="strong" text="Forte" label="Match forte" locked lockedLabel="O % exato, o porquê e o que falta vêm com o SOJI Pro" />`
- **O que é:** o match de uma vaga no plano Grátis, em palavras (forte / bom / fraco), pílula de 24 px, 12/650. Mesmas cores das faixas do `FitScore` (`matchLevel` em `src/lib/app/onda-a.ts`: forte ≥ 85, bom 70–84, fraco abaixo). Nunca mostra um número.
- **Cadeado honesto:** com `locked` aparece um cadeado de 12 px e o leitor de ecrã lê também `lockedLabel` (o que o Pro acrescenta). Nunca um % desfocado ou inventado: o número nem sai do servidor (`teaserRows`).
- **Quando usar:** na linha e no painel de uma vaga compatível no Grátis com o switch `onda_a` ligado, e no passo 3 do wizard de 3 passos. **Quando não usar:** no Pro/trial (é o `FitScore`), em vagas que não são compatíveis.

#### PriceTag · `v2/ui/price-tag.tsx` · Onda B (13/12)
`<PriceTag was="29 €" wasLabel="Antes 29 €" price="19 €" unit="/ mês" save="−34%" />`
- **O que é:** um preço com o antigo riscado antes dele, em todos os pontos de venda (pedido do Pedro). O riscado é um `<s>` real com texto para o leitor de ecrã (`wasLabel`), por isso o desconto não depende só do visual. `save` junta um selo verde pequeno. Tamanhos `sm` / `md` / `lg`.
- **Regras:** os valores vêm de `src/lib/pro/onda-b.ts` (`ONDA_B_PRICE`, `ONDA_B_WAS`). O passe de 7 dias não tem preço antigo: mostra-se sem `was` ("sem renovação" na nota). Com `onda_b_anchor=off` o `was` vem `null` e nada aparece riscado.
- **Quando usar:** Plano, linhas de planos, momentos de venda, registo. **Quando não usar:** valores que não são preço de venda (faturas, €/hora).

#### VisaTag · `v2/ui/visa-tag.tsx` · APP-553
`<VisaTag state="sponsors" text="Visto · patrocina" label="Visto: Precisas de visto · patrocina (Estados Unidos)" />`
- **O que é:** o estado do visto de uma vaga para a pessoa, num `Chip` com ícone de avião. Quatro estados (`VisaTagState`), cada um com as suas palavras (a cor nunca vai sozinha): `free` "Sem visto para ti" (ok), `sponsors` "Precisas de visto · patrocina" (brand), `no` "· não patrocina" (warn), `unknown` "· não indicado" (neutro).
- **Acessibilidade:** o texto visível (curto) é `aria-hidden`; o leitor de ecrã lê `label`, o estado completo.
- **`quiet`:** tom neutro, para a linha da lista (regra do `Chip`: no máximo um chip colorido por linha). Na linha só aparecem `sponsors` e `no` (decisão do Lead 01/12, L5): "Sem visto para ti" e "não indicado" ficam no painel e no filtro.
- **`short`:** palavras curtas abaixo de 560 px de largura da App ("Patrocina" / "Não patrocina"), para a localização da linha continuar legível (L2). Usa as utilidades `.v2-hide-narrow` / `.v2-only-narrow`.
- **País do registo (ronda 2, R6):** quando o patrocínio vem do registo de UM dos países de uma vaga com escritórios em vários, o texto diz o país ("Patrocina · Reino Unido", curto "Patrocina · UK") e o painel diz que os outros países não têm dados. As palavras são calculadas no servidor (`src/lib/app/visa-text.ts`), porque o ICU do Node e o do browser dão nomes de países diferentes.
- **Elegibilidade (ronda 2, I11):** quando a única coisa no caminho é o visto e a empresa patrocina para esse país, a linha não mostra o ✕ "não podes" (`softenVisaBlock`); o ✕ fica para língua, nível, modalidade e "não patrocina".
- **Quando usar:** linha da vaga (`quiet`) e painel da vaga (com cor, `size="md"`, ao lado do título "Visto", com a fonte por baixo). **Quando não usar:** sem nacionalidade nem autorizações no perfil, ou sem país na vaga: aí não há etiqueta (`visaStatusFor` devolve null). Nunca para prometer: a fonte e a regra vão sempre ao lado.

<a id="controlos"></a>
### Controlos · kit `#controlos`

#### Segmented · `v2/ui/segmented.tsx`
```tsx
<Segmented ariaLabel="Vista" value={view} onChange={setView}
  options={[{ value: "foryou", label: "Para ti" }, { value: "all", label: "Todas" }]} />
```
- **Props:** `options` (cada uma com `value`, `label`, `icon?`, `disabled?`), `value`, `onChange`, `ariaLabel`, `block?`, `size` (`md` ou `sm`).
- **Semântica:** é um grupo de rádio (`role="radiogroup"`), com setas, Home e End. Não é tablist, porque não tem painéis.
- **Indicador:** desliza com `transform` + `width`.
- **Ecrã estreito:** com `block` reparte a largura; quando não cabe, rola dentro de si com um esbatimento de 40 px só no lado que tem mais (`EDGE_FADE`, máscara estática, nada se mexe com reduzir movimento) e mantém o item escolhido visível, afastado do esbatimento.
- **Toque:** no telemóvel (`data-app-w="narrow"`) os itens têm 40 px dentro de uma calha de 2 px, e a área de toque de cada item chega à borda da calha: 44 px (APP-516). O tamanho `sm` não muda.
- **Quando usar:** 2 a 5 vistas da mesma lista.
- **Quando não usar:** para navegar para outra página (usar `PageTabs`), nem para filtros combináveis (usar `Menu` com `MenuCheckboxItem`).

#### PageTabs · `v2/ui/page-tabs.tsx`
```tsx
<PageTabs ariaLabel="Dinheiro" value={tab} hrefFor={(t) => `?tab=${t}`}
  tabs={[{ value: "summary", label: "Resumo" }, { value: "movements", label: "Movimentos" }]} />
```
- **O que é:** secções de uma página, sempre **por baixo** do título. São ligações (`<nav>` com `aria-current="page"`) e o botão voltar troca de separador.
- **Sublinhado:** desliza só com `transform`.
- **`end?`:** conteúdo no fim da barra (por exemplo, "Ferramentas" no telemóvel).

#### Field e Input · `v2/ui/field.tsx`
```tsx
<Field label="Valor" hint="Convertemos à taxa BCE do dia." required error={errors.amount}>
  <Input inputMode="decimal" name="amount" />
</Field>
```
- **Field:** `label` (sempre visível), `info?` (um `InfoTip` depois do label, ver abaixo), `hint?`, `error?`, `invalidMessage?`, `required?`, `disabled?`, `id?`. Passa ao controlo, por contexto, o id, o `aria-describedby`, o `required` e o estado de erro.
- **Erro:** aparece por baixo do campo, com ícone e texto, e o controlo fica com `aria-invalid`. Quando a validação nativa falha, a mensagem aparece no Field em vez do balão do browser e o foco vai para o primeiro campo inválido.
- **Input:** `icon?`, `end?`, `invalid?`, `onClear?` + `clearLabel?` e os atributos de `<input>`. Mede 40 px (44 no telemóvel). A borda usa `--v2-border-control` e o foco mostra a borda brand com um halo.
- **Limpar (`onClear`, APP-516):** um × aparece só enquanto o campo tem valor (controlado, com `value`). Visual de 28 px, área de toque de 36 px (44 no telemóvel); `clearLabel` é obrigatório na prática ("Limpar pesquisa"). Depois de limpar, o foco fica no campo. Para pesquisa, usar `role="searchbox"` com `type="text"` (um `type="search"` desenha um segundo × do browser) e limpar também com Esc no ecrã.
- **Helpers:** `useField()` e `focusFirstInvalid()`, para controlos novos que queiram integrar o Field.

#### InfoTip · `v2/ui/info-tip.tsx` · 04/12
```tsx
<Field label="Custos mensais" info={<InfoTip label="O que é: Custos mensais" text="O que pagas todos os meses para poderes trabalhar… Ex.: 100." />}>
  <Input inputMode="decimal" />
</Field>
```
- **O que é:** o ⓘ depois do label que explica o que o campo pede **de facto** (Dinheiro › Calculadora, Cofre, Conferência mensal). Ícone `Info` de 16 px em `--v2-fg-3`, `--v2-fg-2` com hover ou aberto; o botão tem a altura da linha do label (18 px), por isso campos com e sem ⓘ ficam alinhados; a área de toque cresce sem mexer no layout (32 px, 44 px no telemóvel), só para cima, para baixo e para a direita: nunca por cima do texto do label.
- **Props:** `label` (nome acessível do botão: "O que é: {label}", vem da cópia), `text` (1 a 3 frases curtas, com um número de exemplo, fiel à fórmula: nunca prometer precisão que o código não tem), `side?` (`top` por omissão, ou `bottom`), `className?`.
- **Comportamento** (regra pura `infoTipReducer` / `infoTipOpen` / `INFO_TIP_CLOSED` em `v2/ui/info-tip-state.ts`, testada; tipos `InfoTipState` e `InfoTipEvent`): rato → abre com hover e fecha ao sair; um clique com ele aberto por hover fixa-o (fica aberto depois de o rato sair); segundo clique, Esc ou clique fora fecha (depois do segundo clique fica fechado até o rato sair). Toque → um toque abre e fica aberto; segundo toque, toque fora ou Esc fecha. Teclado → Tab até ao botão abre (só foco de teclado, `:focus-visible`); Enter/Espaço alterna; Esc fecha; sair do botão fecha. Nunca tira o foco; dentro de um diálogo, Esc fecha só a dica (camadas Radix).
- **Acessibilidade:** `<button>` com `aria-label`, `aria-expanded` e `aria-controls`; o texto está sempre no DOM numa cópia `sr-only` ligada por `aria-describedby`, por isso o leitor de ecrã lê a ajuda ao chegar ao botão, aberto ou não. A bolha visível (`role="tooltip"`) é `aria-hidden` para não ler duas vezes. Fica **fora** do `<label>` (slot `info` do `Field`, linha `.v2-field-head`): clicar no ⓘ não foca o campo e o nome do ⓘ não entra no nome do campo.
- **Bolha:** par inverso do toast/Tip (`--v2-toast-bg` / `--v2-toast-fg`), 13/18 px, `--v2-r-sm`, `--v2-shadow-pop`, camada `--v2-z-tip`; até 280 px e nunca mais larga do que o ecrã menos 24 px; fica a 12 px das bordas (prefere cima, vira e desliza quando não cabe: serve num telemóvel de 320 px). O rato pode passar do botão para a bolha sem ela fechar (WCAG 1.4.13, para quem usa lupa): ao sair de um ou de outro espera 120 ms. Entra com `v2-pop`.
- **Quando usar:** campos cujo nome não chega (taxas, custos, semanas de férias, "valor explicado"). **Quando não usar:** campos óbvios (Nome, Data, Moeda de uma lista curta), avisos (é o `error`), regras curtas que cabem por baixo (é o `hint`), dicas de primeira visita (é o `Tip`). Kit: `#controlos`, campo "Custos mensais".
- **`Textarea`** (APP-519; tipo `TextareaProps`): texto de várias linhas com a mesma caixa, estados e ligação ao `Field` do `Input` (label, hint, erro, `required`, `disabled`). `rows` (5 por omissão), linhas de 22 px, só redimensiona na vertical, 16 px no telemóvel. Exemplo: `<Field label="Nota" hint="Só tu vês isto."><Textarea value={t} onChange={…} /></Field>`. Kit: `#controlos`, campo "Nota".

#### Select · `v2/ui/select.tsx`
```tsx
<Field label="Moeda" required>
  <Select name="currency" value={cur} onValueChange={setCur} placeholder="Escolher…" options={[{ value: "EUR", label: "Euro (EUR)" }]} />
</Field>
```
- **Um só controlo no DOM:** nativo abaixo de 560 px (o seletor do sistema) e Radix acima, com a lista a abrir por baixo do gatilho. O HTML do servidor é sempre o nativo, porque o desenho é mobile-first.
- **Formulário:** `name` e `required` funcionam nos dois modos, que submetem e validam exatamente um controlo.
- **Valor:** é sempre controlado. `""` mostra o placeholder.
- **Proibido:** `<select>` nativo à mão num ecrã. Usa sempre este componente.

#### Combobox · `v2/ui/combobox.tsx` · APP-513
```tsx
<Field label="Plataforma" required>
  <Combobox value={platform} onValueChange={setPlatform} options={platforms.map((p) => ({ value: p, label: p }))} placeholder="Ex.: Mercor" />
</Field>
```
- **O que é:** um campo de texto com sugestões (nomes de plataformas, títulos de vagas). O texto escrito é o valor; escolher uma sugestão preenche o campo e chama `onSelect(option)` (por exemplo, para guardar o slug da vaga). Texto livre continua válido.
- **Acessibilidade:** padrão ARIA 1.2: o input tem `role="combobox"`, `aria-expanded`, `aria-controls` e `aria-activedescendant`; a lista é um `listbox` de `option`, opcionalmente em `group` com cabeçalho. O foco nunca sai do input.
- **Teclado:** ↓/↑ movem (↓ abre), Enter escolhe, Esc fecha a lista (o segundo Esc chega ao diálogo), Tab fecha e segue.
- **Enter sem opção ativa (V9 QA M2):** com `onEnter(text)`, Enter chama-o em vez de submeter o formulário à volta (num passo do wizard, Enter escolhe ou acrescenta o texto, nunca avança o passo). Sem `onEnter`, Enter faz o que o browser faz.
- **Abrir:** só ao escrever, com ↓/↑ ou com um clique. Nunca só por receber foco: o foco no primeiro campo inválido, depois de submeter, deixa a mensagem de erro visível.
- **Lista:** Radix Popover ancorado ao campo (em portal, por isso o scroll de um diálogo não a corta), com a largura do campo, por baixo e a virar para cima perto do fundo. Os itens têm o aspeto dos do Select, com 44 px de altura.
- **Filtrar:** por omissão, "contém" sem diferenças de maiúsculas e acentos, no rótulo e na descrição. Com opções já filtradas no servidor, passa `filter={false}`; `loading` e `loadingText` mostram a procura; `emptyText` aparece quando nada coincide. Mostra no máximo `max` (8).
- **Exportações puras para testes:** `comboboxMatches(options, query, { filter, max })`, `comboboxStep(items, from, dir)` e `comboboxEnter(expanded, hasActive, hasOnEnter)` ("pick" | "enter" | "default").
- **Quando usar:** escolher entre muitas opções conhecidas, ou escrever uma nova. **Quando não usar:** poucas opções fixas (usa `Select` ou `Segmented`).
- **Pesquisa ESCO (APP-550):** profissões, áreas e competências do wizard usam o Combobox sem alterações, com `filter={false}` e o hook `onboarding/use-esco.ts` (pesquisa no servidor com atraso de 200 ms, a partir de 2 letras). Onde aparecerem dados ESCO, mostra a legenda `ESCO_ATTRIBUTION` (`lib/app/esco-search.ts`) em `v2-caption`: é exigida pela licença CC BY 4.0.
- **Suplemento SOJI (V9 QA I2):** a pesquisa junta ~290 profissões e competências digitais que o ESCO não tem (Product Designer, UX/UI, Product Manager, React, Figma, TypeScript, Next.js, Design Systems, OKRs…), em `lib/app/soji-terms.ts`, com ids `soji:<slug>` e `esco: false`. Não são ESCO: nunca levam a legenda por si só (a legenda aparece quando há pelo menos um item ESCO ou competências no perfil). Ordem: exato > início > início de palavra > outra língua > rótulo alternativo; nunca a meio de uma palavra ("ux" não encontra "luxemburguês").

#### Checkbox · `v2/ui/checkbox.tsx`
`<Checkbox label="Só as que posso" checked={only} onCheckedChange={(v) => setOnly(v === true)} />`
- **O que é:** Radix, com caixa de 22 px e alvo de toque de 44 px. Suporta `checked="indeterminate"`. Com `label`, a caixa e o texto formam um só `<label>`.
- **Espaço:** checkboxes vizinhas sem texto precisam de ≥ 24 px entre si.
- **Indisponível com motivo** (`unavailableReasonId`, APP-515): como o `disabledReason` do Button. A caixa continua focável com `aria-disabled="true"`, ignora cliques, Espaço e Enter, e o `aria-describedby` aponta para o id de um motivo **visível** (por exemplo a legenda da lista "3 de 3 marcadas · desmarca uma para trocar"). Usa `disabled` só quando não há nada a explicar; com os dois, ganha o `disabled`. Kit: `#controlos`, a última linha das caixas.

#### Switch · `v2/ui/switch.tsx` · APP-532
```tsx
import { Switch } from "@/components/app/v2/ui/switch";

<Switch label="Lembretes por e-mail" description="No dia e na véspera." checked={on} onCheckedChange={setOn} />
<Switch label="Vagas para ti à segunda" unavailableReason="Faz parte do Pro." checked={false} />
```
- **O que é:** um interruptor Radix (`role="switch"`) para uma definição que fica ligada ou desligada (e-mails, perfil público). Trilho de 40×24, polegar de 18 px que desliza só com `transform`; ligado = brand. Área de toque de 44 px em ecrãs táteis (pseudo-elemento).
- **Linha de definição:** com `label` desenha a linha inteira (rótulo e `description?` à esquerda, o interruptor à direita), num só `<label>`: clicar no texto muda-o. Nome acessível = rótulo; a descrição é a descrição. Linhas seguidas ganham uma divisória fina.
- **Indisponível com motivo** (`unavailableReason`): como o `disabledReason` do Button. Fica focável com `aria-disabled`, ignora cliques e teclas, e o motivo aparece por baixo do rótulo e é lido como descrição. `disabled` só quando não há nada a explicar.
- **Estados:** hover, pressionado (o polegar alarga), foco (anel brand), indisponível. `force` só no kit (`#controlos`, "Interruptores").
- **Quando usar:** uma definição que se aplica já e continua (Definições, perfil público). **Quando não usar:** escolher numa lista ou aceitar algo num formulário que se submete (é a `Checkbox`), nem para mudar de vista (é o `Segmented`).

#### FileDrop · `v2/ui/file-drop.tsx` · APP-520
```tsx
<FileDrop label="Escolher ficheiro CSV" hint="ou arrasta-o para aqui · .csv até 2 MB" accept=".csv,text/csv"
  extensions={[".csv"]} maxBytes={2_000_000} fileName={file} error={error}
  onFile={read} onError={(why) => setError(why === "size" ? "Mais de 2 MB." : "Escolhe um .csv.")} />
```
- **O que é:** zona tracejada com um `<input type="file">` real por cima de tudo: clique, teclado, leitor de ecrã e arrastar chegam ao controlo nativo. Nome acessível = `label` (com o nome do ficheiro quando há um); descrição = `hint` e o erro.
- **Estados:** repouso (borda `--v2-border-control` tracejada), hover (`--v2-layer-hover`), a arrastar um ficheiro por cima (borda brand + `--v2-brand-soft`), foco (anel brand de 2 px na zona), escolhido (nome com ✓, borda contínua), erro (borda danger + mensagem por baixo, numa região `role="alert"` sempre presente, para a mensagem ser lida quando aparece depois de fechar o seletor nativo, APP-520 QA M4), desligado.
- **Validação:** `extensions` e `maxBytes` também são verificados aqui (largar um ficheiro ignora o `accept`): um ficheiro errado chama `onError("type" | "size")` e nunca `onFile`. `fileDropCheck(file, { extensions, maxBytes })` é a mesma regra, exportada para testes.
- **Toque:** ≥ 112 px de altura; a zona inteira é o alvo.
- **Quando usar:** importar um ficheiro (CSV de candidaturas, APP-520). **Quando não usar:** para anexar várias imagens ou ficheiros a um formulário (ainda não suporta vários).

#### ChoiceList · `v2/ui/choice-list.tsx` · APP-533
```tsx
<ChoiceList type="multi" label="Tipos de trabalho" options={roles} value={sel} onChange={setSel}
  max={5} maxReason="Escolheste 5. Tira uma para escolher outra." />
<ChoiceList type="single" label="Ritmo" options={opts} value={v} onChange={setV} />
```
- **O que é:** respostas como linhas inteiras de 56 px, para fluxos com uma pergunta por ecrã (onboarding). Selecionada: borda brand + `--v2-brand-soft` e a marca (caixa ✓ ou ponto) à esquerda; hover `--v2-layer-hover`, pressionado `--v2-layer-press` + `scale(.99)`; foco com anel brand.
- **Semântica:** `multi` = `role="group"` com linhas `role="checkbox"` (Espaço/Enter alterna, Tab passa de linha em linha). `single` = `role="radiogroup"` com linhas `role="radio"`, uma só paragem de Tab, setas mudam e escolhem, Home/End.
- **Limite (`max`):** as linhas que já não se podem acrescentar ficam focáveis com `aria-disabled="true"` e apontam para o motivo **visível** (`maxReason`, por baixo da lista só enquanto o limite está atingido). Tirar continua possível. Regras puras: `toggleChoice(current, v, max)` e `choiceStep(key, from, n)`, testadas.
- **`disabledReason` por opção (APP-552):** uma resposta que agora não se pode escolher fica focável com `aria-disabled="true"`, o motivo aparece por baixo do rótulo (visível) e é lido (`aria-describedby`); clicar ou Espaço não faz nada e, no `single`, as setas dão-lhe o foco sem a escolher (`choiceSelectable(options, i)`, pura, testada). Usado no "Candidatar" para a opção IA bloqueada (Grátis, sem quota, anúncio que exclui). Nunca uma linha cinzenta muda. Kit: `#controlos`, "disabledReason".
- **`density="compact"` (APP-546):** duas colunas de linhas de 44 px, para listas mais longas de rótulos curtos (ex.: setores no wizard); uma coluna abaixo de 360 px de largura da App. Mesma semântica e estados.
- **Quando usar:** até ~12 respostas curtas a uma pergunta (até ~16 com `compact`). **Quando não usar:** filtros de uma lista (`Segmented`/`Menu`), listas longas (`Select`/`Combobox`), definições ligar/desligar (`Switch`).

<a id="camadas"></a>
### Camadas · kit `#camadas`

#### Painel de filtros · `v2/ui/filter-panel.tsx` · APP-553
```tsx
import { FilterChips, FilterOption, FilterSection, FilterSubhead } from "@/components/app/v2/ui/filter-panel";

<Sheet open={open} onOpenChange={setOpen}>…<SheetBody>
  <FilterSection title="Modalidade" active={1}>
    <FilterOption label="Híbrido" count="120" checked onCheckedChange={…} />
  </FilterSection>
</SheetBody>…</Sheet>
<FilterChips items={[{ key: "country:PT", label: "Portugal" }]} onRemove={…} onClear={…} ariaLabel="Filtros ativos" removeLabel={(l) => `Tirar o filtro ${l}`} clearLabel="Limpar filtros" />
```
- **O que é:** as peças de um painel de filtros com secções. O painel em si é um `Sheet` (à direita a partir de 900 px, ecrã inteiro no telemóvel), por isso a camada, o foco preso, Esc e o fundo vêm de lá.
- **`FilterSection({ title, active?, activeLabel?, defaultOpen?, children })`:** secção que recolhe: `h3` com botão de 44 px (`aria-expanded`, `aria-controls`), contagem de opções ativas numa pílula brand (escondida do leitor de ecrã, que lê `activeLabel`, ex. ", 2 ativos") e chevron que roda. Recolhida, as opções saem do DOM. Divisória fina entre secções.
- **`FilterOption({ label, count?, checked, onCheckedChange, hint? })`:** uma escolha como `Checkbox` com rótulo; a linha inteira é o alvo (44 px), a contagem à direita (números tabulares) faz parte do rótulo, por isso o leitor lê "Portugal, 120". `hint` é uma segunda linha em fg-3 ("12 patrocinam"). Uma opção com 0 fica (explica porque a lista ficaria vazia), em fg-3.
- **`FilterSubhead`:** subtítulo de grupo dentro de uma secção (legenda em fg-3), por exemplo "Sem visto para ti" / "Precisas de visto" na lista de países.
- **`FilterChips({ items, onRemove, onClear, ariaLabel, removeLabel, clearLabel })`:** os filtros ativos por cima da lista: `ul` com nome, cada chip é um botão (32 px, alvo alargado a 44) com × que tira esse filtro ("Tirar o filtro Portugal"), e "Limpar filtros" (`link`) no fim. Sem itens não desenha nada. Depois de tirar um, o ecrã move o foco para o chip seguinte, ou para o botão Filtros.
- **Quando usar:** filtros com várias secções e contagens (Vagas). **Quando não usar:** uma só escolha de vista (é o `Segmented`), um filtro de poucos estados com número grande (são os `CountFilters`).

#### Sheet (painel) · `v2/ui/sheet.tsx`
```tsx
const panel = useUrlLayer("job");
<Sheet open={panel.isOpen} onOpenChange={panel.onOpenChange}>
  <SheetContent>
    <SheetHeader><SheetTitle>{job.title}</SheetTitle><SheetDescription>{job.company}</SheetDescription></SheetHeader>
    <SheetBody>…</SheetBody>
    <SheetFooter><Button block size="lg">Preparar CV e mensagem com IA</Button></SheetFooter>
  </SheetContent>
</Sheet>
```
- **`size="wide"`** (APP-532 D): até 1160 px (`.v2-sheet--wide`), para um editor com pré-visualização ao lado (o editor de CV). Abaixo de 900 px é ecrã inteiro, como qualquer painel.
- **Exports:** `Sheet`, `SheetTrigger`, `SheetClose`, `SheetContent`, `SheetHeader` (com o botão fechar), `SheetTitle`, `SheetDescription`, `SheetBody` e `SheetFooter`.
- **Tamanho:** no desktop, 560 px à direita; abaixo de 900 px, ecrã inteiro a entrar de baixo.
- **Foco:** vai para o título (ou para um elemento com `data-v2-autofocus`), fica preso no painel e volta ao elemento de origem. Se esse elemento já não existir, vai para o recurso da página. O título (`tabIndex=-1`, não interativo) recebe o foco só para o leitor de ecrã começar ali: **não desenha anel de foco** (APP-517; um anel colado ao texto parecia um campo).
- **Fechar e rodapé:** Esc e o clique no fundo fecham. O rodapé respeita a área segura do telemóvel e o fundo usa `--v2-surface-raised`.
- **Quando usar:** para o detalhe de um objeto (vaga, candidatura, plataforma), sempre com `useUrlLayer`.

#### Dialog · `v2/ui/dialog.tsx`
```tsx
<Dialog open={open} onOpenChange={setOpen}>
  <DialogContent>
    <DialogHeader><DialogTitle>Registar</DialogTitle></DialogHeader>
    …
    <DialogFooter><Button>Guardar</Button></DialogFooter>
  </DialogContent>
</Dialog>
```
- **Exports:** `Dialog`, `DialogTrigger`, `DialogClose`, `DialogContent` (com as opções `wide` e `initialFocus`), `DialogHeader` (com `hideClose?`), `DialogTitle`, `DialogDescription` e `DialogFooter`; `dialogFocusTarget(root, initialFocus)` (pura, testada) e o tipo `DialogInitialFocus`.
- **Foco ao abrir:** por omissão o título (`initialFocus="title"`). Num diálogo com **um só campo** (meta, nota curta), `initialFocus="field"` põe o cursor no elemento com `data-v2-autofocus` (se faltar, volta ao título). Decisão do Lead, APP-526 QA M5. Kit: `#camadas`, "Um só campo (initialFocus)".
- **Tamanho:** no desktop, centrado com 460 px (860 px com `wide`); abaixo de 900 px, folha de baixo com pega.
- **Quando usar:** para uma tarefa curta (Registar, comparar, editar uma meta).
- **Quando não usar:** para mostrar o detalhe de um objeto (usar `Sheet`) ou para confirmar ações reversíveis (usar `useUndoable`).

#### AlertDialog · `v2/ui/alert-dialog.tsx`
```tsx
<AlertDialog trigger={<Button variant="ghost">Apagar CV</Button>} title={`Apagar "${cv.name}"?`}
  description="Está ligado a 1 candidatura, que fica sem CV. Não dá para desfazer." confirmLabel="Apagar CV" onConfirm={() => deleteCv(cv.id)} />
```
- **Só para três casos:** apagar um CV inteiro, apagar a conta e cancelar a subscrição. Mais um, aprovado pelo Lead (APP-529): fechar um formulário longo com alterações por guardar ("Sair sem guardar?" no editor do Perfil); o botão voltar do browser fecha sem perguntar, mas guarda o rascunho.
- **Comportamento:** o foco começa em Cancelar. Se `onConfirm` for assíncrono, o botão mostra que está a carregar e o diálogo só fecha quando a ação termina (se lançar um erro, fica aberto). Um segundo clique enquanto a ação corre é ignorado (APP-530 QA M1).
- **`children` e `confirmDisabledReason`** (APP-532): conteúdo extra entre a frase e os botões (um só controlo, por exemplo o e-mail escrito que confirma apagar a conta) e, enquanto houver motivo, a ação fica indisponível com o motivo por baixo ("Escreve o e-mail da tua conta para confirmar."). A pergunta continua a ser sim ou não.
- Sem `stacked`: a opção temporária do APP-530 (por cima do modal v1 do editor de CV) saiu com a ponte no APP-532 D.

#### Menu · `v2/ui/menu.tsx`
```tsx
<Menu>
  <MenuTrigger asChild><Button variant="icon" aria-label="Mais ações"><Ellipsis aria-hidden /></Button></MenuTrigger>
  <MenuContent>
    <MenuLabel>Mover para</MenuLabel>
    <MenuItem icon={<Pencil />}>Editar</MenuItem>
    <MenuSeparator />
    <MenuItem danger icon={<Trash2 />} onSelect={remove}>Apagar</MenuItem>
  </MenuContent>
</Menu>
```
- **Exports:** `Menu` (não modal por omissão), `MenuTrigger`, `MenuContent` (alinhado ao fim), `MenuItem` (com `icon` e `danger`), `MenuCheckboxItem`, `MenuRadioGroup`, `MenuRadioItem`, `MenuLabel`, `MenuSeparator` e `MenuGroup`.
- **Quando usar:** ⋯ das linhas e dos cabeçalhos, Filtros, Alertas, "Mover para…" e Ferramentas.

#### CommandDialog · `v2/ui/command-dialog.tsx` · APP-514
```tsx
import { CommandDialog, commandMatches, type CommandGroup } from "@/components/app/v2/ui/command-dialog";

const groups: CommandGroup[] = commandMatches(
  [
    { id: "go", label: c.groups.destinations, items: [{ id: "today", label: c.nav.today, icon: <Sun />, onSelect: () => router.push(base) }] },
    { id: "apps", label: c.groups.applications, items: serverRows, filter: false },
  ],
  query,
  { max: 5 },
);
<CommandDialog open={open} onOpenChange={setOpen} title={c.title} placeholder={c.placeholder} query={query} onQueryChange={setQuery} groups={groups} emptyText={c.empty} loading={searching} loadingText={c.searching} />
```
- **O que é:** caixa de pesquisa sobre comandos agrupados (o ⌘K do shell). Combobox ARIA 1.2 (o input) que controla uma listbox com grupos; `aria-activedescendant` segue ↓/↑ (dá a volta e salta itens desligados), Enter executa, Esc fecha. O foco fica sempre no input.
- **Exports:** `CommandDialog`, os tipos `CommandItem` (`id`, `label`, `description?`, `icon?`, `keywords?`, `disabled?`, `onSelect`) e `CommandGroup` (`id`, `label`, `items`, `filter?`), e as funções puras `commandMatches(groups, query, { max })` (filtro sem acentos nem maiúsculas sobre `label`, `description` e `keywords`; grupos vazios saem; `filter: false` para resultados já filtrados no servidor) e `commandStep(items, from, dir)`.
- **Comportamento:** quem chama filtra e passa os grupos; o item ativo volta ao primeiro sempre que os resultados mudam. O número de resultados é anunciado numa região `aria-live` (textos `results`/`resultsOne` da copy das camadas). `loading` mostra o texto de procura em vez do vazio.
- **Layout:** o mesmo `Dialog`. No desktop: 600 px, preso a 12vh do topo e com altura fixa, para não saltar enquanto os resultados mudam. Abaixo de 900 px: folha de baixo com 85dvh, input a 16 px e itens de 48 px.
- **Quando usar:** pesquisa global de comandos e destinos. **Quando não usar:** escolher um valor num formulário (é o `Combobox`) ou filtrar uma lista que está no ecrã (é um `Input` na barra da lista).

#### Toast · `v2/ui/toast.tsx`

**Teclado (APP-537):** os avisos vivem na região "Avisos" no fim da página; **Alt+T** (atalho do sonner, dito no nome da região) leva o foco até eles e Tab percorre as ações. O relógio pára com foco ou rato dentro e com uma camada aberta. Depois de "Desfazer", o foco vai para o alvo de `focusAfterUndo` e fica lá (ver `focus-return.ts`).
```tsx
import { toast } from "@/components/app/v2/ui/toast";
toast("Guardada em Candidaturas");
toast.success("Ganho registado");
toast.error("Não foi possível guardar", { action: { label: "Tentar outra vez", onClick: retry } });
```
- **Duração e posição:** dura 3,2 s. Com ação ("Desfazer", "Tentar outra vez"), **8 s de tempo não atendido** (APP-520 QA I3): o relógio para enquanto o rato ou o foco estão dentro dos avisos e enquanto há uma camada modal aberta (Sheet, Dialog, AlertDialog: por exemplo o diálogo de contratação logo a seguir a mover), e continua com o tempo que faltava quando todos os motivos passam (`v2/hooks/toast-timers.ts`, `createToastTimers`, testado; o sonner recebe `duration: Infinity` e quem fecha é este relógio). Fica no canto inferior direito no desktop e acima da barra inferior no telemóvel. Com uma `FloatingBar` visível, sobe a altura da barra + 8 px (APP-518).
- **Com uma camada aberta** (APP-543), os avisos continuam clicáveis por cima do scrim e nunca tapam o cabeçalho de um painel:
  - **Dialog ou AlertDialog** (ao centro): topo do ecrã, por baixo da barra de topo.
  - **Sheet lateral com espaço à esquerda** (≥ largura do aviso + 2 × 24 px, por exemplo a 1440): em baixo, centrado na área livre à esquerda do painel, fora dele.
  - **Sheet sem esse espaço** (ecrã inteiro no telemóvel e no tablet, ou uma janela de computador estreita): logo acima do rodapé fixo do painel; sem rodapé, a 16 px do fundo.
  - A regra é uma função pura, `layerToastPlacement(layer, viewport)` em `v2/hooks/toast-layer.ts`, testada; o `ToasterV2` lê a camada aberta do DOM (`readOpenLayer`) e acrescenta a classe `v2-toaster--top | --beside-sheet | --above-footer`. Demo no kit: Painel (Sheet) → Guardar.
- **Camadas e cliques nos avisos:** Um Desfazer pendente nunca se perde. `useLayerOpen()` (no mesmo ficheiro) diz se há uma camada aberta; as camadas ignoram cliques e foco vindos de um aviso (`keepLayerOnToast` e `withToastGuard` em `v2/hooks/toast-layer.ts`), por isso clicar num aviso não fecha o diálogo.
- **`ToasterV2`:** já está montado no layout raiz, para quem está em v2.
- **Importação:** nunca se importa `toast` de `"sonner"` diretamente no v2.
- **Para apagar ou mudar estado:** usar `useUndoable`, que cria o aviso com Desfazer.
- **Ação secundária** (APP-527): `toast(msg, { action, secondary })` mostra um segundo botão, mais discreto (texto na cor do aviso), antes da ação principal; precisa de `action` e partilha o mesmo relógio. No `useUndoable`: `secondaryAction: { label: "Ver", onClick }`, que não desfaz (ex.: "Marcado como pago · passou para hoje (27 nov)" · Ver · Desfazer). Uma só secundária; para mais, é uma página, não um aviso.

#### FloatingBar · `v2/ui/floating-bar.tsx` · APP-518
```tsx
import { FloatingBar } from "@/components/app/v2/ui/floating-bar";

<FloatingBar open={picked.length > 0} label="Vagas para comparar">
  <span className="num" aria-live="polite">2 de 3 selecionadas</span>
  <Button variant="ghost" size="sm" onClick={clear}>Limpar</Button>
  <Button variant="secondary" size="sm" onClick={compare}>Comparar</Button>
</FloatingBar>
```
- **O que é:** barra pequena e invertida (fundo `--v2-fg`, texto `--v2-bg`, raio 14, `--v2-shadow-pop`) para uma seleção que a página está a construir. Kit: `#camadas`, "Barra flutuante".
- **Props:** `open` (renderiza só com seleção), `label` (nome da região, `role="region"`), `children`, `className`.
- **Sticky, não fixa:** fica no fim do conteúdo a que pertence e cola ao fundo do ecrã enquanto esse conteúdo faz scroll; quando o conteúdo acaba, a barra acaba com ele, por isso **nunca tapa a última linha** (sem espaçador). Põe-na como último filho do contentor da lista.
- **Posição:** 24 px do fundo no desktop; no telemóvel e no tablet acima da barra inferior e do botão + (`data-app-fab`), com a área segura.
- **Com uma camada aberta** (Sheet, Dialog, AlertDialog): `inert` e invisível, nem se lê nem recebe Tab.
- **Avisos por cima dela:** enquanto está visível, escreve a sua altura em `<body data-app-fbar>` (lida por `useAppFloatingBar()`, em `v2/hooks/use-app-width.ts`), e o `ToasterV2` sobe os avisos essa altura + 8 px. Um "Desfazer" nunca tapa "Comparar".
- **Motion:** entra com translateY 20 → 0 em `--v2-dur-base` (`v2-fbar-in`); com reduzir movimento, aparece.
- **Alvos no telemóvel:** os botões de tamanho normal têm 44 px pela regra da biblioteca; um botão `icon` pequeno dentro da barra mantém o aspeto mas ganha uma área de toque de 44 px (`::after`).
- **Botões dentro:** `ghost` e `icon` leem na cor do fundo da página; `secondary` é um botão cheio com `--v2-bg`; desligados com fundo translúcido. Anuncia as mudanças com um texto `aria-live` teu, dentro da barra.
- **Quando usar:** ações sobre uma seleção de vários itens (comparar vagas; no futuro, mover várias candidaturas). **Quando não usar:** a ação principal do ecrã (é o `PageHeader`) ou avisos (é o `toast`).

#### Tip · `v2/ui/tip.tsx` · APP-536
```tsx
const tip = useTipProps("compare-jobs", locale, { jobsVisible: jobs.length, jobsSelectable: true });
<Tip {...tip} side="right" align="start"><Checkbox … /></Tip>
```
- **O que é:** uma dica pequena, inversa (fundo e texto do aviso, AA nos dois temas), de 280 px, ao lado de **um** controlo, mostrada **uma vez por conta** para o ensinar. Seta para o alvo, texto até 12 palavras e um "Percebi" (`--v2-toast-action`, 44 px no telemóvel).
- **Comportamento:** `role="dialog"` não modal que **não tira o foco** (a página continua a funcionar); o texto é anunciado pela região `role="status"` do `TipsProvider`. Fecha com "Percebi", Esc, um clique no alvo ou fora — qualquer fecho conta como vista. Entra com `v2-pop` em `--v2-dur-quick`; com reduzir movimento, aparece.
- **Colocação (APP-535/536 QA I2):** `side` é a preferência. Ao abrir, a dica mede-se e `pickTipPlacement` (`v2/ui/tip-placement.ts`, testado) escolhe o primeiro lado (preferido, depois direita, esquerda, baixo, cima) e o primeiro deslize ao longo desse lado (passos de 8 px, até 200; `tipBox` dá a caixa de cada tentativa) que caiba no ecrã, **fique ao nível do alvo** (a seta aponta sempre para ele) e **não tape nenhum outro controlo focável nem o título da página** (`TIP_AVOID_SELECTOR`). Quando todos os sítios tapam alguma coisa (telemóvel, páginas densas), ganha o que tapa menos: cada obstáculo (`Obstacle`) pesa 10 se for controlo e 1 se for o bloco do título (`TIP_HEADING_SELECTOR`); como o texto deixa passar cliques, um controlo tapado continua a funcionar. No primeiro frame fica invisível, para não saltar. Nada serve → lado preferido.
- **Cliques:** só o "Percebi" recebe o ponteiro (`pointer-events: none` no resto): um clique num controlo por baixo do texto passa para ele, e o clique fora fecha a dica.
- **Quem decide quando abre:** `useTip` / `useTipProps` (§6) e o `TipsProvider` do shell. **Quando não usar:** explicações longas ou de vários passos (não há tours), avisos de erro (é o `toast`), ou ajuda permanente (é o texto `meta` do campo).

#### Celebrate · `v2/ui/celebrate.tsx` + `v2/celebrate/celebrations.tsx` · APP-535
```tsx
// Ecrãs: disparam o evento de sempre ou chamam celebrate(); quem decide é o servidor.
void celebrate("first-application", null, locale);
notifyMoneySaved(); // depois de guardar um ganho pago
```
- **O que é:** confetti só em CSS (36 peças, `--v2-dur-celebrate`, cores dos tokens: brand, violeta, oferta, teste, neutro) + um aviso com o ícone party-popper. Decorativo: `aria-hidden`, `pointer-events: none`, nunca rouba o foco, fica por baixo dos avisos (`--v2-z-celebrate`) e sai do DOM aos 1,3 s. Com reduzir movimento não há confetti, só o aviso (anunciado uma vez pelo toaster).
- **Quando:** três momentos raros, cada um uma só vez (guardado em `uiTips.celebrated`): candidatura que passa a Oferta (`offer:<id>`, uma vez por candidatura), meta do mês atingida pela primeira vez nesse mês (`goal:YYYY-MM`, mês no fuso da conta, os mesmos números do Resumo) e a primeira candidatura da conta (`first-application`, só com uma candidatura criada há menos de 10 min).
- **Quem decide:** contas só de leitura não celebram (`forbidden`). Uma chave já celebrada sai logo, sem contas. A action `claimCelebration(kind, ref)` verifica no servidor (a candidatura é da conta e está em Oferta; a meta está atingida; a conta tem uma só candidatura recente) e grava a chave; a referência do browser só serve para a Oferta (o mês é sempre o do servidor). Já celebrado → nada extra (o aviso normal da ação já apareceu).
- **API:** `playCelebration(message)` (biblioteca: confetti + aviso, usado no kit "Testar celebração"); `playConfetti()` (só o confetti, APP-554, para o diálogo do marco); `CelebrationLayer` (o overlay, montado pelo `CelebrationHost` do shell); `celebrate(kind, ref, locale)` e `notifyMoneySaved()` em `v2/celebrate/`. Gatilhos ligados: `APPLICATION_OFFER_EVENT` (Candidaturas), `CAPTURE_SAVED_EVENT` (Registar ganho e candidatura), `MONEY_SAVED_EVENT` (Movimentos: novo, editar, marcar como pago), Guardar / Já me candidatei no painel da vaga.
- **Quando não usar:** confirmações normais (é o `toast`), metas intermédias, nada que aconteça mais de uma vez por mês. Sem som nem vibração (exceção APP-554: os marcos da gamificação tocam `playChime` só com "Sons" ligado em Definições).

<a id="progresso"></a>
### Progresso (gamificação) · kit `#progresso` · APP-554

Peças da gamificação "estilo Duolingo, sem culpa" (sequência diária pequena, meta semanal de qualidade, congelamentos, XP só por qualidade, 3 missões + baú, marcos, percurso). Só aparecem com o switch global `gamification` (off/preview/on, **off por omissão**) e enquanto a pessoa não escondeu tudo em Definições ("Mostrar progresso e metas"); com o switch desligado a App fica exatamente igual. Os números vêm sempre do servidor (`src/lib/app/gamification/service.ts`, regras puras e testadas em `engine.ts`).

#### BrandMark · `v2/ui/brand-mark.tsx`
```tsx
<span className="v2-logo" aria-hidden="true"><BrandMark /></span>
```
- **O que é:** a marca SOJI (Pedro 14/12): o avião de papel 3D em peluche, no lugar da letra "S". Enche o quadrado onde está (`.v2-logo` da barra lateral e do rail v3, `.v2-flow-mark` do assistente, `.v3-auth-mark` da entrada), que mantém tamanho e raio. Ficheiros em `public/app/brand/` (mark 64/128/256 em WebP + PNG, favicon 32/64, apple-touch 180); os ícones da App instalada (`public/app/icon-192/512.png`) e o cabeçalho dos e-mails (`MARK_URL` em `src/lib/mail/apple-layout.ts`) usam a mesma imagem.
- **Quando usar:** só como marca, ao lado do nome "SOJI" ou dentro de um link com `aria-label="SOJI"`. Decorativa (alt vazio). Para o coach com poses, usar `Mascot`.

#### Mascot · `v2/ui/mascot.tsx`
```tsx
<Mascot pose="consolar" size="sm" />            // decorativo (alt vazio, aria-hidden)
<Mascot pose="acenar" size="md" alt="Mascote SOJI a acenar" /> // só quando a imagem informa
```
- **O que é:** o avião de papel da SOJI, coach caloroso e divertido, sério nas rejeições. `MASCOT_POSES`: celebrar, pensar, consolar, lembrar, acenar, dormir (pausa), chama e bau. `MASCOT_SIZES`: `sm` 48 (notas), `coach` 88 (linha de coach, G1), `md` 80, `lg` 120 px (diálogo do marco); tamanho fixo, sem CLS; `srcset` 160w/320w para ficar nítido em ecrãs 2×. `<picture>` com WebP + PNG de 160 e 320 px em `public/app/mascot/` (`mascotSrc(pose, ext)`).
- **Quando usar:** linha de coach a 88 px no cartão de missões (pose pelo estado: lembrar, celebrar com o baú aberto, dormir em pausa) e no topo do Progresso (chama com sequência, dormir em pausa, consolar após rejeição, acenar no início); celebrar (diálogo do marco); bau (baú das missões). Nunca como ícone de botão nem acima de 160 px (para maior, vetorizar).

#### StreakFlame · `v2/ui/streak-flame.tsx`
`<StreakFlame days={5} state={streakState(todayDone, paused)} label="5 dias seguidos, tarefa de hoje feita" freezes={1} freezesLabel="1 congelamento" />`
- **Estados:** `done` (chama cheia âmbar), `pending` (só contorno), `paused` (lua, cinzento). O estado está na forma do ícone **e** no texto `label` (leitor de ecrã); nunca só na cor. `freezes` junta o floco de neve com quantos congelamentos estão guardados. `size="lg"` para Progresso (fundo `--v2-warn-soft`).
- **Barra de topo:** `GameBarChip` (`v2/shell/game-bar.tsx`, prop `bar`) é uma ligação para Progresso com a chama e "120 XP · nível 2" (o XP só a partir de 900 px). Os números vêm do layout do shell, calculados uma vez por pedido com a página (`gameView`, React `cache`), por isso qualquer ação que revalida a App atualiza a barra (M9). Em desktop há também o item **Progresso** na barra lateral (G8); no telemóvel ficam os 5 destinos da barra inferior e o Progresso abre pela chama e por Hoje.

#### ProgressRing com texto · `v2/ui/progress-ring.tsx`
- A meta da semana usa `ProgressRing size="lg" text="3/5"` ao lado da frase "3 de 5 ações de qualidade esta semana" (o anel é decorativo; a frase diz o número). Meta cumprida: o anel passa a verde (`[data-met]`).

#### MissionCard · `v2/ui/mission-card.tsx`
```tsx
<MissionCard doneLabel="Feita" items={[{ key: "view3", name: "Vê 3 vagas", done: false, progress: "1 de 3", href: "/pt/app/jobs" }]} chest={{ open: false, label: "Baú de hoje", text: "Completa as 3 para abrir o baú de hoje." }} />
```
- **O que é:** `coach` opcional (mascote a 88 px + uma frase: "Falta 1 para o baú de hoje. Vamos?"), as 3 missões do dia como `Row` (cada uma leva ao sítio onde se faz) dentro de uma `List`, e o baú por baixo (mascote `bau` + uma frase em `role="status"`). Feita = visto + "Feita" na meta (nada na ponta direita, onde o + tapa no telemóvel, G10; a linha do baú tem 72 px livres à direita abaixo de 560 px); em curso = "1 de 3". Baú aberto = +15 XP e uma dica do dia. O baú fechado fica esbatido; ao abrir tem um pequeno salto (`v2-game-pop`, nenhum com reduzir movimento).
- **Missões** (`missionsFor`, estáveis no dia): uma pequena (ver 3 vagas ou guardar 1), uma candidatura com CV ligado no momento da confirmação (G5) e uma terceira que roda (melhorar o CV com uma edição gravada que muda o conteúdo, atualizar um estado, a outra pequena). Nunca dependem de outros dados.

#### JourneyPath · `v2/ui/journey-path.tsx`
`<JourneyPath label="O teu percurso" nodes={[{ key, label, state: "done" | "current" | "todo", stateLabel }]} justUnlocked="first-interview" />`
- Lista ordenada vertical: feito (visto, índigo), próximo passo (realçado, `aria-current="step"`), por alcançar (bandeira neutra, G3: os passos não são cadeados sequenciais). Cada nó diz o estado em texto. `justUnlocked` faz o salto do nó acabado de desbloquear (o marco foi celebrado agora).

#### StreakCalendar · `v2/ui/streak-calendar.tsx`
- Tabela real (cabeçalhos dos dias, segunda primeiro) com as últimas 5 semanas e o nome do mês por cima (`month`, "novembro – dezembro" quando cruza, G4). Cada estado tem forma própria: feito (cheio com visto), congelado (floco), pausa (lua), sem atividade (anel tracejado, tom neutro, nunca vermelho), hoje (contorno forte). Cada célula tem o texto completo para leitores de ecrã ("1 dez: Feito"); a legenda repete as formas.

#### LevelMeter · `v2/ui/level-meter.tsx`
`<LevelMeter level="Nível 3" xp="340 XP" progress={45} left="Faltam 110 XP para o nível 4" />`
- Distintivo do nível, XP total, barra (`role="progressbar"` com `aria-valuetext` = a frase) e a frase do que falta. Níveis em `levelOf` (0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200, depois +800).

#### LeagueTable · `v2/ui/league-table.tsx` · fase 2
`<LeagueTable caption="Liga desta semana, por XP da liga" cols={{ rank, who, xp }} meLabel="Tu" pausedLabel="Em pausa" rows={[{ key, place: "2.º", pseudonym: "Cometa 17", avatar: "celebrar", xp: "125", me: true, paused: false }]} />`
- Uma liga anónima da semana como **tabela real** (legenda para leitores de ecrã, cabeçalhos de coluna, nome da linha = pseudónimo). Avatar = mascote (decorativo). A própria linha diz "Tu" em texto e tem fundo `--v2-brand-soft` (nunca só cor); em pausa mostra "Em pausa" em vez da posição. Rolagem horizontal própria se faltar espaço.
- **Quando usar:** só na Liga do Progresso. Nunca nomes, e-mails nem perfis: só o pseudónimo gerado (muda todas as semanas) e a XP da liga.

#### InviteLink · `v2/ui/invite-link.tsx` · fase 2
`<InviteLink url={url} label="O teu link de convite" copyLabel="Copiar link" onCopy={() => toast.success("Link copiado.")} />`
- Campo só de leitura (`Input` da biblioteca, seleciona tudo ao focar) com a etiqueta e o botão "Copiar". Se a área de transferência estiver bloqueada, o campo continua selecionável; o aviso é do chamador.

#### MascotSay · `v2/ui/mascot-say.tsx` · Avi fase 1 · kit `#avi`
```tsx
<MascotSay pose="pensar">Que tipo de trabalho procuras?</MascotSay>
<MascotSay pose="acenar" layout="stack" size="xl" live>Olá! Eu sou o Avi.</MascotSay>
```
- **O que é:** o Avi (nome da mascote, Pedro 15/12) a falar: `Mascot` decorativo + balão (`p.v2-say-bubble`) com a frase. `layout="side"` (omissão) põe o balão à direita com a ponta virada para o Avi; `stack` põe o balão por cima e o Avi centrado (ecrãs de celebração e boas-vindas), com um pequeno balançar só sem reduzir movimento. `size` é o de `Mascot` (`xl` 160 px, novo, só no layout empilhado). `live` põe `aria-live="polite"` no balão para frases que mudam; `id` deixa ligar o balão a um título.
- **Quando usar:** só no Primeiro voo (`/app/comecar`) e nas boas-vindas (`/app/bem-vindo`) por agora; na fase 2 substitui a linha de coach do Hoje/Caminho. Uma frase curta por ecrã; a pergunta real continua num título (`v2-sr-only`) para leitores de ecrã.

#### Ignite · `v2/ui/ignite.tsx` · Avi fase 1 · kit `#avi`
`<Ignite label="Arrasta para descolar" doneLabel="Dia 1!" done={done} onIgnite={() => setDone(true)} />`
- **O que é:** o "arrasta para descolar" (o "segura para acender" do Duolingo): pista com o avião como pega. Arrastar até `IGNITE_AT` (85 % da pista, `igniteShare` puro e testado) dispara `onIgnite`; largar antes volta ao início. A pega é um `button`: clique, Enter ou Espaço também disparam (teclado e leitores de ecrã nunca precisam de arrastar). Variáveis locais `--v2-ignite-share` (0–1, posta pelo componente) e `--v2-ignite-h` (altura, 56 px). Feito = pista âmbar cheia, texto escuro (contraste), `data-done`.
- **Quando usar:** só uma vez, no fim do Primeiro voo, para começar a sequência. Nunca para confirmar ações com consequências (pagar, apagar).

#### PathTrail · `v2/ui/path-trail.tsx` · Avi fase 2 · kit `#avi`
```tsx
<PathTrail units={units} startLabel="Começar" label="O teu caminho" onOpenChest={(key) => open(key)} busyChest={busy} />
```
- **O que é:** o Caminho (Hoje com o switch `avi_path`): unidades (`TrailUnit`: cabeçalho com `eyebrow`, `name`, `body`) com passos redondos em zigue-zague suave (`trailOffset`, −2…2, puro e testado; variáveis locais `--v2-trail-x` e `--v2-trail-node`) e baús entre eles. Cada estado tem forma **e** texto: feito (visto, índigo), próximo passo (estrela âmbar + balão "Começar", `aria-current="step"`), por fazer (ponto); baú fechado (cadeado), pronto (presente, é um `button`), aberto ou "Já conquistado" (caixa aberta). Só passos alcançados são ligações; os de mais à frente são texto (G3). `collapsed` + `summary` mostram só o cabeçalho (unidades feitas e as muito à frente); uma unidade com baú pronto nunca recolhe (o ecrã garante isso).
- **Quando usar:** só no Caminho do Hoje (`screens/today/path-today.tsx`). Os números, ligações e o abrir do baú vêm do servidor (`src/lib/app/avi/path.ts` + `openPathChest`).

#### LessonBar · `v2/ui/lesson-bar.tsx` · Avi fase 3 · kit `#avi`
```tsx
<LessonBar label="Progresso da candidatura" stepText="Passo 2 de 5 · Preparar" index={2} total={5} say="Estou a adaptar o teu CV…" pose="pensar" />
```
- **O que é:** a barra de lição em cima de um fluxo de vários passos (o diálogo de candidatura com o switch `avi_lesson`): um segmento por passo (feito verde, agora índigo, por fazer neutro), o passo em palavras e, opcional, a frase do Avi (`MascotSay` pequeno). `role="progressbar"` com `aria-valuetext` = o passo em palavras; o texto visível repetido fica `aria-hidden`. `lessonShare(index, total)` (puro, testado) dá `--v2-lesson-share` (0–1) para quem queira desenhar uma barra contínua.
- **Quando usar:** só em fluxos que são uma "lição" com fim claro (candidatura). Os passos vêm de `src/lib/app/avi/lesson.ts`. A cerimónia do fim (`screens/jobs/apply-lesson.tsx`) usa `MascotSay` + `StatStrip` + a lista do combo; o combo é só visual (XP e liga não mudam).

#### Fase 2 · liga, comparação e resumo (APP-554)
- **Liga** (Progresso › Liga, opcional): grupos de até 30 por divisão (Bronze → Diamante), por **XP da liga** da semana (nunca resultados, vistas, guardar nem baú). Semana de cada pessoa = segunda a domingo no seu fuso; a liga **fecha à segunda 12:00 UTC** (já é segunda em todos os fusos e o domingo terminou em quase todos). **Membros e tamanho fixados no início da semana:** "Entrar" só liga a opção; a colocação acontece no fecho seguinte (cron `app-game`), de uma vez, em ⌈n/30⌉ ligas iguais por divisão (40 pessoas → 2 ligas de 20, nunca 36 + 4). Até lá o ecrã diz "A tua liga começa na próxima segunda-feira". Pseudónimos únicos dentro da liga (gera outro se colidir), do id + semana, nunca do nome.
- **XP da liga:** conta só candidaturas abertas pelo fluxo de candidatura da App (`listingOpenedAt`, posto por «Abrir anúncio»/«Anúncio», ou o «Sim» confirmado depois disso), no máximo **5 por dia** (verificado na transação trancada), e follow-ups, entrevistas e rejeições com as regras da fase 1. Tudo o resto (manual, ou uma vaga do site guardada e marcada como candidatada sem abrir o anúncio) dá XP do jogo só nas **3 primeiras por dia** e **0 na liga** (as candidaturas pelo fluxo levam a marca `viaFlow` no livro: as que passam do limite de 5 da liga continuam a dar XP do jogo pelas suas regras e nunca gastam as 3 manuais) (`leagueXp` por linha do livro e por dia). No ecrã: a coluna diz "XP da liga"; por baixo do título, um `details` "Como funciona" explica o que conta; o texto refere os limites de 3 por dia (manuais) e 5 por dia (liga); com ações de qualidade na **semana da liga** mas 0 XP da liga aparece a dica "Abre o anúncio a partir da SOJI para a candidatura contar na liga."
- **Fecho:** atómico e retomável por liga (transação com reclamação `closedAt`; correr de novo não muda nada); XP, posição e resultado **congelados**. Top 20 % sobem, últimos 20 % descem, só com ≥ 10 pessoas **no início** da semana. **Empates partilham o resultado:** um empate só sobe se couber inteiro nos lugares de subida e tiver XP > 0 (um empate que transbordaria os lugares não sobe ninguém; uma liga calada toda empatada nunca sobe toda); só desce se o empate inteiro estiver nos últimos 20 %, e um empate a 0 XP com mais de uma pessoa nunca desce. Um último lugar sozinho a 0 XP desce. Tamanho e mínimo de 10 vêm sempre dos membros do início da semana (quem saiu ou está em pausa incluído).
- **Sair ou esconder a meio:** a pessoa continua na liga dessa semana com a XP do momento (congelada, fora da vista dos outros) e é classificada no fecho (descer aplica-se); fica fora da semana seguinte (quem escondeu volta quando mostrar o progresso). **Pausa** só mantém a divisão (sem competir) se começou antes da semana e cobre 4+ dias dela; uma pausa começada a meio não protege. Só essa pausa mostra "Em pausa"; uma já acabada não.
- **Comparação anónima** (switch `gamification_peers`, desligado): só contas com **e-mail verificado, 14+ dias e 3+ candidaturas em 90 dias**. Grupo só de valores controlados: profissão ESCO, senão a área do wizard (`targetRoles`, slug), + nível + tipo de trabalho; **nunca texto livre**. k ≥ 20. Valores grosseiros: candidaturas/semana arredondadas a 0,5; entrevistas como faixa ("1 entrevista em cada 8–10 candidaturas"), nunca zero exato ("menos de 1 em cada 20"). Se o grupo mudou em menos de 5 pessoas desde o último snapshot, os valores antigos ficam (impede isolar uma pessoa por diferença).
- **Resumo de segunda-feira** (Hoje, na segunda-feira da pessoa): a semana passada, cumprida ou "uma nova oportunidade", e um próximo passo. No e-mail semanal "Para ti" só para quem usa a v2 com o jogo ligado e visível; plurais em pt/en/es; semana toda em pausa → linha gentil ("Estiveste em pausa na semana passada. Que bom ver-te de volta!").
- **Convites:** saíram da fase 2 (07/12). Switch próprio `app_invites` e regras novas (1 mês grátis quando o amigo paga a 1.ª fatura, aplicado pelo livro de prolongamentos): ver «Convidar amigos» no §7.9. O link, o cookie `soji_ref` e os metadados `ref` do registo Supabase mantêm-se.

#### Regras (não reabrir sem motivo) · rondas de correções 1 e 2
- **Livro de eventos + resumo diário:** cada ação escreve uma linha em `ProGameEvent` (única por conta, tipo e referência: o mesmo evento nunca conta duas vezes) e soma ao resumo do dia (`ProGameDaily`) na mesma transação. Hoje, a barra de topo, o Progresso e o sino leem só o resumo e o estado, uma vez por pedido; **ver uma página nunca escreve**. Com o switch desligado nada corre (só a leitura de `AppSetting`, em cache por pedido).
- **Qualidade fixada no momento:** a candidatura conta "com CV" só se o CV (versão existente ou ficheiro importado existente) estava ligado quando passou a Candidatada; ligar depois não conta, apagar o CV depois não tira a XP. "Já te candidataste? Sim" passa a linha dessa mesma mudança a confirmada; desfazer a mudança apaga a linha (mudanças seguintes no quadro não ficam confirmadas).
- **Etapas:** XP uma vez por candidatura pela etapa mais alta (entrevista 40, oferta 50 no total) e conta uma vez para a meta; rejeição é um item à parte, no máximo 3 por dia com XP. Só numa candidatura antes confirmada como candidatada (linha de qualidade no livro), com sinais reais (aberta pelo anúncio ou ligada a uma vaga, criada há mais de 24 h) e no máximo **3 eventos de etapa por dia** (entrevista, oferta e rejeição juntas), verificado dentro da transação trancada. Os marcos de entrevista e oferta exigem o mesmo. Vale também no Grátis.
- **Apagar uma candidatura** desfaz só o que ela valia (XP, meta, missão "com CV"); a atividade do dia em que aconteceu fica, por isso apagar nunca parte a sequência nem gasta um congelamento. "Desfazer" repõe (e passa pelo caminho da meta). Marcos já mostrados ficam.
- **Importadas** (CSV) são histórico: nunca dão XP de etapa nem contam para a meta; um follow-up numa importada conta como atividade, sem XP.
- **Meta da semana:** um só sítio (`goalFn`): a meta escolhida (com histórico), senão a sugestão do wizard; o mesmo caminho de "meta cumprida" para todas as fontes (inclui "Sim, candidatei-me").
- **Follow-up:** só em Candidatada / Sem resposta, 5+ dias depois de candidatar, no máximo 1 por candidatura em 7 dias. Desfazer um follow-up devolve o `lastActiveDay` (o lembrete do dia volta a poder sair).
- **Sequência, congelamentos e semanas** são recalculados (replay) a partir do resumo, a começar no primeiro dia do jogo (nada é julgado para trás). Congelamento ganho ao cumprir a meta (máx. 2; com 2, "já tens o máximo"); um dia perdido com a sequência viva gasta um. Um dia só conta como pausa se a pausa cobriu o dia local inteiro; o histórico de pausas é completo; esconder em Definições conta como pausa. Uma pausa dura no máximo 4 semanas e nunca passa do saldo de 8 semanas em 12 meses que restava quando começou (acaba sozinha, com nota simpática no sino; uma pausa expirada fecha-se sem bloquear uma nova); com o saldo gasto, o botão explica o limite. Esconder o jogo congela sem limite e não gasta saldo. Em dias de pausa a sequência nunca cresce. Plurais com `Intl.PluralRules` (`pluralGame`). Nas semanas seguidas, uma semana com 3+ dias de pausa é neutra e há 1 semana de pausa automática por mês.
- **Semana cheia = meta cumprida** (G6): com o switch da recompensa ligado e uma subscrição Stripe ativa e paga (nunca trial nem Pro oferecido), 1 preparação IA extra por semana (`ProCredit JOB_PREP`), gasta depois da quota semanal (`jobPrepAllowance(..., extra)`, `spendsExtra`).
- **Marcos:** fila no estado (`celebrate`); um por visita, e só sai da fila quando o diálogo é fechado ou confirmado (`ackGameMilestone`); o ✕ chama-se "Fechar", distinto de "Continuar"; num `Dialog` v2 com a mascote a celebrar, título, dica, "Continuar" e uma ação útil; confetti só sem reduzir movimento (`playConfetti`). Uma conta antiga recebe o histórico como base, sem celebração, quando o estado é criado (na primeira ação).
- **Coach:** a frase segue o estado (pausa, rejeição, meta cumprida, sequência de 1–6, 7–29 e 30+ dias, tarefa de hoje por fazer); "Bom começo!" só no primeiro dia ou com a sequência a 0. Marco semanal: "4 semanas com a meta cumprida".
- **Sem culpa:** nunca "vais perder" nem "falhaste". Lembrete só no sino (lê só o estado), no máximo 1 por dia, pára depois de 3 dias sem resposta.
- **Som:** desligado por omissão; `playChime` só com "Sons" ligado (marcos e baú, uma vez por dia).

<a id="vazios"></a>
#### Trial · `v2/trial/trial-dialog.tsx` · APP-523
```tsx
const upgrade = useUpgrade();
<Button variant="link" onClick={() => upgrade.open()}>7 dias grátis</Button>
```
- **`TrialDialog({ open, onOpenChange, t, errors })`:** o único diálogo "7 dias de Pro, grátis" da App (painel da vaga, Hoje, ⌘K). Primário "Começar 7 dias grátis" chama a action `startTrial` (sem cartão) e atualiza a página; ghost "Agora não". Texto honesto (o que o Pro mostra; "Sem cartão. Acaba sozinho ao fim de 7 dias, sem pagamento."; nunca promessas de resultados, R8). Se a action devolve `full` (lugares do teste esgotados), a conta já ficou na lista de espera e o aviso diz isso (`t.waitlisted`). `returnFocus?` diz para onde volta o foco quando quem abriu já não existe (o ⌘K fecha-se antes: volta ao botão de pesquisa do topo). Tipo do texto: `TrialCopy` (`JOBS_COPY[l].v2.panel.trial`).
- **`UpgradeProvider({ config, children })`** montado pelo shell para Grátis e só leitura (`config` null nos planos pagos; tipo `UpgradeConfig`: `trialAvailable`, `billingHref`, `t`, `errors`). **`useUpgrade()`** devolve `{ open, trialAvailable }`: com a semana grátis por usar abre o diálogo; já usada, vai para a página do plano. Fora do provider (kit, testes) não faz nada.
- **⌘K:** as ferramentas pagas (`TOOL_FEATURE` em `v2/shell/palette-items.ts`: Dinheiro e as suas ferramentas, Agenda, Treino de entrevista, Versões de CV, Comparar vagas) aparecem no Grátis com cadeado e "Pro · 7 dias grátis" (só "Pro" quando a semana grátis já foi usada ou acabou, e aí levam à página do plano), e escolhê-las abre o `useUpgrade()`. Nunca escondidas, nunca cinzentas. O mesmo para a linha de convite: "7 dias grátis" ou "Ver o Pro".

### IA no CV · kit `#ia` · APP-557/558
<a id="ia-no-cv"></a>

Peças da IA no CV e na candidatura (spec `ESPECIFICACAO_IA_CV_MENSAGEM_2026-12-02.md` A2–A9). Regras comuns: **cada ação de IA diz o custo no saldo único antes de correr** (`costLine` em `src/lib/app/copy-ai-ui.ts`: "Gasta 1 preparação · restam N de 10 esta semana. Se falhar, não conta para o teu limite."; teste: "Usa a preparação incluída no teste"; teto mensal: a mensagem do servidor "A IA está em pausa por hoje; não gasta o teu limite."); estados honestos (fila real, "Não contou para o teu limite" + tentar outra vez); nada promete submissão; a IA só usa o que a pessoa escreveu.

#### AiChangeList · `v2/ui/ai-change-list.tsx`
`<AiChangeList items={[{ id, title, before: string[], after: string[], why, accepted }]} labels={ui.changes} onDecide={(id, accept) => …} busy={id} />`
- Um cartão por campo mudado (título, resumo, competências, pontos de cada função — os pontos de uma função são um só item porque a IA os reordena). Antes/Depois em texto (lista quando o campo é lista), "Porquê": a razão da IA quando a deu (REVIEW), senão o tipo de mudança ("Pontos reescritos e reordenados para a vaga.") — nunca uma razão inventada. `Segmented` Aceitar/Recusar por cartão; recusada fica com fundo `surface-2` e o texto "Recusada"; a decisão é anunciada (`aria-live`).
- Dados: `cvChanges`/`applyDecisions` (`src/lib/app/ai/changes.ts`, puros e testados) e `setChangeDecision` (`ai/decisions.ts`): recusar repõe esse campo **na versão nova** (a partir de `CvVersion.aiDoc` e do pai); a original nunca muda; a pontuação do verificador é recalculada (regras). Não se usa em traduções (tudo muda de propósito).

- **Ronda de correções 1:** `status` (o chamador anuncia o resultado só depois de o servidor responder; em erro volta atrás e anuncia o erro); `edited` (um cartão editado à mão no editor pede antes "As tuas edições manuais nesta função perdem-se"); `readOnly` (CV noutra língua que o original: decide-se inteiro com "Aceitar tudo" / "Recusar tudo", e "Recusar tudo" = candidatar com o CV original; FR/DE/IT sem pontuação mostram "Sem nota nesta língua (só PT/EN/ES)"). O "Porquê" é a razão do trabalhador (`report.changes[].why`) quando existe.

#### GapCard · `v2/ui/gap-card.tsx`
`<GapCard question="A vaga pede SQL e o teu CV não mostra. Tens?" why={…} value={{ has, where }} labels={ui.gaps} onChange={…} onCommit={…} />`
- O grupo tem a pergunta como nome (lida uma vez); os rádios têm um nome curto próprio (`labels.answerName`, "Tens esta experiência?").
- `error`: o servidor recusou ESTA resposta (contactos — `findPII`; ou instruções — `gapFactProblem`); aparece no `Field` dela, as outras respostas ficam e ela não conta como confirmada.
- Grupo com a pergunta como nome; `Segmented` "Sim, onde usei" / "Não"; com Sim, um `Field` de uma frase ("Onde usaste?"), guardado ao sair da caixa (erro "Escreve onde usaste." se ficar vazio). Nada entra no CV daqui: as respostas ficam em `JobPrep.gapAnswers` e "Gerar de novo com isto" (custo dito antes, 1 preparação) cria uma preparação nova com `confirmed` (factos que o servidor aceita como fonte nas verificações).

#### AiCostConfirm · `v2/ui/ai-cost-confirm.tsx`
`<AiCostConfirm title body cost confirmLabel cancelLabel onConfirm onCancel loading disabledReason />`
- Confirmação **inline** (funciona dentro de Dialog/Sheet sem empilhar modais): o que vai acontecer, a linha do custo, Cancelar / ação. Recebe o foco ao abrir; quem a abre devolve o foco ao gatilho ao cancelar. Fundo `brand-soft`. Para uma ação lançada de um menu usa-se dentro de um `Dialog` (`AiCostDialog` em `screens/profile/cv-ai-parts.tsx`).

#### FlagNote · `v2/ui/flag-note.tsx` · nomes por confirmar
`<FlagNote flags={[{ id, text, confirmed }]} labels={ui.flags} onConfirm={async (id) => ok} onEdit={(id) => …} />` · `<FlaggedText parts={splitFlagged(texto, flags)} label="nome por confirmar" />` · `<FlagNotice count={n} labels={ui.flags} />` · `<FlagMark label="nome por confirmar">X</FlagMark>` (a marca usada pelos outros dois)
- Nomes que a IA escreveu e o verificador não encontrou no CV (avisos suaves do trabalhador, `flags: [{ text, reason }]`): **nunca bloqueiam**. Cada nome aberto aparece marcado (`<mark>` com fundo, sublinhado tracejado e ícone, mais "nome por confirmar" para leitores de ecrã — nunca só cor) e tem um cartão "Confirma: «X» não aparece no teu CV. Mantém só se for verdade." com "Está certo" e "Editar".
- Em caixas editáveis (mensagem, carta) o texto não pode ser marcado: a linha "Nomes por confirmar: «X», «Y»" fica por cima do campo; "Editar" leva o foco ao campo. Nas mudanças do CV, `AiChangeList renderText` marca os nomes no "Depois" e no "Porquê".
- "Está certo" grava no servidor (`confirmAiFlag`, ids estáveis por item em `JobPrep.confirmedFlags` / `CvVersion.confirmedFlags`, `src/lib/app/ai/flags.ts`) e só então o cartão sai e o leitor de ecrã ouve "Confirmado: «X»." (erro → anunciado).
- Razões: `unknown_name`, `unknown_org` e `verifier` (o verificador não encontrou apoio no CV) são nomes por confirmar com o mesmo cartão. `not_verified` (o verificador não conseguiu verificar) é só uma linha calma, `<NotVerifiedLine text="Não conseguimos verificar este texto automaticamente; revê-o antes de usar." />`. Injeção nunca é mostrada à pessoa (só no diagnóstico do admin).
- `FlagNotice`: só informação ("Tens 2 nomes por confirmar."); "Abrir anúncio", PDF/Word e Copiar continuam disponíveis.

#### Onde se usam
- **Diálogo Candidatar** (APP-557): seletor de língua (EN/PT/ES/FR/DE/IT, a língua do anúncio pré-escolhida por `detectLanguage` da descrição, com a dica "Língua do anúncio"); a linha do saldo único; no teste "1 preparação incluída no teste" e, depois de usada, o convite honesto ao Pro; **sem CV** a opção IA fica bloqueada com "Primeiro, o teu CV" e os dois caminhos ("Criar o meu CV" / "Carregar CV" → Perfil `?cv-start=create|upload#cvs`). Revisão: Mensagem (editável, `Textarea`, guardada ao sair) e CV (diff por campo com AiChangeList, pontuação antes → depois, lacunas com GapCard, "Gerar de novo com isto"); "Fazer carta de apresentação completa" (custo primeiro, estados da fila, falhou → "Não contou…" + tentar outra vez, pronta → editável + Copiar); PDF/Word/Copiar; "Abrir anúncio" como no APP-552.
- **Consentimento (ronda 1, QA I2):** nunca é enviado pela pessoa. Carta, "Gerar de novo com isto" e "Melhorar de novo" mostram a caixa de consentimento dentro do `AiCostConfirm` quando falta; o servidor só o grava depois de o pedido passar todas as verificações.
- **Carta:** Copiar, "PDF da carta" e "Word da carta" (`/app/cv/letter/<id>?format=pdf|docx`, os mesmos renderizadores do CV: nome e email no topo, parágrafos, sem título de secção).
- **Contactos retirados:** com um resultado de IA, `redactedLine` ("Removemos N contactos do texto enviado à IA.").
- **Perfil › Os teus CVs** (APP-558): sem CV, duas escolhas claras ("Carregar CV" PDF/Word, "Criar o meu CV"); "Criar o meu CV" é uma `Sheet` com passos (função e anos, experiências com empresa/cargo/datas/o que fazias/resultados com números que saibas, formação, competências, línguas, rever), preenchida a partir do perfil, rascunho local por conta (`soji-cv-create-draft:<conta>`, só depois de a pessoa editar, "Apagar rascunho", apagado ao sair da conta e quando outra conta abre o Perfil; `v2/hooks/cv-drafts.ts`), datas MM/AAAA com teclado numérico (a "/" entra sozinha depois do mês; "032021", "3/2021" e "03-2021" ficam "03/2021" — `formatMonthInput`; o valor enviado é sempre o normalizado), respostas estruturadas (`CreateAnswersStructured`, um campo por facto), cada passo é um `form` com validação nativa do `Field` (foco no primeiro inválido) e foco no título a cada passo; no fim o custo e CREATE (o servidor do APP-556 envia só as respostas, verifica-as com a lista de factos permitidos e com o `findPII` único, e pede o consentimento da IA, o plano — Pro ou a semana grátis, pelo saldo — e o limite de versões). As duas escolhas sem CV são `button.v2-ai-choice` (cartão de duas linhas). As respostas "onde usei" das lacunas, os factos confirmados e as respostas às perguntas de reforço passam pelo mesmo `findPII` antes de qualquer pedido. "Melhorar o meu CV" pede confirmação com o custo; em "O que a IA mudou": AiChangeList, pontuação antes → depois e 3–5 perguntas para números reais (`reinforceQuestions`, regras sobre os pontos sem números; num CV criado, as perguntas da própria IA) com "Melhorar de novo com as respostas" (REVIEW com `input.answers`, 1 preparação). "Traduzir com IA" mostra o custo no diálogo.

### Aura Pro · kit `#aura` · 04/12
- **O que é:** luz azul suave (CSS, sem imagens) que marca o que é Pro e a IA a trabalhar. Tudo o resto da App fica liso.
- **Classes:** `.v2-aura` (canto superior direito; `--top`, `--left`, `--bottom` mudam a origem; `--soft` mais fraca; `--breathe` respira devagar, parada com "reduzir movimento"); `.v2-aura-cta` no `Button variant="primary"` (gradiente + ponto de luz, repetido em hover/pressionado); `.v2-glass` (nota lateral do plano grátis e da quota de IA); `.v2-row--invite` (brilho nas linhas de convite Pro); `.v2-pro-chip` no `Chip tone="brand"` com cadeado (itens bloqueados); `.v2-aura-word` (uma palavra de um título).
- **Onde:** modal Pro do fim do assistente (`DialogContent blurBackdrop`, fundo desfocado), diálogo do teste grátis, painel do plano (oferta/teste), linhas de convite, nota lateral, selo Pro em vagas e CVs bloqueados, progresso da IA no Candidatar e carta em preparação. No site, `/pro` usa `.pro-aura` e `.pro-aura-word` (globals.css).
- **Regras:** uma aura por ecrã; o texto nunca fica no ponto mais claro; em `Dialog`/`Sheet` a aura não muda posição nem overflow (o seletor exclui `.v2-dialog`/`.v2-sheet`); "reduzir transparência" troca por cor sólida suave; alto contraste desliga tudo.

### Vazios e carregamento · kit `#vazios`

#### EmptyState · `v2/ui/empty-state.tsx`
```tsx
<EmptyState illustration="jobs-saved" title="Ainda não guardaste vagas"
  body="Toca em Guardar numa vaga e ela aparece aqui, com lembrete para te candidatares."
  primary={{ label: "Ver vagas para ti", href: "/app/jobs?view=foryou" }}
  secondary={{ label: "Adicionar à mão", onClick: openCapture }} />
```
- **Composição:** ilustração, título, uma frase, no máximo um primário e um secundário discreto (`ghost` ou `link`). Os tipos impedem ter dois primários.
- **Onde se põe:** dentro de uma `List` ou `Panel`, ou diretamente na página.
- **Título:** `headingLevel` 2 por omissão, 3 dentro de secções, 1 quando é o único conteúdo da página (not-found da App, APP-545).

#### Illustration · `v2/ui/illustration.tsx`
- **Uso:** `<Illustration name="money" />`.
- **Nomes:** `jobs-saved`, `applications`, `money`, `hours`, `prep`, `notifications`, `offline`.
- **Arte:** as 7 finais do Pedro (APP-542), em PNG transparente de 296×224 (2× de 148×112), todas na mesma escala, em `public/app/ill/<nome>-{light,dark}.png`. Claro: traço `#3f3f48`, acento `#2f5fe0`. Escuro: traço `#a0a0aa`, acento `#6b70f5`. Decorativas (`aria-hidden`, `alt=""`).
- **Acento:** um elemento índigo por ilustração; a `jobs-saved` tem marcador e estrela em índigo, como foi desenhada (DECISIONS 26/11).
- **Tema sem piscar:** o componente desenha as duas imagens, ambas carregadas logo (sem `loading="lazy"`), e o CSS mostra a do tema atual. Uma imagem lazy escondida nunca é pedida, por isso a 1.ª troca de tema mostrava a caixa vazia. Custo: ~5 KB a mais por vazio.
- **Trocar ou acrescentar uma ilustração:** gerar a arte clara e escura com os prompts da auditoria (§7), recortar com `ilustracoes-finais/recortar.py` (mesma escala), pôr os dois PNG em `public/app/ill/` e acrescentar o nome a `IllustrationName` e `ILLUSTRATIONS`. O teste confirma ficheiros, 296×224 e peso total ≤ 500 KB.
- **Desenho em código (`kind: "inline"`):** continua possível; o teste obriga a traço `currentColor` de 2 px, um só elemento `--v2-brand`, sem texto nem cores escritas à mão.

#### Skeleton, RowSkeleton e LoadingStatus · `v2/ui/skeleton.tsx`
```tsx
const show = useDelayedFlag(loading);
<LoadingStatus loading={show} label="A carregar…" />
<List aria-busy={loading || undefined}>{show ? <RowSkeleton count={3} /> : rows}</List>
```
- **Quando aparece:** o skeleton só aparece se a espera passar 300 ms (`useDelayedFlag`).
- **Forma:** o `RowSkeleton` tem exatamente a caixa de uma `Row`.
- **Leitores de ecrã:** o skeleton está escondido deles. O anúncio é feito pelo `LoadingStatus`, uma região que existe sempre, e o contentor leva `aria-busy`.

#### Skeletons por forma e PageSkeleton · `v2/ui/skeleton.tsx` · APP-545
```tsx
<StatStripSkeleton count={3} bar />            // a moldura exata do StatStrip
<ChartSkeleton bars={8} height={120} />        // barras do BarChart (alturas fixas por índice)
<PanelSkeleton lines={5} chips={2} framed />   // corpo de um Sheet ou de um Panel
<FormSkeleton fields={3} />                    // rótulo + controlo (44 px no estreito)
<PageSkeleton header="page" tabs={3} actions blocks={[{ kind: "stats" }, { kind: "rows", count: 4 }]} aside={[…]} />
```
- **Regra (decisão do Pedro, 27/11):** tudo o que carrega mostra um skeleton **na forma real** do conteúdo, **só depois de 300 ms** (`useDelayedFlag`). Os botões mostram o seu próprio "a carregar" logo (`loading`).
- **`PageSkeleton`:** cabeçalho (`page`, `greeting`, `avatar`, `back`, `none`), separadores, ação à direita e blocos (`rows`, `stats`, `chart`, `panel`, `form`, `toolbar`, `filters`, `grid`), com coluna lateral opcional. Nada focável lá dentro.
- **Navegação entre páginas (shell, `v2/shell/nav-pending.tsx`):** um clique num link interno (fase de captura, antes do `Link` do Next) ou um `announceNav(href)` antes de `router.push` (`v2/hooks/nav-event.ts`) marcam o `<main>` com `data-nav-pending`: a página antiga esbate-se logo (80 ms de atraso para não piscar em navegações rápidas) e, passados 300 ms, um skeleton opaco da página de destino cobre-a em posição absoluta (nada se mexe por baixo: CLS 0). O destino vem de `routeSkeleton(path)` (`nav-pending-logic.ts`, com testes). Acaba quando o endereço muda, no voltar/avançar do browser ou ao fim de 15 s.
- **Separadores do servidor na mesma página** (`?tab=`, `?p=`, `?t=`, `?y=`): só o contentor marcado com `data-v2-pending-scope` se esbate e é coberto (Dinheiro, Relatório). Parâmetros tratados no browser (camadas `?job=`, `?app=`…, filtros `view`, `q`, `f`, `st`) não contam.
- **Sem `loading.tsx` por rota:** o shell v2 já faz esse papel (página antiga esbatida, depois o skeleton do destino; decisão do Lead, APP-545).
- **Ver os skeletons em desenvolvimento:** `?slow=800` em qualquer URL da App liga um atraso artificial (cookie `v2slow`, máx. 5 s) nas páginas e server actions; `?slow=0` desliga. Só com `NODE_ENV=development` (`src/lib/app/dev-slow.ts`, testado).
- **Cancelar e foco:** um clique só inicia o pendente no tick seguinte, e só se ninguém o segurou: o guarda de alterações por guardar chama `cancelNav()`. Em código usa-se `useNavigate()` (`hooks/use-navigate.ts`: `nav.push`/`nav.replace` anunciam e navegam); um teste proíbe `router.push`/`router.replace` nos ficheiros v2 (lista branca: o próprio hook, `useUrlLayer` e o onboarding). Com o pendente, a página antiga fica `inert`; se o foco estava lá (ou no `<body>`), passa para o `<main>`, rotulado "A carregar <destino>…"; no voltar do browser a meio, o foco também vai para o `<main>`.
- **Página que não existe dentro da App:** `(shell)/[...missing]` chama `notFound()` e o `(shell)/not-found.tsx` mostra um `EmptyState` (ilustração `offline`, "Esta página não existe", "Ir para Hoje", `h1`).
- **Onde já há skeleton:** navegação (todas as páginas), separadores do Dinheiro e anos do Relatório, painéis da vaga, da candidatura e da plataforma, comparar vagas, Registar, lista de Vagas, CVs, mês/semana/lista da Agenda, notificações (1.ª abertura), resultados do ⌘K, nota do movimento ao editar, primeiros matches do onboarding.

### Registar · `v2/capture/` · APP-513

Uma só porta para registar um ganho, horas, uma candidatura ou um lembrete, a partir de qualquer ecrã: botão **Registar** da sidebar, **+** no telemóvel, tecla **N**, ou uma ação de ecrã (`openCapture("horas", { platform: "Outlier" })` numa linha de plataforma).

- **Diálogo** (`capture-dialog.tsx`): `Dialog` (folha de baixo abaixo de 900 px), título com a dica "atalho N" só em ecrã largo, `Segmented` em largura total para o tipo, formulário que troca com `v2-fade` 150 ms e mantém o que já foi escrito, botão primário `lg` em largura total com `loading`.
- **Campos:** Ganho (plataforma em `Combobox`, valor com `inputMode="decimal"`, moeda, data, pago/pendente, trabalho quando a plataforma tem trabalhos ativos); Horas (trabalho ou plataforma em `Combobox` com grupos, horas como "3,5", "3:30" ou "45 min", data); Candidatura (vaga em `Combobox`: vagas SOJI lidas uma vez ao abrir, Tech & Startups procuradas no servidor com 250 ms de espera; sem vaga escolhida pede a empresa; estado Guardada/Candidatei-me; no Grátis, "X de 15"); Lembrete (o quê, dia, hora e atalhos "Amanhã 09:00", "Segunda", "Daqui a 7 dias").
- **Escrita:** só pelas actions existentes (`addEntry`, `logSession`, `createApplication`, `createReminders`). Os dados de leitura vêm de `src/app/actions/app-capture.ts` (`captureContext`, `captureGoal`, `captureSojiJobs`, `captureTechJobs`).
- **Pré-preenchimento:** `CapturePreset` = `{ platform?, workId?, what? }`; `what` é o texto do lembrete (APP-519: "Lembrete" no ⋯ de uma candidatura abre `openCapture("lembrete", { what: "Seguimento: <vaga>" })`).
- **Depois de guardar:** fecha, `router.refresh()`, aviso com **Desfazer** (chama `deleteEntry`, `deleteSession`, `deleteApplication` ou `deleteReminder`) e evento `window` `capture:saved` com `{ type, crossedGoal }` (APP-535).
- **Erros:** por campo antes de enviar (foco no primeiro); erro do servidor no topo do formulário com "Tentar outra vez", e o que foi escrito fica.
- **Plano:** tipos que o plano não inclui mostram um cadeado no segmentado e, no lugar do formulário, a explicação e a ligação "Ver planos" (nunca um botão cinzento com aspeto de primário). Candidaturas no Grátis param às 15 ativas. Aberto pela tecla N ou pelo +, o diálogo abre no primeiro tipo que o plano permite (no Grátis, Candidatura); um tipo pedido por um ecrã fica, para explicar o bloqueio. Enquanto o plano não é conhecido, o corpo mostra um esqueleto.
- **Datas:** "hoje" é sempre o do fuso da conta (`ctx.today`), nunca o UTC do browser; enquanto o contexto não chega, o corpo está em esqueleto e a data não é pré-preenchida, e uma data mexida pela pessoa nunca é substituída. Ganhos pagos, despesas e horas são de hoje ou antes (até 10 anos); um ganho **pendente** pode ser até 365 dias à frente (pagamento previsto); um lembrete único é de hoje ou depois. O formulário verifica (erro no campo) e o servidor também recusa, com códigos próprios nas finanças (`date_future_paid`, `date_too_far`, `date_too_old`) em `addEntry` e `updateEntry` (v1 incluído), e em `logSession` e `createReminders` com `unit: "NONE"`. Regras em `src/lib/app/date-guards.ts`.
- **Regras puras** (`capture-logic.ts`, com testes): `lockReason`, `resolveType`, `dateError`, `maxDate`, `parseAmount`, `addDays`, `nextMonday`, `crossedGoal`, `errorKey`, `initialType`.

<a id="internos"></a>
<a id="shell"></a>
### Shell · `v2/shell/app-shell-v2.tsx` · APP-511

- **Título da barra de topo no telemóvel** (APP-532 A): na página de um destino, o nome do destino; numa sub-página (Treino de entrevista em Candidaturas, ferramentas do Dinheiro) ou numa página da conta (Definições, Ajuda), o título da própria página. O `PageHeader` comunica o seu título (texto) pelo contexto `PageTitleProvider` / `useReportPageTitle` (`v2/hooks/page-title.ts`); a regra é pura (`shellTitle`) e testada.

O shell é a moldura de todas as páginas da App em v2: navegação com 6 destinos (5 na barra inferior do telemóvel), barra de topo, barra inferior, botão + e menu da conta. Os ecrãs **não** o usam diretamente: o layout `(shell)` escolhe-o quando a conta vê o v2 e passa-lhe os dados (plano, nota, contagens). Os ecrãs só escrevem o conteúdo da página.

- **Destinos** (`v2/shell/nav-config.ts`): Hoje, Vagas, Candidaturas, **Calendário**, Dinheiro e Perfil, por esta ordem. O Calendário (`/calendar`, ícone `CalendarDays`, "Calendário" / "Calendar" / "Calendario" em `SHELL_COPY.nav.calendar`) é um destino próprio desde a mudança do calendário (antes era uma sub-rota de Candidaturas); os lembretes criados a partir de uma candidatura continuam a aparecer lá, e o ⋯ de Candidaturas tem só uma ligação secundária "Ver no calendário". `destinations(base)` lista-os e `activeDestination(pathname, base)` diz qual está ativo, incluindo as sub-rotas (`/interview` conta como Candidaturas; `/calendar` só como Calendário; `/platforms`, `/vault`… como Dinheiro; `/cv` e `/cv-check` como Perfil). Plano, Definições, Ajuda e Academy vivem no menu da conta.
- **≥ 900 px de largura:** sidebar de 232 px (recolhível para 72 px só com ícones e tooltips; a escolha fica guardada no browser), com o logótipo e o plano, o botão **Registar**, os 6 destinos (contagem de candidaturas ativas em Candidaturas; em Vagas, `.v2-side-badge` com as vagas para ti novas, APP-522), a nota do plano e o botão da pessoa. Na barra de topo: recolher, pesquisa (⌘K), sino, tema e conta.
- **< 900 px:** barra de topo de 56 px (título do destino, pesquisa, sino, tema e conta), barra inferior fixa com 5 destinos (`tabbarDestinations(base)` / `TABBAR_KEYS`: todos menos o Calendário; etiqueta curta "Candidat.") e o botão **+** flutuante. O conteúdo reserva espaço em baixo para ambos.
- **Porquê 5 e não 6 na barra inferior** (medido no CSS, teste em `v2/shell/shell-css.test.ts`): a 320 px a barra tem 4 px de margem de cada lado, ficam 312 px. Com 5 colunas cada item tem 62,4 × 50 px e 58,4 px para a etiqueta (2 px de margem de cada lado do texto); com 6, 52 × 50 px e só 48 px. Em Inter 12/500, "Candidat." mede 54,3 px e "Calendário"/"Calendario" 60,9 px, por isso com 6 itens as etiquetas seriam cortadas (a 11 px "Candidat." ainda mede ~50 px). No telemóvel e no tablet o Calendário abre pelo **menu da conta** (primeiro item, só abaixo de 900 px: `accountMenuDestinations(base, useAppWidth())`, testado), pela ligação "Calendário" de "Esta semana" em Hoje e pelo ⌘K. Nessa página nenhum item da barra inferior fica ativo (como nas páginas da conta) e o título da barra de topo é "Calendário".
- **Conteúdo:** `<main id="app-main" tabIndex={-1}>` com largura máxima de 1120 px e margens `--v2-page-x` (16 px, ou 32 px a partir de 900 px). As iniciais da conta usam o primeiro grafema de cada palavra (`Intl.Segmenter`), para um emoji ou uma letra acentuada não se partirem (APP-521 QA M4). Abaixo de 900 px a página tem `--v2-fab-clearance` (164 px) de espaço no fundo, para o fim do conteúdo ficar sempre acima do + e da barra inferior (APP-521; teste em `v2/shell/shell-css.test.ts`). Ao mudar de página, o foco vai para o `main` sem scroll e o conteúdo entra com `v2-view-in`. O link "Saltar para o conteúdo" é o primeiro elemento focável.
- **Nota do plano:** Grátis vê "7 dias de Pro grátis · Ver o que ganhas →" como link (escondida enquanto a configuração inicial não acabar, para Hoje ter um só primário); Pro e trial veem as preparações IA disponíveis com uma barra; só leitura vê o convite para renovar.
- **Registar:** `useCapture().openCapture(tipo?, preset?)` (de `v2/capture/capture-provider.tsx`) abre o diálogo de registo a partir de qualquer ecrã. A tecla **N** faz o mesmo (com o último tipo usado), exceto quando se está a escrever num campo ou há uma camada aberta. Ver a secção Registar abaixo.
- **⌘K** (`v2/shell/command-palette-v2.tsx`, APP-514): abre com ⌘K / Ctrl+K, com a pesquisa da barra de topo e com a lupa do telemóvel (evento `soji:palette`). Como a tecla N, não abre por cima de outra camada modal (`modalLayerOpen` em `v2/hooks/shortcuts.ts`); com o próprio ⌘K aberto, ⌘K fecha-o. Grupos: **Ir para** (os 6 destinos; o Calendário também se encontra por "agenda" e "lembretes" e, num plano sem lembretes, leva o cadeado e abre o `useUpgrade()` como as ferramentas pagas), **Ações** (Registar ganho, horas, candidatura e lembrete, que chamam `openCapture`), **Ferramentas** (Plataformas, Trabalhos, Cofre, Relatório, O teu ano, Calculadora, Comparar vagas, Formas de receber, Conferência mensal, Treino de entrevista, Esta proposta é segura?, Versões do CV, CV check, Revisão humana, Academy, Plano, Definições e Ajuda; as que a conta não tem, via `hidden`, ficam de fora), **Vagas** (vagas SOJI lidas uma vez por abertura e filtradas no browser; abrem `/jobs?job=`) e **Candidaturas** (pesquisa no servidor a partir de 2 letras, 200 ms depois de parar de escrever; abrem `/applications?app=`). As entradas fixas vêm de `paletteEntries(copy, base, hidden)` em `v2/shell/palette-items.ts`, testado.
- **Chama + XP** (`v2/shell/game-bar.tsx`, APP-554): com a gamificação ligada e visível, `GameBarChip` antes do sino (ver Progresso no §5). O sino recebe também o lembrete diário (tipo `STREAK`, ícone chama).
- **Sino** (`v2/shell/notifications-bell-v2.tsx`, APP-514): `Menu` da biblioteca com um cabeçalho, "Marcar tudo como lido" (item de menu, para as setas lá chegarem; o menu fica aberto e o item passa a "Tudo lido", desligado, até o menu fechar, para o foco não cair no `<body>`) e um item por notificação, com ícone por tipo (`BELL_ICON`), tempo relativo (`fmtRelative`) e negrito + ponto enquanto não lida. O botão mede 44 px no telemóvel, o ponto de não lidas é índigo e a contagem vai no nome acessível (`bellLabel`: "Notificações (2 novas)"). Mesmos dados do v1 (`getBell`, `readAllBell`), atualizados ao abrir e a cada 5 minutos.
- **Peças v1:** nenhuma. Os separadores de secção v1 e a ponte `shell-v2-bridge.tsx` saíram no APP-539. O aviso de incidente (APP-145) é o `IncidentBanner` (`v2/shell/incident-banner.tsx`): faixa suave por tom (brand/warn/danger), texto `v2-body`, sem moldura, fechar com botão de ícone de 44 × 44 px (fica fechado nesta sessão do browser; o foco passa para o conteúdo da página, `#app-main`).

**Larguras: dois contentores e uma classe de dispositivo.**

| O quê | Onde se lê | Para quê |
|---|---|---|
| Contentor `shell` | `.v2-shell` (toda a largura da App) | Sidebar ou barra inferior; margem da página |
| Contentor `app` | `.v2-col` (coluna do conteúdo, sem a sidebar) | Regras de espaço: `StatStrip` 2 + 1, `.v2-hide-narrow`, linhas do kit |
| Classe de dispositivo | `<body data-app-w="narrow\|compact\|wide">` e `data-app-fab="1"`, escritos pelo shell com um `ResizeObserver` | Tudo o que vive em portais (camadas, menus, avisos, popover do Select) e regras de toque: inputs de 44 px e 16 px, botões de ícone de 44 px, camadas em folha de baixo, avisos acima do + |

- `narrow` < 560 px, `compact` 560–899 px, `wide` ≥ 900 px, medidos na largura do shell.
- Nos componentes, `useAppWidth()` e `useAppFab()` (de `v2/hooks/use-app-width.ts`) devolvem a classe atual. No servidor a resposta é `narrow` (mobile-first). Sem shell (páginas de entrada) o atributo não existe e decide a largura do ecrã, com os mesmos limites.
- Porquê: as camadas do Radix vão para o `<body>`, fora de qualquer contentor, por isso uma regra `@container` nunca as alcança.

### FlowShell · `v2/shell/flow-shell.tsx` · APP-533

Moldura dos fluxos de ecrã inteiro sem sidebar (onboarding; depois o login, APP-534).
```tsx
<FlowShell end={<Button variant="ghost" size="sm">Sair</Button>}
  progress={{ step: 2, total: 5, label: "Progresso da configuração", valueText: "Passo 2 de 5" }}
  footer={<><Button variant="ghost">Voltar</Button><span className="v2-flow-bar-gap" /><Button>Continuar</Button></>}>
  …uma pergunta…
</FlowShell>
```
- **Topo:** marca SOJI, `end` (ex. "Sair") e o progresso em segmentos de 4 px (`role="progressbar"` com `aria-valuenow/max/valuetext`; o segmento enche com `--v2-dur-base`).
- **Coluna** de 560 px centrada; **barra fixa** em baixo alinhada com ela, com `safe-area`; o conteúdo reserva espaço para a barra. `<main id="app-main">`.
- **Largura:** escreve `<body data-app-w>` a partir da largura do ecrã (as regras de 44 px e as camadas leem-no) e remove-o ao sair.
- **Passos:** `.v2-flow-step` entra com fade + 8 px na direção do avanço (`data-dir="next|back"`), parado com reduzir movimento.
- **`useViewportDeviceClass()`** (exportado): o mesmo `data-app-w` pela largura do ecrã, para outras molduras fora do shell (AuthShell).

### AuthShell · `v2/screens/auth/auth-shell.tsx` · APP-534

Moldura das páginas de autenticação (entrar, criar conta, repor password, nova password, confirmar e-mail, convite). O layout `(auth)` usa-a sempre.
- **Um só cartão** centrado (400 px; no telemóvel com a margem da página), a marca SOJI por cima e mais nada: sem navegação nem upsell. Aqui o cartão é a página (a única moldura permitida destas páginas).
- `AuthHeading` dá o título (`v2-title`, `h1`) e uma linha de introdução.
- **Ligações** do rodapé do cartão usam o botão-link da biblioteca (`v2-btn v2-btn--link`: 24 px no computador, 44 px no telemóvel).
- Escreve `<body data-app-w>` (`useViewportDeviceClass`), por isso as regras de 44 px valem sem o shell.

### Internos (não se usam diretamente nos ecrãs)
- `v2/ui/frame.tsx`: aviso de molduras aninhadas, usado por `List` e `Panel` (`useFrameGuard`, `FrameProvider`; `resetFrameWarnings` só para testes).
- `v2/ui/sliding-indicator.ts`: indicador deslizante e esbatimento, usados por `Segmented` e `PageTabs` (`useSlidingIndicator`; a lógica pura `measureIndicator` e `fadeFor` é testada à parte).

**Exportações auxiliares** (existem para testes e para componentes da biblioteca; nos ecrãs usa os componentes):
- `select.tsx`:
  - `useNarrowSelect()` indica o modo nativo ou rico;
  - `radixSelectValue()` mantém o valor sempre controlado;
  - `SELECT_DEFAULT_INVALID` é a mensagem por omissão.
- `toast.tsx`: `V2_TOASTER_ID` (o id do Toaster v2), `TOAST_MS` (3,2 s) e `TOAST_ACTION_MS` (8 s). `hooks/toast-timers.ts`: `createToastTimers(dismiss, clock?)` com `add`, `remove`, `pause(reason)` e `resume(reason)` (motivos `hover`, `focus`, `layer`), o relógio dos avisos com ação.
- `v2/ui/button.typecheck.tsx`: prova de tipos (o botão de ícone exige `aria-label`).

---

<a id="hooks"></a>
## 6. Hooks · `src/components/app/v2/hooks/`

| Hook | Para quê |
|---|---|
| `useUndoable()` | `run({ do, undo, message, undoneMessage?, errorMessage?, undoErrorMessage?, focusAfter? })`. A ação real corre logo e o aviso tem Desfazer, que chama a ação inversa uma só vez. Se a ação falhar, o aviso de erro tem "Tentar outra vez". **Recusas** (APP-519): quando o servidor recusa por um motivo que repetir não resolve (mudou entretanto, limite do plano, duplicado), `do` ou `undo` lançam `ActionRefused(mensagem)` (de `v2/hooks/undoable.ts`): o aviso mostra essa frase **sem** botão de repetir. Os outros erros (rede, 500) mantêm "Tentar outra vez" / Desfazer, com `errorMessage` / `undoErrorMessage` ("Sem ligação. Tenta outra vez."). `focusAfter` indica para onde vai o foco quando a linha desaparece (a seguinte ou a anterior); `focusAfterUndo` (APP-520 QA I2) para onde vai depois de um Desfazer bem-sucedido (a linha ou o cartão reposto, procurado depois da pintura seguinte, quando já voltou ao DOM). |
| `useTip(id, ctx?, { enabled? })` / `useTipProps(id, locale, ctx?, opts?)` · `v2/hooks/tips.tsx` (APP-536) | Pede uma dica de primeira visita. `ctx` diz o que a página sabe (`jobsVisible`, `jobsSelectable`, `applications`); a regra pura `tipEligible` (em `src/lib/app/ui-tips.ts`, testada) decide se pode aparecer, e o `TipsProvider` (montado pelo shell com o que a conta já viu, `AcademyLearner.uiTips.seen`) garante **uma vez por conta** e **no máximo uma por visita** (a dica da página ganha à do shell, `TIP_PRIORITY`). Dicas de atalhos de teclado (N, ⌘K) só num computador com rato (`useKeyboardDevice`). Fechar chama a action `markTip(id)` (só ids de `TIP_IDS`). Toda a escrita em `uiTips` passa por `updateUiTips(accountId, fn)` (`src/lib/app/ui-tips-store.ts`): uma transação que tranca a linha da conta (`SELECT … FOR UPDATE`, MySQL/MariaDB e Postgres), por isso pedidos em paralelo nunca perdem escritas e uma celebração só é verdadeira para quem acrescentou a chave. No máximo 200 entradas no total: as dicas vistas nunca saem; saem primeiro as celebrações mais antigas. Os contadores de visitas a Hoje e de sessões ficam no `localStorage` (`soji.v2.tips.<conta>`), por isso nunca há uma escrita por página vista. `useTipProps` devolve as props de `<Tip>` com o texto de `TIPS_COPY` (`src/lib/app/copy-tips-v2.ts`). As 5 dicas: "N para registar" (2.ª visita a Hoje, no Registar da sidebar), "Compara até 3 vagas" (1.ª vez em Vagas com ≥ 3 vagas, na checkbox da 1.ª linha), "Muda o estado aqui" (1.ª candidatura, no botão de estado da 1.ª linha), "Cola da tua folha" (1.ª vez em Movimentos, no ⋯ da barra) e "⌘K" (3.ª sessão, na pesquisa do topo). |
| `useUrlLayer(param, { shallow? })` | Guarda no URL se uma camada está aberta (`?job=`, `?app=`). Devolve `{ value, isOpen, open, close, onOpenChange }`. O botão voltar fecha a camada, e uma ligação direta abre-a. Com o painel já aberto noutro id, `open` substitui a entrada (voltar continua a fechar o painel); `remove()` tira o parâmetro sem entrada no histórico (ligação para um objeto que não existe). Com `shallow: true` (APP-517) abre e fecha com `history.pushState` / `back` / `replaceState`, sem ida ao servidor: usar quando a página já tem os dados para começar a camada (o painel da vaga abre com os dados da linha e carrega o resto). Sem `shallow`, o router volta a pedir a página ao servidor em cada abrir e fechar. |
| `useCountUp(value, { format? })` | Número que anima do valor anterior para o novo. Na primeira pintura já está no valor final. |
| `useOncePerSession(ref, key)` (motion M9/M15) | Devolve `"full"`, `"glow"` ou `null`: a primeira vez que `key` fica visível na sessão (`sessionStorage`, máx. 500 chaves). `"full"` quando o elemento ainda não tinha sido pintado (montado no cliente ou entrou por scroll), `"glow"` quando veio pintado do servidor. `null` com reduzir movimento ou sem storage. Lógica pura em `once-per-session.ts` (`claimOnce`, testada). |
| `useDelayedFlag(isLoading, 300)` | Fica `true` só se a carga passar o tempo indicado. Serve para não piscar skeletons. |
| `useLayersCopy()` | Textos das camadas na língua da App. |
| `useAppWidth()` / `useAppFab()` | Classe de dispositivo (`narrow`, `compact`, `wide`) escrita pelo shell no `<body>`, e se o botão + está visível. `appWidthFor(px)` converte uma largura. Ver "Shell" no §5. |
| `useEdgeFade(ref, key?)` | Esbatido de 40 px nas pontas de qualquer contentor com scroll horizontal (o mesmo do `Segmented`, `EDGE_FADE`): devolve `data-fade` e acompanha scroll e tamanho. Põe `className="v2-edge-fade"` e `data-fade={fade}` no contentor (APP-518: chips da barra de comparar). |
| `useUnsavedGuard(dirty, copy)` | Formulário de página com alterações por guardar (APP-532 A QA M2, a mesma regra do "Sair sem guardar?" do Perfil): fechar ou recarregar o separador pergunta (`beforeunload`) e um clique numa ligação interna fica retido e abre um `AlertDialog`; "Sair sem guardar" segue a ligação. Devolve o diálogo para pôr na página. O voltar do browser não é intercetado. `shouldHoldLink(a, e, here)` é a regra pura (testada). Usado em Definições. |
| `useReorder()` | Listas ordenáveis com botões subir/descer/remover (APP-532 D QA I1/I2): cada item tem chave estável (não o índice) e `data-reorder-item`, dentro de `data-reorder`; os botões `data-move="up"|"down"` e `data-remove`, com o texto do item no nome ("Descer: Liderei a migração…"). Depois de mover, o foco segue o item para o mesmo botão (no limite, o outro) e uma região viva diz "Movido para a posição 3 de 5."; depois de remover, vai para o primeiro controlo do item seguinte, senão do anterior, senão para o `fallback` (o "Adicionar"). Devolve `moved`, `removed` e `live` (pôr uma vez na camada). `moveFocusButton` e `removeFocusTarget` são as regras puras (testadas). Usado no editor de CV. |
| `playChime(enabled)` · `v2/hooks/game-sound.ts` (APP-554) | Toque curto (duas notas suaves, Web Audio, sem ficheiro) para o baú e os marcos. Só toca com `enabled` (preferência "Sons", desligada por omissão); falha em silêncio se o browser bloquear áudio. |
| `useAppFloatingBar()` | Altura em px da `FloatingBar` visível (`<body data-app-fbar>`), 0 sem barra ou com uma camada aberta. O `ToasterV2` usa-a para subir os avisos (APP-518). |
| `shortcuts.ts` | Regras dos atalhos globais (N = Registar, ⌘K = pesquisa): `modalLayerOpen(root, except?)` (há uma camada modal aberta? os atalhos nunca disparam por cima de outra), `typingTarget(e)` (a tecla foi para um campo, camada, menu ou lista) e `isSearchShortcut(e)`. Qualquer atalho novo usa estas funções. |
| `focus-return.ts` | `returnFocus` e `restoreFocusSoon` decidem para onde vai o foco quando o elemento que o tinha desaparece: alvo explícito, depois o foco atual, depois `#main`, `#app-main`, o `h1` ou o `main`. Um alvo explícito (`focusAfter`/`focusAfterUndo`) que ainda não esteja na página é procurado de novo durante 1,5 s (a linha reposta chega com o refresh). Depois de receber o foco fica **guardado** durante 2 s (`guardFocus`, APP-537): é procurado de novo a cada verificação (pode ser remontado) e, se o foco for levado para outro sítio sem a pessoa carregar numa tecla ou no ecrã (o sonner devolve o foco ao que o tinha antes do aviso) ou cair no `<body>`, volta ao alvo. Uma tecla ou um toque terminam a guarda; uma camada que abriu entretanto (diálogo, menu) fica com o foco. Um temporizador apoia o `requestAnimationFrame`, que pára em separadores escondidos. Não pôr remendos locais (`setTimeout(... .focus())`) nos ecrãs. | Os títulos de camada focados ao abrir (`.v2-layer-title`, `tabIndex=-1`) não desenham anel de foco (APP-517).

---

<a id="padroes"></a>
### Texto cortado e foco não tapado · APP-537

- **`cutTitle(texto)`** e **`isCut(el)`** (`v2/ui/cut-title.ts`): espalha-se no elemento que trunca (`<span className="truncate" {...cutTitle(nome)}>`). Põe o `title=` nativo **só** quando o texto está mesmo cortado (compara `scrollWidth` com `clientWidth` ao passar o rato), e tira-o quando cabe. O `Row` usa-o no título e nos itens do meta. Regra O7: o texto completo nunca vive só no tooltip — o conteúdo do elemento é o texto inteiro (a reticência é CSS), por isso o leitor de ecrã lê-o na descrição da linha; para teclado e toque, o painel de detalhe mostra-o inteiro (ex.: a lista completa de países no painel da vaga).
- **Foco não tapado (WCAG 2.4.11):** o `<html>` do v2 tem `scroll-padding-top` (barra de topo) e `scroll-padding-bottom` (barra inferior + botão + no telemóvel e tablet, mais a `FloatingBar`, cuja altura a própria escreve numa variável CSS no `<html>`). Quando o browser leva um elemento focado à vista, ele fica livre destas barras. Os avisos são temporários e ficam ao lado/acima das camadas, por isso não reservam espaço.
- **Verificação:** `scripts/ux/a11y-walk.mjs` (percursos de teclado, anúncios, reduzir movimento, zoom 200 %, foco tapado) complementa o `shots.mjs`.

## 7. Padrões de ecrã

### 7.1 Cabeçalho de página
Usa-se sempre o `PageHeader` (§5, [`#page-header`](#page-header)). A ordem é sempre esta: `BackLink` → título e descrição, com as ações à direita (**um** primário, no máximo um secundário, e o resto no ⋯) → `PageTabs` → barra de ferramentas → conteúdo. Abaixo de 900 px, as ações passam para o ⋯, exceto o primário com `mobile: "hide"`.

**Textos nos exemplos:** vêm sempre de um `copy-*.ts`, com o padrão `const c = APPLICATIONS_COPY[appLocale(locale)]`. Num componente cliente, `locale` vem de `useParams()`; numa página, de `params`. O teste `v2-docs-tokens.test.ts` confirma que todas as importações `@/…` destes exemplos existem no disco.

### 7.2 Lista com painel de detalhe (por URL)
Lista de linhas, com o painel aberto por `?app=<id>`. O botão voltar fecha o painel e uma ligação direta abre-o.

```tsx
"use client";
import { useParams } from "next/navigation";
import { PageHeader } from "@/components/app/v2/ui/page-header";
import { Section } from "@/components/app/v2/ui/section";
import { List } from "@/components/app/v2/ui/list";
import { Row } from "@/components/app/v2/ui/row";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/app/v2/ui/sheet";
import { useUrlLayer } from "@/components/app/v2/hooks/use-url-layer";
import { fmtDate } from "@/lib/app/format";
import { appLocale } from "@/lib/app/copy";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import type { ApplicationStatus } from "@/lib/app/profile-schema";

type App = { id: string; title: string; company: string; status: ApplicationStatus; updatedAt: string };

export function ApplicationsList({ apps }: { apps: App[] }) {
  const { locale } = useParams<{ locale: string }>();
  const c = APPLICATIONS_COPY[appLocale(locale)];
  const panel = useUrlLayer("app");
  const open = apps.find((a) => a.id === panel.value);
  return (
    <>
      <PageHeader title={c.title} description={c.intro} />
      <Section title={c.funnel}>
        <List>
          {apps.map((a) => (
            <Row key={a.id} title={a.title} meta={[a.company, c.status[a.status], fmtDate(a.updatedAt, "list", locale)]} chevron onClick={() => panel.open(a.id)} />
          ))}
        </List>
      </Section>
      <Sheet open={panel.isOpen && !!open} onOpenChange={panel.onOpenChange}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{open?.title}</SheetTitle>
            <SheetDescription>{open?.company}</SheetDescription>
          </SheetHeader>
          <SheetBody>{/* histórico, notas, CV ligado… */}</SheetBody>
        </SheetContent>
      </Sheet>
    </>
  );
}
```

### 7.3 Formulário curto em diálogo
Campo com label e erro, botão a carregar durante o pedido e, quando corre bem, `toast.success` e `router.refresh()`.

```tsx
"use client";
import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/app/v2/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/app/v2/ui/dialog";
import { Field, Input } from "@/components/app/v2/ui/field";
import { toast } from "@/components/app/v2/ui/toast";
import { setGoal } from "@/app/actions/app-finance";
import { appLocale } from "@/lib/app/copy";
import { MONEY_V2_COPY } from "@/lib/app/copy-money-v2";

export function GoalDialog({ month, open, onOpenChange }: { month: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { locale } = useParams<{ locale: string }>();
  const c = MONEY_V2_COPY[appLocale(locale)].summary;
  const router = useRouter();
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    const r = await setGoal(month, Number(new FormData(e.currentTarget).get("amount")));
    setPending(false);
    if (!r.ok) return setError(r.error);
    onOpenChange(false);
    toast.success(c.goalSaved);
    router.refresh();
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{c.goalSet}</DialogTitle></DialogHeader>
        <form onSubmit={submit}>
          <Field label={c.goalAmount} required error={error}>
            <Input name="amount" inputMode="decimal" data-v2-autofocus />
          </Field>
          <DialogFooter><Button type="submit" size="lg" block loading={pending}>{c.goalSave}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```
Num ecrã real, o código de erro (`r.error`) passa por um mapa de mensagens do copy, e nunca se mostra o código em bruto.

**Utilitários de formulário (APP-532):** `.v2-form-grid` (campos em 1 coluna, 2 a partir de 560 px de contentor), `.v2-form-stack` (campos empilhados com 16 px), `.v2-form-actions` (linha de botões no fim de um formulário, à direita; `--start` à esquerda) e `.v2-field-like` (rótulo + controlo que não é um `Field`, por exemplo um `Segmented`). Só layout: os controlos continuam a ser os da biblioteca.

### 7.4 Mudar estado ou apagar, com Desfazer
⋯ na linha, `Menu` e `useUndoable`. A ação real corre logo e o Desfazer chama a inversa. Usa `focusAfter` quando a linha sai da vista atual. Apagar segue o mesmo padrão, com a ação inversa de repor.

**Desfazer exato (APP-519):** quando a ação inversa não consegue reconstruir o estado anterior sozinha (uma mudança de estado mexe em datas e no histórico; apagar leva o histórico), a action devolve um **token de desfazer assinado** (`src/lib/app/undo-token.ts`: `signUndo(kind, accountId, payload)` / `verifyUndo`, HMAC com o segredo da app, só para a mesma conta e o mesmo tipo, válido 15 min). O browser guarda-o só enquanto o aviso vive e manda-o à inversa. Em Candidaturas: `moveApplication` → `undoMove(token)` repõe os campos anteriores, apaga o evento de histórico que escreveu e o trabalho que abriu (se nada foi registado nele) e recusa se a candidatura já mudou outra vez; `removeApplication` → `restoreApplication(token)` recria a linha com o mesmo id, campos e histórico. Sem mudança de schema e nada guardado no servidor.

```tsx
"use client";
import { useParams, useRouter } from "next/navigation";
import { Ellipsis } from "lucide-react";
import { Button } from "@/components/app/v2/ui/button";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuTrigger } from "@/components/app/v2/ui/menu";
import { useUndoable } from "@/components/app/v2/hooks/use-undoable";
import { changeStatus } from "@/app/actions/app-applications";
import { appLocale } from "@/lib/app/copy";
import { APPLICATIONS_COPY } from "@/lib/app/copy-applications";
import type { ApplicationStatus } from "@/lib/app/profile-schema";

export function MoveMenu({ id, from, nextRow }: { id: string; from: ApplicationStatus; nextRow: () => HTMLElement | null }) {
  const { locale } = useParams<{ locale: string }>();
  const c = APPLICATIONS_COPY[appLocale(locale)];
  const run = useUndoable();
  const router = useRouter();
  const move = (to: ApplicationStatus) =>
    run({
      do: async () => { const r = await changeStatus(id, to); if (!r.ok) throw new Error(r.error); router.refresh(); },
      undo: async () => { const r = await changeStatus(id, from); if (!r.ok) throw new Error(r.error); router.refresh(); },
      message: `${c.sheet.move}: ${c.status[to]}`,
      focusAfter: nextRow,
    });
  return (
    <Menu>
      <MenuTrigger asChild><Button variant="icon" aria-label={c.sheet.move}><Ellipsis aria-hidden /></Button></MenuTrigger>
      <MenuContent>
        <MenuLabel>{c.sheet.move}</MenuLabel>
        {(["APPLIED", "INTERVIEW", "OFFER"] as const).filter((s) => s !== from).map((s) => (
          <MenuItem key={s} onSelect={() => move(s)}>{c.status[s]}</MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}
```
O `MoveMenu` entra na linha como `hoverActions={<MoveMenu … />}`. Na lista, `nextRow` devolve o título da linha seguinte (`.v2-row-hit`), ou o da anterior se esta for a última.

### 7.5 Estado vazio, carregamento e erro
- **Vazio:** `EmptyState` com ilustração, nunca uma lista ou gráfico vazios.
- **Carregamento:** `useDelayedFlag` + skeleton na forma real (`RowSkeleton`, `StatStripSkeleton`, `ChartSkeleton`, `PanelSkeleton`, `FormSkeleton`, `PageSkeleton`) + `LoadingStatus`; navegação entre páginas tratada pelo shell (APP-545).
- **Erro de página:** `EmptyState` com a ilustração `offline` e um primário "Tentar outra vez".
- **Erro de ação:** `toast.error` com "Tentar outra vez".

### 7.6 Grátis e Pro
- **Valor escondido, dados reais:** os títulos das vagas são reais; a elegibilidade usa `EligibilityIcon status="locked"`.
- **Um só primário índigo por ecrã:** os convites ao trial são `variant="link"`. Conta-se o conteúdo da página (cabeçalho, corpo, painéis e diálogos abertos); o "Registar" do shell (sidebar no computador, + no telemóvel) é uma ação global de navegação, igual em todos os ecrãs, e fica fora da contagem (decisão do Lead, APP-523 QA M4).
- **Nada de pré-visualizações desfocadas:** o `LockedPreview` está proibido.
- **Um só caminho de upsell:** `useUpgrade().open()` (diálogo do trial, ou o plano com a semana já usada). Convites em lista: linha de convite; topo de página: `Banner` só para a configuração.

### 7.7 Ecrã estreito
Pelo espaço da coluna de conteúdo (`@container app`, < 560 px):
- a ação escrita das linhas e o meta das secções escondem-se (`.v2-hide-narrow`);
- o `StatStrip` passa a 2 + 1.

Pela classe de dispositivo (`data-app-w`, ver "Shell" no §5):
- `narrow` (< 560 px): `Select` nativo, inputs de 44 px;
- `narrow` e `compact` (< 900 px): inputs a 16 px, botões de ícone de 44 px, camadas em ecrã inteiro ou em folha de baixo, avisos acima do botão + (ou da barra inferior).

---

### 7.8 Rotas antigas e redirecionamentos

Os destinos e todas as páginas secundárias estão em v2 (o `V2_SCREENS` e as props `sectionNav`/`ready` do shell saíram com o merge do APP-554). As rotas antigas que passaram para dentro de um destino redirecionam para toda a gente com 308 e mantêm a query (`src/lib/app/v2-redirects.ts`, chamado com `await v2Redirect("rota", locale, searchParams)` na página antiga):

| Rota antiga | Vai para |
|---|---|
| `/app/platforms`, `/app/work` | `/app/finance?tab=platforms` |
| `/app/cv` | `/app/profile#cvs` |
| `/app/cv-check` | `/app/profile?check=1` |
| `/app/preview` (antiga pré-visualização v1 da folha) | `/app/finance/statement` |

- **`/app/matches` e `/app/prepare`:** redirecionam para Vagas desde 25/11 (`/matches` sem escrever `view`, porque Para ti já é a vista de omissão; APP-518 QA M8) e mantêm os outros parâmetros do link (utm, `ui`…) com `withQuery(path, search, set, drop)` de `v2-redirects.ts`. `/prepare?job=` passa o slug (validado) para `/jobs?job=`.
- Parâmetros de teste antigos (`ui`, o override de destinos) são ignorados: num link antigo são só mais um parâmetro.

### 7.9 Ecrãs v2 (`v2/screens/`)

Cada destino tem a sua pasta em `src/components/app/v2/screens/<destino>/`. Os ecrãs compõem a biblioteca; não criam estilos próprios, além de utilitários Tailwind com tokens (`text-v2-fg-2`, `font-[550]`). Quando uma peça de ecrã servir a mais de um destino, sobe para `v2/ui/` seguindo o §8.

**Vagas** · `v2/screens/jobs/` · APP-515
- `JobRow({ job, c, locale, now, locked?, selectable?, selected?, selectDisabled?, selectReasonId?, onSelectedChange?, onOpen?, href? })` (`href` em vez de `onOpen` quando a linha é uma ligação, como em Hoje › Vagas para ti, APP-522): `Row` com título numa linha e meta em dois grupos, nunca mais de duas linhas no telemóvel e sem corte seco até 320 px (WCAG 1.4.10):
  - **A** = empresa · **tarifa** (`formatPay`, fg-2, 550, ou "Tarifa não indicada" em fg-3). Só a empresa encolhe (reticências); a tarifa fica inteira (no máximo 160 px, com reticências, para texto Tech muito longo).
  - **B** = região · idade (`fmtRelative`) + chips. Só a região encolhe (reticências, lista completa em `title`); a idade e os chips ficam inteiros. Chips: "Nova" (< 72 h, `isFreshJob`) ou "Acesso antecipado" (brand, no máximo um) sempre; "Tech & Startups" (neutro) só a partir de 560 px (`.v2-hide-narrow`; decisão do Lead 26/11: a origem continua visível no painel e no filtro, APP-516/517).
  - No ecrã largo os dois grupos ficam numa só linha, separados pelo "·" da `Row`; no estreito, B começa a segunda linha.
  - Região (`jobWhere`, decisão do Lead 26/11, desvia do item 1 do ticket): como todas as vagas são remotas, uma vaga remota mostra só a região ("Mundo", "Reino Unido", "Áustria, Bélgica +109"); só uma vaga não remota leva o modo à frente ("Presencial · Porto"; os dados não distinguem híbrido). Nomes de países em pt-PT/es-ES ("Estónia"); o rótulo calcula-se no servidor (`SojiJob.where`), porque o ICU do Node e o do browser dão nomes diferentes e a hidratação falhava.
  - À direita, numa vaga compatível (Pro e trial), a **% de compatibilidade** (`FitScore`, APP-551, pedido do Pedro 30/11, substitui a regra R3.1 de não mostrar a pontuação na linha) no lugar do visto, com o `EligibilityIcon` warn ao lado quando há algo a confirmar. **Na Pro o verde é só da %** (QA I9, decisão do Lead 30/11): uma vaga que não é compatível não tem visto (a elegibilidade fica no painel); só warn ("confirma") ou no ("não podes", com o motivo) aparecem. No Grátis, o cadeado (`locked`). Uma só regra para "é compatível e com que %", partilhada pela linha, pelo painel e pela comparação: `fitPercent` (`src/lib/app/fit-band.ts`). Depois o chevron.
  - **Ordem das compatíveis** (`fitOrder`, decisão do Lead 30/11, QA I2): faixa (muito alta ≥ 85, alta 70–84, média) → sem notas primeiro (cidades, visto, salário, nível, setor a evitar) → % → mais recente. O tipo de trabalho principal soma 5 pontos à % (até 97); outro tipo pedido soma 0; um tipo não pedido não é compatível.
  - Checkbox de comparar (só Pro e trial) à esquerda; não abre o painel. Com 3 escolhidas, as outras ficam **indisponíveis com motivo** (`Checkbox unavailableReasonId`): focáveis, `aria-disabled`, e descritas pela legenda da lista, que passa a "3 de 3 marcadas · desmarca uma para trocar".
- `JobsList`: legenda "N vagas · ordenadas por compatibilidade · marca até 3 para comparar" (`jobsCaption`; "mais recentes primeiro" sem perfil ou no Grátis; a dica de comparar só quando se pode marcar; a 3/3 dá o motivo acima; região `aria-live`), `List` com `.v2-stagger`, "Mostrar mais N" em páginas de 30 (o foco passa para o título da primeira linha nova), carregamento com `RowSkeleton` × 6 depois de 300 ms (`loading`) e vazio com ilustração `jobs-saved` (`empty`). Os vazios por vista e o "Limpar filtros" vêm da barra (APP-516, abaixo); `emptyLabel` troca o texto do primário quando não há Para ti.
- **Filtros (APP-553)** · `jobs-filters.tsx` (`JobsFilters`) e `src/lib/app/job-filters.ts` (funções puras com testes): "Filtros" abre um `Sheet` com secções: Mostrar (Só as que posso, Novas esta semana), Origem, País (pesquisa, "Remoto, em qualquer país", agrupado em "Sem visto para ti" / "Precisas de visto" com vagas e quantas patrocinam), Cidade (`Select`, só com país), Modalidade, Tipo de trabalho, Área (conceitos do APP-551), Setor, Nível (palavras do título; "Sem nível no título"), Salário ("Só com salário indicado" + mínimo por ano ou por hora numa moeda, sem conversão) e Visto ("Com apoio de visto (anúncio ou registo)" para todos; os 4 estados pessoais só com nacionalidade ou autorização no perfil, senão um convite para o wizard), e Alertas abaixo de 900 px. Cada mudança aplica-se logo (entrada no histórico; "voltar" desfaz); o rodapé tem "Limpar filtros" e "Ver N vagas". Dentro de um grupo as opções somam (OU), entre grupos restringem (E); a contagem de cada opção tem os outros filtros aplicados (`facetCounts`). Por cima da lista, os chips dos filtros ativos (`FilterChips`). URL: `country`, `city`, `mode`, `kind`, `area`, `sector`, `level`, `pay`, `min`/`cur`/`per`, `visa`.
  - SOJI e Tech filtram no browser (facetas calculadas no servidor por linha, `row-facets.ts`); Pelo mundo filtra na base de dados (`worldAppWhere`, páginas keyset com os mesmos filtros, sem janela: um filtro raro lê a sua lista de postagens `WorldAppFacet`) e as contagens vêm dos snapshots `appCube:<país>` (regra do VPS: nada de agregados em pedidos), por isso a contagem é igual às vagas alcançáveis. Com pesquisa, cidade ou mínimo não há contagem exata de Pelo mundo e o painel diz isso. "Ver mais" fica enquanto há página seguinte, também sem filtros (a lista chega ao total da legenda); uma página lenta mostra o aviso partilhado com /jobs/worldwide ("Esta combinação de filtros está a demorar…") e "Continuar a procurar", nunca um falso fim. Um link partilhado mostra o esqueleto até chegar a 1.ª página.
- `JobsToolbar` (APP-516; APP-553: o botão Filtros abre o painel acima, o menu saiu): separa **o que vejo** (vista) de **como restrinjo** (pesquisa e filtros). Por ordem: `Segmented` de vista (`block`), `Input` de pesquisa (ícone de lupa, máx. 360 px, `role="searchbox"`, × para limpar, Esc limpa) e botão "Filtros" (secundário, "Filtros · N" com filtros ativos) que abre um `Menu`:
  - "Só as que posso" (`MenuCheckboxItem`; no Grátis é um item com cadeado "Só as que posso · no Pro" que abre o plano, nunca um item cinzento);
  - "Novas esta semana" (7 dias);
  - Origem (só quando há vagas Tech): uma escolha, "Todas as origens" · "SOJI" · "Tech & Startups" (`MenuRadioGroup`);
  - "Limpar filtros" no fim, só com filtros ativos (limpa só os filtros; a pesquisa tem o seu ×);
  - abaixo de 900 px, o grupo "Alertas de vagas por e-mail" no fim (itens com `v2-ph-narrow-item`, que funciona em qualquer menu v2), porque o cabeçalho não mostra ações.
  - Os itens de escolha não fecham o menu (várias mudanças seguidas); "Limpar filtros" e o item bloqueado fecham.
  - Pesquisa e Filtros andam sempre juntos (grupo com mínimo de 20rem). Largo: tudo numa linha. Quando as três peças não cabem (por exemplo entre 900 e 960 px, ou no telemóvel), a vista fica sozinha na primeira linha e pesquisa + Filtros na segunda; nunca há um Filtros sozinho.
  - No telemóvel tudo tem 44 px de alvo (vista, pesquisa, × e Filtros), pelas regras da biblioteca.
- Estado na URL (`src/lib/app/jobs-query.ts`, funções puras com testes): `view` (`foryou` · `all` · `ai` · `remote` · `saved` · `prepared`), `q` (até 80 caracteres; ignora acentos e maiúsculas) e `f` (`can,new,soji|tech|world`). As vistas dependem do plano (`jobsViews`): Pro/trial com perfil e escolhas: Para ti · Todas · Vagas IA · Remotas · Guardadas · Preparadas; sem perfil: sem Para ti; Grátis: Todas · Vagas IA · Remotas · Guardadas. A primeira é a de omissão e nunca se escreve na URL; valores desconhecidos caem na omissão. Os outros parâmetros (por exemplo `job`) ficam.
  - **Vagas IA** (`ai`, 04/12, `isAiJob`): todas as vagas do quadro SOJI (`source` `soji`) e as vagas Tech & Startups e Pelo mundo cujo título é treino de IA (faceta de área `ai_training`: trainer, annotator, rater, evaluator junto de uma palavra de IA; nunca engenharia de IA). Não tem origem: a secção Origem esconde-se e um `f=soji|tech|world` na URL é ignorado e não volta a ser escrito (`jobsOriginFor`).
  - **Remotas** (`remote`, 04/12, `isRemoteJob`): a faceta de modo diz remoto (a mesma regra do filtro "Remoto" do painel), em todas as origens; sem facetas, o `remote` da linha. A Origem mostra só IA e Tech & Startups (`f=world` é ignorado).
  - Remotas lê as vagas remotas da base mundial (303 mil no VPS a 04/12), página a página: "Ver mais vagas remotas" (30 por página, `moreRemoteJobs` → `moreRemoteForAccount` → `readRemotePage` em `world-feed.ts`). Os espelhos de Tech & Startups (`techSlug`) entram como linhas Tech (`tech:<slug>`, o painel abre-os como hoje); as remotas lidas dos sites de carreiras entram como Pelo mundo remotas (`world:<slug>`). Leitura pelo índice `WorldJob_closedAt_workMode_postedAt_firstSeenAt_idx` com cursor (postedAt, firstSeenAt, id), nunca OFFSET; uma ligação por processo, limite de 4 s por instrução e orçamento de 4 s por página; ocupada ou lenta → o aviso BUSY e "Continuar a procurar", nunca um erro. Linhas já na lista não se repetem (por slug).
  - Com pesquisa, "Novas" ou filtros do painel a primeira página carrega sozinha; a pesquisa e os filtros são verificados no servidor com as regras do browser (`foldSearch`, `matchesFilters`), por isso nenhum filtro fica desativado; cidade ou modos sem "remoto" não leem nada (`remoteImpossible`). Com uma origem escolhida, Remotas fica nas linhas carregadas (`remotePaging`).
  - **Todas inclui as remotas** (decisão do PO 04/12): as linhas que Remotas trouxe também aparecem em Todas (uma vez, por slug), e o "Ver mais" de Todas pagina **dois fluxos** — Pelo mundo híbridas/presenciais (âmbito e filtros como antes) e as remotas (a mesma leitura de Remotas) — juntos no servidor, mais recentes primeiro (postedAt desc com as sem data no fim, firstSeenAt desc, id desc), 30 por página (`moreAllForAccount`, `mergeAllPages` em `world-cursor.ts`). Cursor composto opaco `m1~<pelo mundo>~<remotas>`: cada parte é `-` (não começou), `x` (acabou) ou o cursor do próprio fluxo (id mundial; `r1.…`); cada fluxo só avança pelas linhas que deu à página. Um fluxo ocupado, lento ou acabado não para o outro. As duas leituras correm uma a seguir à outra (partilham a única ligação da App). Contagem de Todas: o total exato de antes com as linhas Tech carregadas trocadas pelo `mode.remote` do `snap:facets` (`allCaptionTotal`); com pesquisa, "Novas", filtros ou "Só as que posso" diz "N+" até ao fim das páginas. Sem filtro "Remoto + híbrido": os modos ficam separados.
  - Contagem sem pesquisa nem filtros: `snap:facets` › `mode.remote` (nunca um COUNT no pedido) + as remotas do quadro SOJI. Todos os planos, como "Ver mais vagas pelo mundo" em Todas; o Grátis sem % nem notas de elegibilidade.
  - Vagas IA filtra as linhas carregadas (sem leitura da base mundial); paginá-la exigiria um índice para `appAreas` ou uma lista de postings `ar:ai_training` com as remotas incluídas.
  - Com 6 vistas a barra cabe numa linha em largo; quando não cabe, a vista passa para a sua própria linha e, abaixo da sua largura, faz scroll dentro do trilho (o `Segmented` mantém a vista escolhida à vista).
  - A URL muda com `history.pushState` (vista e filtros: "voltar" desfaz) ou `replaceState` (pesquisa, 250 ms depois de parar de escrever; limpar é imediato), sem ida ao servidor: o Next mantém o `useSearchParams` sincronizado e a lista filtra-se no browser. Cada mudança parte da URL atual, não do último render, para dois cliques rápidos não se anularem.
  - Mudar de vista mantém a pesquisa e os filtros.
- Vazios, por causa (QA M1):
  - Guardadas e Preparadas vazias (a vista em si, antes da pesquisa) mostram o seu vazio com "Ver vagas para ti" (ou "Ver todas as vagas" quando não há Para ti), que limpa tudo e muda para a primeira vista.
  - Vagas IA e Remotas vazias (a vista em si) mostram o seu vazio ("Não há vagas IA abertas neste momento" / "Não há vagas remotas abertas neste momento") com "Ver todas as vagas", que limpa tudo e muda para Todas.
  - Só pesquisa, sem filtros: "Nenhuma vaga com «q»" + "Limpar pesquisa".
  - Com filtros (com ou sem pesquisa): "Nenhuma vaga com esta pesquisa … limpa os filtros" + "Limpar filtros" (limpa pesquisa e filtros).
  - Sem pesquisa nem filtros, sem primário.
  - Depois de um destes botões, o foco vai para o título da primeira linha, ou para a vista escolhida se não houver linhas (o botão desaparece com o vazio).
- Leitor de ecrã: a legenda é a **única região viva** e nunca sai do DOM. Com linhas diz "N vagas · …"; sem linhas fica escondida (`sr-only`) e diz "0 vagas · <título do vazio>". O `EmptyState` não é vivo, para não anunciar duas vezes.
- Comparar (APP-518): a seleção vive na URL, `?cmp=a,b,c` (`src/lib/app/jobs-compare.ts`: `parseCompare`, `toggleCompare`, `writeCompare`, slugs validados, sem repetidos, máx. 3 `COMPARE_MAX`), por isso sobrevive a recarregar, a mudar de vista ou de filtro e a ligações partilhadas. Marcar usa `replaceState` (não cria entradas no histórico). Slugs que não estão na lista (vaga fechada) e qualquer `cmp` no Grátis são ignorados. A seleção é **global** (todas as vistas e filtros; decisão do Lead 26/11, QA I3). As vagas marcadas que a vista ou um filtro escondem continuam a contar. Com 1–2 marcadas a legenda diz "N marcadas", seguida de "· Limpar seleção" (botão `link`, em todas as vistas); a 3/3 diz o motivo ("3 de 3 marcadas · desmarca uma para trocar"). Limpar a seleção leva o foco para a primeira linha. A barra de comparar mostra todas as marcadas, estejam ou não na vista.
  - **Barra** (`CompareBar`, em `compare.tsx`, sobre o `FloatingBar`): chips com o título de cada vaga marcada e × ("Desmarcar <título>"; o foco passa para Comparar, ou para a lista quando não sobra nenhuma), "N de 3 selecionadas" (`aria-live`), "Limpar" e "Comparar" (botões de tamanho normal, 44 px no telemóvel). Com 1 marcada, o motivo "Marca pelo menos 2 para comparar" substitui a contagem, em texto visível, e "Comparar" fica focável com `aria-disabled` e `aria-describedby` para esse texto. Os chips fazem scroll horizontal com o esbatido da biblioteca (`useEdgeFade`); o × tem 44 px de toque. Enquanto a barra está visível, a legenda da lista não mostra "Limpar seleção" (quem limpa é a barra); a contagem e o motivo dos 3/3 ficam. No telemóvel ocupa a largura, chips numa linha com scroll e ações na seguinte. À 4.ª não há aviso: as caixas ficam indisponíveis com o motivo na legenda (APP-515 QA I5, substitui o item 1 do ticket).
  - **Diálogo** (`CompareDialog`, `Dialog wide`; folha de baixo no telemóvel): `<table>` real com legenda `sr-only`, cabeçalhos de coluna = vagas (título + empresa, `scope="col"`) e de linha (`scope="row"`): Tarifa (destacada, fg 550; `PayCell`), Onde (`WhereCell`: o mesmo formatador da linha, nomes pt-PT/es-ES calculados no servidor, curto "Áustria, Bélgica +40", com "Ver todos (42)" que expande no sítio, `aria-expanded`), Horas, Elegibilidade (`EligibilityIcon` + texto), Compatibilidade (n/100) e Porque te serve (até 3), e por fim "Abrir" por coluna. A coluna de rótulos é discreta (13 px, fg-3, sem hifenização; 136 px, 120 no telemóvel) e fica fixa à esquerda no telemóvel, onde a tabela faz scroll lateral. Tudo vem das linhas, exceto as horas, carregadas para as vagas escolhidas numa só server action (`jobsCompareFacts`, só planos pagos), com skeleton enquanto chegam.
  - **URL e foco:** o diálogo é uma camada na URL (`?compare=1`, `useUrlLayer` shallow), por isso voltar fecha-o; ao fechar, o foco volta a Comparar. "Abrir" troca o diálogo pelo painel numa **nova** entrada do histórico (QA M7): voltar fecha o painel e reabre o diálogo (o foco vai para o título dele); Esc, × ou fundo só fecham o painel, e o foco vai para "Comparar" (`JobPanel onReturnFocus`).
  - A tabela fica dentro de uma região com scroll (`tabIndex=0`, `role="region"`, "Tabela de comparação, desliza para ver mais", anel de foco).
  - **URL arrumada ao carregar** (QA M3/M6, `replaceState`): itens de `cmp` inválidos ou fora da lista saem, `cmp` escreve-se com vírgulas literais (também no `layerHref` da biblioteca), um `compare` sem 2 vagas ou com `job` sai (o painel ganha).
  - **⌘K:** "Comparar vagas" abre Vagas e, se já estás em Vagas, mantém a seleção e os filtros; a ferramenta da calculadora chama-se agora "Comparar propostas" (en "Compare offers", es "Comparar ofertas"). O v1 não muda.
- Alertas (cabeçalho, a partir de 900 px): `secondary` com `choices` — "Alertas: diários" com Diários · 08:00 / Semanais · segunda / Desligados, a mesma action do v1 (`setAlertFrequency`), otimista, com aviso "Alertas atualizados". Se falhar, volta o último valor confirmado e o erro diz-se em frase ("A sessão terminou. Entra outra vez." · "O teu plano não permite alertas." · "Não foi possível guardar. Tenta outra vez."), nunca o código. Só o pedido mais recente pode desfazer (contador de pedidos), para duas mudanças rápidas não se pisarem. Só aparece quando o plano pode editar alertas.
- `JobsScreen`: `PageHeader` (+ Alertas e ⋯ "Verificar uma proposta") + `JobsToolbar` + `JobsList` + `CompareBar` e `CompareDialog` (APP-518), com a seleção lida da URL (`cmp`).
- `JobsClient` (`jobs-client.tsx`, APP-517): o lado cliente da página. Junta `JobsScreen` e `JobPanel`, guarda o painel na URL com `useUrlLayer("job", { shallow: true })`, os estados mudados no painel (guardar, desfazer, candidatei-me) por cima dos da lista até ao próximo render do servidor, e os Alertas (action do v1, otimista).
- `JobPanel` (`job-panel.tsx`, APP-517), o momento de decisão: em 5 segundos, posso candidatar-me, quanto paga e o que fazer.
  - **Abre logo** com os dados da linha (título, empresa, tarifa, região, elegibilidade, pontuação). A descrição, as horas e o estado da preparação chegam numa **só** server action (`jobPanelData`; as server actions correm uma a seguir à outra, por isso duas chamadas dobravam a espera), com skeleton só depois de 300 ms (`useDelayedFlag`) e `LoadingStatus`. O URL muda sem ida ao servidor, por isso nenhum clique se perde enquanto a página compila.
  - **Cabeçalho:** título (foco inicial) · empresa (fg-2, 550) · região · idade, e chips com ícone: tarifa (`Banknote`, ou "Tarifa não indicada"), horas (`Clock`, de `job.meta.hoursPerWeek` via `JobDetail.hoursPerWeek`, só quando existe) e "Tech & Startups". Tarifa e horas visíveis sem scroll a 390.
  - **Hierarquia:** os títulos das secções do painel ("A tua preparação", "Porque te serve", "Sobre a vaga") são `.v2-heading` (16/600); a descrição e as dicas usam `.v2-prose`, onde os títulos internos do Markdown ficam a 14/600, sempre abaixo das secções.
  - **Corpo, sem molduras:** elegibilidade em linha (`EligibilityIcon` + resultado + frases de `eligLines`, citação do anúncio e aviso em `caption`); no Grátis, a linha com cadeado "Podes candidatar-te? · Porque te serve" e a explicação. Depois "A tua preparação" quando existe (a preparar: skeleton; pronta: `Segmented` Mensagem/CV, texto, Copiar, PDF, Word, Editar CV e dicas). Depois "Porque te serve" com o `FitScore inline` (só Pro/trial; até 4 partes do perfil que contaram, calculadas no servidor com `fitWhyTexts`: profissão, título procurado ou área com o nível, tipo de trabalho escolhido, competências encontradas, nível do título; depois os fatores do motor com `matchReasonList`; a % sai de `fitPercent`, limitada a 0–100). Numa vaga pontuada que **não** é compatível (nível a 2+ níveis, tipo de trabalho não pedido, língua que não indicaste), em vez da % e de "Porque te serve" aparece "Não conta como compatível" com o motivo ("Nível muito abaixo do teu: estágio ou júnior"; `notFitText`, QA I1). Por fim "Sobre a vaga" (Markdown cortado a 12 linhas com "Ler tudo"/"Mostrar menos", que expande no sítio) e "Confirmada aberta a …".
  - **Rodapé (APP-552, substitui a tabela abaixo no v2):** um só primário **"Candidatar"** (sem estrela), decidido por `applyStage` (`src/lib/app/apply-flow.ts`, puro, testado): `apply` abre o diálogo na escolha (legenda = quota IA quando a IA se pode usar); `preparing` abre-o no progresso (legenda `role=status` "A IA está a preparar…"); `review` abre-o na revisão; `applied` mostra o estado ("Candidatada · Ver em Candidaturas", ligação); `closed`/`error`/`loading` como antes. Depois a linha Guardar · Anúncio · ⋯ ("Já me candidatei" fica no ⋯ até a vaga estar candidatada). A tabela de `primaryState` abaixo é anterior ao APP-552: descreve os estados da preparação IA que `primaryState` (`src/lib/app/job-panel.ts`) ainda calcula.
  - **Diálogo "Candidatar"** (`apply-dialog.tsx`, `ApplyDialog`; `Dialog`, folha de baixo abaixo de 900 px; remonta a cada abertura com `key`; o foco vai para o título a cada passo novo): 1) **escolha** — `ChoiceList single` "CV personalizado para esta vaga" (Sparkles + quota, pré-escolhida quando se pode usar; bloqueada com `disabledReason` quando `aiOption` dá `trial`/`pro`/`no`/`quota`; Grátis vê o link "Começar 7 dias grátis"/"Ver o Pro" — este bloqueio substitui o popup do Pro ao candidatar no v2) ou "Um CV que já tens" (versões da App e ficheiro importado, origem e data, sugerido primeiro — `rankCvChoices`, um CV feito para outra vaga só é sugerido se não houver outro). Com "Um CV que já tens" sem mensagem IA, o rodapé tem logo **"Abrir anúncio"** (3 toques, 2 no Grátis) e, se o anúncio aceitar email, o link "Ou enviar por email". "Partir de" mostra nome · origem · data. A caixa "Escrever também a mensagem com IA" gasta 1 preparação (`kind: MESSAGE`); indisponível com motivo sem quota/Grátis/ficheiro importado/vaga já preparada. **Consentimento da IA uma vez por conta** (Pedro 30/11): só a primeira preparação mostra a caixa; depois uma linha "Os teus dados vão para o nosso fornecedor de IA (Anthropic) só para preparar isto · Gerir em Definições" (`/settings#ai`). 2) **progresso** — os estados reais da fila (`prepSteps`), `StatusDot` + spinner, `role=status`, "Podes fechar…". Falhou → volta à escolha com "não contou". 3) **revisão** — Mensagem/CV (`Segmented`, só com CV feito pela IA), Copiar, PDF, Word, Editar; "Escolher outro CV" volta sempre à escolha, também com a preparação pronta. **"Abrir anúncio"** é o primário sempre que a vaga tem ligação; o email do anúncio (`extractApplyEmail`, só instruções claras) aparece como alternativa "Ou enviar por email" (`mailto:` com assunto e, se couber, a mensagem; o PDF real descarrega-se ao lado; um .docx importado não é oferecido como PDF), e só é primário sem ligação. Um endereço que não dá ligação válida cai no anúncio. Sem ligação nem email: a frase que explica + "Já me candidatei".
  - **Registo ao abrir** (`startApply`): Guardada, `listingOpenedAt`, o CV escolhido (`cvVersionId` + `cvChoice` version/file/device; a escolha atual substitui sempre a anterior; Desisti volta a Guardada). O detetor do regresso (`createReturnWatch`, `return-watch.ts`, puro e testado) arma-se **no clique, antes de esperar pelo servidor**, nos dois caminhos e também no botão "Anúncio" da linha de baixo, que regista com o CV sugerido (1 toque).
  - **"Já te candidataste?"** (`shouldAskApplied`): ao voltar à App depois de abrir o anúncio (blur/visibilitychange → focus) ou na próxima abertura do painel, o rodapé troca o primário pela pergunta (foco no texto, `aria-live`): "Sim, candidatei-me" → Candidatada com Desfazer (`useUndoable`, `answerApplied`/`undoApplyAnswer`; idempotente entre separadores; o aviso só fala do CV quando há um ligado); "Ainda não" → fica, e 2 dias depois aparece a tarefa em Hoje. Uma vez por abertura do anúncio, nunca duas seguidas.

    | Estado | Primário | Legenda |
    |---|---|---|
    | `prepare` | Preparar CV e mensagem com IA | "Restam 7 de 10 esta semana · renovam à segunda" |
    | `check` | o mesmo, ativo | "Confirma as condições acima… · Restam…" |
    | `retry` | o mesmo (a última falhou e não contou) | a frase da falha |
    | `running` | `loading` com `loadingLabel` "A preparar…" (spinner + texto) | nenhuma; a secção "A tua preparação" diz "Avisamos-te no sino e por email." (`role=status`) |
    | `ready` | Abrir o anúncio para te candidatares | "Copia a mensagem acima…"; o secundário passa a "Já me candidatei" |
    | `no` | desligado com motivo visível (`disabledReason`) | "O anúncio exclui-te…" |
    | `quota` | desligado com motivo visível | "Já usaste as 10 desta semana. Voltam na segunda." |
    | `trial` (Grátis) | Preparar com IA · 7 dias grátis → diálogo do trial (`startTrial`) | — |
    | `pro` (Grátis, semana grátis já usada) | Ver o Pro → plano | o texto do Pro |
    | `listing` (preparação IA desligada) | Abrir o anúncio para te candidatares | — |
    | `error` (o pedido falhou) | nenhum; o corpo mostra "Não foi possível carregar esta vaga." + "Tentar outra vez" (o foco volta ao título) | — |
    | `closed` (a vaga fechou) | Ver outras vagas → fecha o painel | — |
  - **Guardar** (QA I2–I4): um pedido de cada vez (cliques repetidos são ignorados, o botão mostra que está a carregar). `createApplication` devolve `created` e o estado real: só quando **esta** ação criou a linha há aviso com Desfazer (`useUndoable`), que apaga essa linha; se já existia, o aviso diz "Já estava nas tuas candidaturas", sem Desfazer, e o botão mostra o estado real. O foco passa para "Guardada" (ligação para Candidaturas, `BookmarkCheck`) e, depois de Desfazer, volta a "Guardar". No servidor, dois pedidos ao mesmo tempo nunca deixam duas linhas: depois de criar, a linha mais antiga ganha e a duplicada é apagada (sem mudar o schema). O limite do Grátis aparece no aviso de erro, com "Tentar outra vez".
  - **⋯:** "Esta vaga é segura?" (verificador de ofertas, com `?job=`), "Copiar ligação" (`?job=`) e "Já me candidatei" (quando ainda não está pronta). "Esconder vagas desta empresa" não existe ainda, por isso fica fora.
  - **Diálogos** (`job-panel-dialogs.tsx`): `PrepDialog` (CV de partida com `Select`, nota curta com `Input`, consentimento com `Checkbox`; o botão Preparar fica indisponível com motivo enquanto o consentimento não está marcado) e `TrialDialog` ("7 dias de Pro, grátis", sem cartão; erros com os textos da página do plano).
  - **Ligações para vagas fora da lista** (sino, e-mail, "Copiar ligação"; QA I5): o `JobsClient` pergunta ao servidor (`jobPanelData`). Vaga aberta: o painel abre com os dados do detalhe. Vaga que fechou: o painel mostra título, empresa e "Esta vaga fechou a 25 nov.", com o primário "Ver outras vagas". Vaga desconhecida: aviso "Esta vaga já não existe." e o `?job=` sai da URL sem entrada no histórico.
  - **Descrição:** ligações do anúncio abrem num separador novo (`rel="noopener noreferrer"`, ícone e "(abre noutro separador)" para o leitor de ecrã). "Ler tudo" tem alvo de 24 px (44 no telemóvel).
  - **Fechar** (Esc, fundo, ×, voltar do browser): o foco volta ao título da linha que abriu o painel, também depois de uma ligação direta, se a linha estiver na lista; senão vai para o recurso da página.
  - **Estado da preparação:** `useJobPrep` (`use-job-prep.ts`), que repete o pedido a cada 4 s enquanto está a preparar. No painel v2 corre em modo `manual`: o primeiro estado chega como `seed` com o `jobPanelData`.
  - **Forçar cada estado para capturas:** `scripts/ux/job-panel-states.mjs` (só base de dados local) explica que vaga e conta mostra cada estado e, com `up [running] [pro] [listing]` / `down`, cria e repõe exatamente: uma preparação RUNNING na conta trial (estados `running` e `quota`), a semana grátis usada na conta Grátis (`pro`) e o switch `job_prep_enabled` desligado (`listing`). O `report.json` do banco de capturas junta as várias corridas na mesma pasta (`runs` + capturas).
- Dados: `SojiJob` (`src/lib/app/jobs-feed.ts`) traz agora `location` e `remote`. Regras puras em `src/lib/app/format-pay.ts` e `src/lib/app/job-row.ts`, com testes.

**Hoje** · `v2/screens/today/` · APP-521/522/523 (todos os planos)
- `TodayScreen({ data, jobsCopy })`: `PageHeader variant="greeting"` ("Bom dia/Boa tarde/Boa noite, {nome}", pela hora local da conta: 05–11 · 12–19 · resto; `dayPart`/`localHour`) com a linha de estado "{Dia}, 26 de novembro · **N coisas** para hoje e **M vagas novas** para ti." (`stateLine`: só as partes com valor; nada → "Está tudo em dia."; vagas novas = vagas para ti com menos de 72 h, `isFreshJob`), depois `StatStrip` e "Para fazer".
- Grelha: uma coluna no telemóvel, por esta ordem: números, Para fazer, Vagas para ti, Esta semana, Academy; a partir de 900 px `minmax(0,1.7fr) minmax(0,1fr)` (utilitários `@min-[900px]/app:`), com Vagas para ti no fim da coluna principal e Esta semana + Academy na lateral.
- `StatStrip` com 3 números, cada um leva ao destino: Candidaturas ativas ("N com resposta", ou "N guardadas" sem respostas), Entrevistas e testes (sempre com meta, para os três números ficarem iguais: "próxima: agora" (até 30 min depois do início) · "hoje, 15:00" · "amanhã, 15:00" · "sáb, 28 nov, 10:00", "sem data marcada" quando há candidaturas em Teste ou Entrevista mas nenhuma data à frente, ou "nenhuma marcada" quando o número é 0 (QA I2 do APP-522); só candidaturas em Teste ou Entrevista e eventos que ainda não passaram, o mesmo filtro do número, `nextLiveEvent`/`isLiveEvent`, QA I1), Ganhos de {mês} (`fmtMoney`; com meta, barra + "80 % de 2 000,00 €" e `progressLabel` "80 % da meta de 2 000,00 €"; sem meta, "Definir meta", e o item leva diretamente ao diálogo da meta em Dinheiro (`/finance?goal=1`, QA M3); sem nada no mês nem meta, "–" e "Regista os teus ganhos"). Os números aparecem já no valor final (decisão de 26/11, `useCountUp`): o critério do ticket "números contam ao entrar" fica substituído por essa regra.
- "Para fazer" (`src/lib/app/today-tasks.ts`, regras puras com testes; dados em `src/lib/app/today-v2.ts`, `loadTodayV2`, as mesmas fontes do v1, sem mudanças no schema): até 5 linhas por urgência — entrevista ou teste hoje (Teste/Entrevista, ainda por acontecer ou a decorrer há menos de 30 min: "agora") → painel da candidatura · lembretes de hoje ou em atraso (7 dias) → Calendário · seguimentos (Candidatada sem resposta: lembrete a vencer em 2 dias ou, sem lembrete, 7+ dias, a mesma regra da nota de Candidaturas; a mais antiga primeiro) → painel da candidatura ("Abrir": a App não tem rascunho de mensagem de seguimento, por isso a ação não promete escrever) · preparação IA pronta e ainda não candidatada (14 dias) → painel da vaga · horas de hoje (trabalhos ativos e plano que regista) → `openCapture("horas")` · vagas da semana chegaram → Vagas · configuração por acabar (`onboardingStep < 5`, → onboarding) ou, depois, perfil incompleto (→ Perfil). Cada linha: `RowIcon` por tipo, título com o objeto, meta com o porquê, `actionLabel` em brand ("Abrir", "Registar", "Continuar", "Completar") e chevron; a linha inteira faz a ação. Com mais de 5, "Ver todas (N)" no cabeçalho da secção abre o resto no sítio (`aria-expanded`). Sem tarefas, uma frase com o dia das próximas vagas para ti.
- **"Ainda te queres candidatar a {título}?"** (APP-552, `applyLater`, `applyReminderDue`): 2 dias depois de "Ainda não", enquanto a vaga está Guardada e aberta (`openJobRefs`, consulta leve, antes do limite de 5), uma vez por vaga (`applyReminderDoneAt`), sai de Hoje 14 dias depois. A linha abre o painel da vaga; o ⋯ da linha tem "Candidatei-me" e "Já não quero" (Desisti), ambos com Desfazer.
- **Esta semana** (`WeekAgenda`, `week-agenda.tsx`, APP-522, decisão R2.4): uma lista, não um calendário. Hoje sempre, depois só os dias com alguma coisa, até hoje + 6 e no máximo 5 dias (`groupWeek`). Cada dia: coluna de 44 px com o dia da semana (legenda 12/600 em maiúsculas com tracking; o ticket pedia 11 px, a biblioteca não desce de 12) e o número (18/650; hoje em brand-text), depois os eventos, cada um um `StatusDot` e uma linha de 14 px (ligação quando tem destino; 32 px de altura, 44 no telemóvel): entrevista e teste nas cores do estado (como em Candidaturas) com hora, "Vagas para ti" (segunda 08:00 de Lisboa, mostrada na hora local da conta) em brand, pagamento previsto (rendimentos PENDING) e dia de pagamento das plataformas ativas em success, só quando o texto livre `payDay` segue um padrão explícito (QA I1: nunca inventar): semanal "todas as sextas" / "every Friday" / "weekly on Friday" / "cada viernes"; mensal "dia 15 de cada mês" / "on the 15th of each month" / "monthly on the 15th" / "el día 15 de cada mes". "net 30", "within 7 days", "N dias após…", "2x/month", "dia 5 útil", intervalos ("lunes a viernes", "1st and 15th") ou só "terça" não dão evento; quinzenal ou à tarefa também não, lembretes e fim de trabalho em fg-3. Hoje sem nada: "Nada marcado". "Calendário" no cabeçalho → `/calendar` (no telemóvel é um dos caminhos para o Calendário, que não está na barra inferior); quando o limite de 5 dias esconde dias com eventos, a última linha é "+N dias com eventos · Calendário" (`weekWindow().hidden`, QA M1). Regras puras e testes (fusos, mudança de mês e de ano) em `src/lib/app/today-week.ts`; os dados vêm de `loadTodayV2`. Classes `.v2-week*` em `app-v2.css`.
- **Vagas para ti** (`ForYou`, `for-you.tsx`, APP-522): as 4 primeiras de `pickForYou` (as mesmas de Vagas › Para ti, nunca uma "não podes"), `JobRow` sem checkbox, com a % de compatibilidade (APP-551); cada linha é uma ligação para `/jobs?job=<slug>` (o painel abre em Vagas: um só painel, e voltar regressa a Hoje). "Ver as N" → Vagas. Sem vagas: "As vagas para ti chegam segunda às 08:00." + "Ver todas as vagas" (`/jobs?view=all`).
- **Academy** (`AcademyRow`, `academy-row.tsx`, APP-522): uma linha com o módulo do próximo passo por fazer ("Módulo 3 de 6 · 12 min") → `/academy`. Só com a Academy aberta (`academyVisible`) e com acesso (`ent.can("academy")` ou curso comprado); com tudo feito, não aparece.
- **Vagas novas na sidebar** (APP-522, vindo do APP-514/515): `freshForYouCount` (`src/lib/app/for-you-badge.ts`) conta as vagas para ti com menos de 72 h (a regra do chip "Nova"); o número carrega depois de a página aparecer (server action `getJobsNewCount`, chamada pelo shell; o layout recebe só `counts.jobsNew: boolean`), para nenhuma página esperar pela lista pontuada (QA M3); fica em cache por conta e língua 5 minutos e depois serve o valor antigo enquanto atualiza em segundo plano (`cachedFreshForYouCount`). Só planos com pontuação. Não aparece na barra inferior do telemóvel.
- **Grátis** (APP-523, decisão R4.4 "dados reais, valor escondido"): até a configuração acabar, a linha de estado é "Vamos pôr a tua procura a andar. Faltam N passos." e aparece o `Banner` "Configuração: N de 5 passos" com "Continuar" (`/onboarding`), o primário da página (a tarefa "Termina a configuração" sai, para não repetir). Sem números (`stats` null, como no protótipo). Para fazer do Grátis: "Guarda as vagas que te interessam" (sem nenhuma guardada) → Vagas, "Faz o CV check grátis" ("X de 3 este mês", só com verificações por usar) → `/cv-check` (passa para Perfil quando o Perfil v2 existir), e lembretes/seguimentos se houver. Sem pontuação (Grátis, só leitura ou expirado; a regra é `!ent.can("alerts")`, QA I2), a secção chama-se "Vagas recentes" (`loadRecentFree`): as 5 vagas reais mais recentes de Todas (lista pública, sem pontuação), `JobRow locked`, e no fim a linha de convite "Porque te servem, e CV + mensagem com IA" com "7 dias grátis" (ou "Ver o Pro" com a semana já usada). Vazio: "Não há vagas novas agora." (nunca a promessa de segunda às 08:00).
- Saíram de Hoje v2: calendário mensal, funil, "Trabalhos ativos" e o KPI "Próximas vagas para ti" (a informação vai para Esta semana, APP-522). Hoje é o mesmo ecrã para todos os planos.

**Candidaturas** · `v2/screens/applications/` · APP-519/520 (decisão R3.2: lista agrupada por omissão em todas as larguras; o quadro só a partir de 900 px, por escolha)
- `ApplicationsScreen` (`applications-screen.tsx`): `PageHeader` ("Candidaturas"; descrição "Tudo o que guardaste ou a que te candidataste." ou, no Grátis, "X de 15 candidaturas ativas no plano Grátis." e, a 15/15, a explicação de como juntar outra; primário "+ Candidatura" → `openCapture("candidatura")`, que explica o limite do Grátis, nunca um botão cinzento; ⋯ com "Ver no calendário" (ligação secundária para o destino Calendário), Treino de entrevista (planos pagos), Importar candidaturas e Exportar CSV) → `CountFilters` com os 6 estados vivos (Guardada, Candidatada, Teste, Entrevista, Oferta, A trabalhar), cada um um filtro `?st=` (`pushState`: voltar desfaz) → pesquisa `?q=` (`Input` com lupa e ×, 250 ms, `replaceState`, Esc limpa) → grupos.
- Grupos (`src/lib/app/applications-view.ts`, regras puras com testes): ordem de urgência Entrevista, Oferta, Candidatada, Teste, Guardada, A trabalhar e, no fim, **Encerradas** (rejeitada, sem resposta, desisti), recolhido por omissão (decisão do Lead 26/11: o ticket não dizia onde ficavam os estados encerrados). Grupos vazios não aparecem; dentro de cada grupo, a mais recente primeiro. Cada grupo é um `RowGroup` com uma `List .v2-stagger`; os grupos recolhidos ficam por conta no `localStorage` (`soji.apps.collapsed.<hash da conta>`, com try/catch). Filtrar por um estado mostra o grupo dele aberto enquanto o filtro está ativo, sem mexer na preferência guardada; recolhê-lo à mão volta a gravá-la. Depois dos botões do vazio, o foco vai para o título da primeira linha ou para a pesquisa. Região viva `sr-only` com "N candidaturas".
- Linha (`ApplicationRow`, `application-row.tsx`): título; meta = empresa · data (`fmtDate list`, fuso da conta) · nota de estado (`statusNote`): entrevista ou teste marcado ("Entrevista · terça, 1 dez, 15:00", com `fmtTime`), "Sem resposta há 19 dias" em warn (Candidatada há ≥ 7 dias) ou "Preparação pronta". À direita, o **botão de estado** (secundário `sm`, ponto + estado + chevron; 136 px de largura mínima a partir de 560 px, para alinhar) abre o `Menu` "Mover para" (os outros estados vivos) + "Encerrar como" (os encerrados). Abaixo de 560 px o botão mostra só o ponto e o chevron, porque o cabeçalho do grupo já diz o estado; o nome acessível é sempre "<estado>, mudar estado". ⋯ (`hoverActions`): Abrir vaga, Nota (`NoteDialog` com `Textarea`, `updateApplication`), Lembrete (`openCapture("lembrete", { what })`), Apagar (`danger`).
- Clique na linha ou no cartão: abre o **painel da candidatura** (`?app=<id>`, APP-520, abaixo). "Abrir vaga" fica no ⋯ da linha e no rodapé do painel.
- **Lista / Quadro** (APP-520): `Segmented` com ícones (lista, colunas) ao lado da pesquisa, só com o shell largo (`useAppWidth() === "wide"`, ≥ 900 px); abaixo disso não aparece e fica sempre a lista. A escolha fica por conta neste browser (`soji.apps.view.<hash da conta>`, `readView`/`viewKey` em `applications-view.ts`, com try/catch e memória quando o armazenamento falha).
- **Quadro** (`ApplicationsBoard`, `board.tsx`): uma coluna por estado vivo na ordem do funil (Guardada → A trabalhar; `boardColumns`); as encerradas ficam na lista ("N encerradas na lista · Ver na lista", que passa para a lista com o grupo Encerradas aberto). O quadro tem scroll só dentro de si (`.v2-board`, `overflow-x: auto`): a página nunca rola na horizontal. Colunas com cartões flexíveis entre 220 e 300 px (a 1440 cabem todos os estados quando há colunas vazias), fundo `--v2-surface-2`, raio 14; coluna vazia de 56 px com o nome na vertical, que mostra "Arrasta para aqui" no hover e se abre para 160 px enquanto se arrasta um cartão. Quando mesmo assim não cabe, aparece o esbatido nas pontas (`useEdgeFade`) e a dica visível "Há mais colunas: desliza para o lado", e a região (`role="region"` com nome) passa a receber foco para rolar com o teclado. Cartão: superfície com borda, hover `--v2-shadow-lift` + `translateY(-1px)`, a arrastar `rotate(1deg) scale(1.02)` + `--v2-shadow-pop`, cursor grab/grabbing; zona de largada com contorno brand tracejado. Teclado: o título do cartão é um botão (Enter abre o painel), **M** (ou o botão ⇄, "Mover para: <título>", que com rato só aparece no hover ou com foco dentro do cartão e no toque fica sempre) abre o mesmo `StatusMenuContent` da linha (`isMoveKey`, testado). Arrastar e teclado chamam o mesmo `onMove` (mesmo aviso com Desfazer); o foco segue o cartão para a coluna nova e, depois de Desfazer, volta ao cartão reposto na coluna antiga (`focusAfterUndo`). Um só anúncio por mudança: o aviso ("Movida para X", depois "Reposta"), que o sonner lê; o quadro não tem uma segunda região viva (APP-520 QA M1). Com o filtro de estado, só essa coluna.
- **Painel da candidatura** (`ApplicationPanel`, `application-panel.tsx`): `Sheet` com `useUrlLayer("app", { shallow: true })`; abre logo com os dados da linha e carrega o resto numa só chamada (`applicationPanelData`: histórico, CV ligado, versões de CV, datas do lembrete), com esqueleto só depois de 300 ms e, se falhar, "Não foi possível carregar esta candidatura." + "Tentar outra vez". Cabeçalho: título (foco inicial), empresa · "Candidatura a <data>", o estado como botão-menu (`StatusMenuContent`). Secções (títulos `v2-heading`): **Linha do tempo** (a mais recente primeiro, cada passo com a cor do seu estado, a mesma do `StatusDot`: o atual cheio, os anteriores em anel; as mais antigas atrás de "N passos anteriores", `panelTimeline` em `src/lib/app/application-panel.ts`), **Notas** (`Textarea` com o título da secção como nome, `maxLength` 5 000 e contador "n / 5 000" a partir dos 4 500; grava 800 ms depois da última tecla, logo ao sair do campo, quando a ligação volta (`online`) e ao fechar o painel; "A guardar…" → "Guardado", ou "Não guardado · Tentar outra vez" (botão) mantendo o texto e o estado por gravar, numa região `role="status"`. Se a gravação ao fechar também falhar, o ecrã guarda o texto como rascunho e mostra o aviso "As notas não foram guardadas." com "Abrir", que reabre o painel com esse texto e volta a tentar: o texto nunca se perde em silêncio, APP-520 QA I1), **CV enviado** (nome + "Descarregar PDF" `/cv/<id>/export?format=pdf`; `Select` "Versão do CV" para ligar ou trocar), **Lembretes** (próxima entrevista ou teste com "Alterar", ou "Marcar entrevista ou teste"; o lembrete automático "se não houver resposta" enquanto Candidatada; "Novo lembrete" → Registar com `what`) e, em Entrevista nos planos pagos, a linha "Treinar entrevista" (`/interview?app=<id>`), uma `Row` simples sem moldura (nada emoldurado dentro de um painel). **Data da entrevista ou teste** (paridade com o v1): "Alterar" abre no sítio um formulário com `Segmented` Entrevista/Teste, `Field` Data e Hora (no fuso da conta: `eventToUtc` / `eventParts` em `src/lib/app/application-event.ts`), Guardar, Cancelar e "Tirar a data"; a data vai até 365 dias para a frente ou para trás (`eventDateError` em `date-guards.ts`, verificada também no servidor por `updateApplication`: `date_too_far` / `date_too_old`). Gravar ou tirar usa `useUndoable` (aviso "Entrevista a <quando>" / "Data retirada" com Desfazer, que repõe a anterior) e devolve o foco a "Alterar". Os lembretes criados à mão (`ProReminder`) não aparecem aqui: o schema não os liga a candidaturas (TECH_NOTES). Rodapé: "Abrir vaga" quando há vaga ou anúncio. Fechar (Esc, fundo, ×, voltar) devolve o foco ao título da linha ou do cartão. Uma ligação para uma candidatura que não existe mostra "Esta candidatura já não existe." e tira o parâmetro. Mudar o estado no painel não tira o foco do painel.
- **Importar candidaturas** (`ImportDialog`, `applications-import.tsx`): `Dialog` com `FileDrop` (.csv até 2 MB) → o ficheiro é lido no browser (`readApplicationsCsv`) → "N linhas prontas · M de fora", colunas encontradas e as primeiras 5 linhas → "Importar N" (o botão só aparece quando há linhas) chama `importApplications`, que volta a verificar tudo. A pré-visualização já tira as linhas repetidas dentro do ficheiro com a regra do servidor (título + empresa, sem maiúsculas nem espaços à volta; "N repetidas no ficheiro, ignoradas", `dedupeImport`), e umas aspas por fechar (`unclosedQuoteLine` em `csv-parse.ts`) aparecem como erro dessa linha ("Linha N: há umas aspas por fechar…"), lendo só as linhas anteriores, em vez de virarem um título gigante. Ao fechar, o foco volta ao ⋯ do cabeçalho. No Grátis, a importação nunca passa as 15 ativas: as encerradas entram sempre; as ativas para lá do limite ficam de fora e o resultado diz quantas (`limited`, segundo aviso "N candidaturas ativas ficaram de fora: no Grátis acompanhas até 15 ativas."). Contar e inserir correm numa só transação com a conta bloqueada (`accountTransaction`), por isso duas importações ao mesmo tempo não passam as 15.
- Mudar de estado e apagar (`useUndoable`, tokens de desfazer do §7.4): a ação real corre logo; se a linha sai da vista, anima com `.v2-removing` (`--v2-dur-base`, instantâneo com reduzir movimento) e, logo a seguir à mudança local (`flushSync`, antes do `router.refresh`), o foco vai para a linha seguinte, a anterior, o cabeçalho do grupo seguinte ou a pesquisa (escolhido antes da mudança). Em qualquer saída (recusa, rede, 500) a linha volta a ver-se (`try/finally`). Recusas sem repetir (`ActionRefused`): "Esta candidatura mudou entretanto; já não dá para desfazer.", "No Grátis tens no máximo 15 ativas. Encerra uma para repor esta.", "Esta vaga já voltou às tuas candidaturas."; falha de rede: "Sem ligação. Tenta outra vez." com repetir. Desfazer uma passagem a A trabalhar fecha o diálogo de contratação, e o `setupHired` só grava enquanto a candidatura está em A trabalhar. O token de mover é de uso único: está ligado ao evento de histórico que a mudança escreveu, que o Desfazer apaga. Aviso "Movida para X" / "Candidatura apagada" com Desfazer. Mover para A trabalhar pela primeira vez abre o `HiredDialog` (tarifa e dia de pagamento, `setupHired`, como no v1; no v2 com o título neutro "Conseguiste o trabalho!", `v2.hiredTitle`, APP-520 QA M8). Enquanto esse diálogo está aberto, o aviso "Movida para A trabalhar" com Desfazer não perde tempo (política dos avisos, §5 Toast). Chegar a Oferta dispara `window` `applications:offer` (`APPLICATION_OFFER_EVENT`, `{ id, title, company }`) para a celebração do APP-535. No Grátis, trazer uma encerrada de volta a um estado vivo ou repor uma apagada para lá das 15 ativas é recusado com a explicação do limite.
- Vazio (sem candidaturas): `EmptyState` com a ilustração `applications`, "Ainda não guardaste candidaturas", primário "Ver vagas para ti" ("Ver vagas" no Grátis, que não tem Para ti) e ghost "Adicionar à mão". Sem resultados, pela causa: pesquisa → "Nenhuma candidatura com «q»" + "Limpar pesquisa"; só filtro de estado → "Nenhuma candidatura em <estado>" + "Ver todas".
- Capturas com dados variados: `node scripts/ux/apps-states.mjs up` / `down` (só base local) junta 7 candidaturas às contas trial e Grátis de teste e tira-as depois. O quadro captura-se com `--storage "soji.apps.view.=board" --tag board` (APP-520: preferências do `localStorage` por prefixo, e um sufixo no nome dos ficheiros); o painel com `--routes "/app/applications?app=<id>"`.

<a id="novo-componente"></a>
**Dinheiro** · `v2/screens/money/` · APP-525 a 528
- `MoneyPage({ c, tab, access, tools, showFootnote, hidePrimary, children })`: `PageHeader` "Dinheiro" · "Registo pessoal, não é contabilidade.", primário "+ Ganho" (`openCapture("ganho")`, `mobile: "hide"` porque o + do shell já abre o Registar), secundário "Ferramentas" com `items` (Cofre de impostos, Relatório anual, O teu ano, Calculadora de tarifa, Formas de receber, Conferência mensal). `PageTabs` Resumo · Movimentos · Plataformas (`?tab=`, sem `tab` = Resumo; os outros parâmetros mantêm-se). Abaixo de 900 px o cabeçalho não mostra ações, por isso Ferramentas passa a botão de ícone no fim da barra de separadores.
- `access`: `edit` (primário), `read` (conta que deixou de pagar: sem primário, o conteúdo diz que é só leitura), `locked` (Grátis que nunca pagou: a estrutura real e um só `EmptyState` com ilustração `money` e o único upsell, `useUpgrade().open()`, "Experimentar 7 dias grátis" ou "Ver o Pro" com a semana grátis já usada; §7.6).
- **Resumo** (APP-526) · `v2/screens/money/summary.tsx` · `MoneySummaryView({ data, c, locale, canEdit, platformsHref, statementHref, openGoal, currencies })`, dados de `loadMoneySummary(account)` (`src/lib/app/money-summary-load.ts`) e regras puras em `buildMoneySummary` (`src/lib/app/money-summary.ts`), sempre o mês corrente no fuso da conta:
  - `Panel` principal (1,4fr; a coluna inteira abaixo de 900 px): "Recebido em {mês}", o número em `.v2-money` (só ganhos **pagos**, na moeda base, `useCountUp`), e numa linha `meta` o pendente, as horas e o "€/h real" (regra única `realHourly` do APP-524 para o mês todo; "—" com tooltip do motivo).
  - Meta numa frase: "Meta de {mês} · 2 000,00 €" + "Editar" (link), barra de 8 px (`role="progressbar"`) e "Faltam X · cerca de Y por dia útil." (dias úteis seg–sex que faltam, hoje incluído, `workdaysLeft`), "Faltam X." no fim do mês, ou "Meta atingida. Bom mês!". Sem meta: "Define uma meta para o mês" + secundário "Definir meta". Uma meta guardada noutra moeda base é ignorada. O diálogo (um `Field`, "Guardar meta" e, com meta, ghost "Tirar a meta") chama `setGoal`; `/finance?goal=1` abre-o uma vez e tira o parâmetro (Hoje › "Definir meta").
  - `Panel` "Últimos meses" (1fr): `BarChart` com os últimos 12 meses que têm ganhos pagos, mais o mês atual em brand; com menos de 2 meses **não há painel** (seria uma moldura vazia): o painel principal ocupa a linha toda e acaba numa linha `caption` "O gráfico dos últimos meses aparece a partir do 2.º mês com registos." (decisão do Lead, 27/11); com menos de 12, "Começaste a registar em {mês}…". O título da aba é "Dinheiro" no v2 ("Finanças" no v1).
  - Secção "Quanto ganhas mesmo por hora" (link "Plataformas" → `?tab=platforms`): uma `Row` por plataforma com as mesmas linhas de Plataformas (`loadPlatforms`), meta "N h este mês · tarifa X", valor à direita; por baixo, o texto de ajuda partilhado do €/h.
  - Ganhos pagos sem valor na moeda base não entram no número principal: por baixo aparece "N ganhos pagos sem câmbio não estão incluídos · Rever" (warn, link para Movimentos; QA I2). O €/h mostra o rótulo fora do número ("31,85 € por hora real", "— por hora real" com o motivo em tooltip; QA M3). Meta guardada noutra moeda: "A tua meta está em USD; define-a em EUR." com "Definir meta" (QA M1). O diálogo da meta abre no campo (`initialFocus="field"`) e, depois de guardar ou tirar, o foco vai para o controlo que fica no lugar ("Editar" ou "Definir meta"; QA I3).
  - Conta sem nenhum registo (ganhos nem horas): só um `EmptyState` (ilustração `money`) "Regista o primeiro ganho", primário "Registar ganho" (Registar) e ghost "Colar da folha" (Conferência mensal). Nessa altura o cabeçalho não tem primário (`hidePrimary`, um só primário). Nunca gráficos vazios nem bandeiras.
  - **Moeda base** (APP-539 B1, era o "Somar em" do v1; `base-currency.tsx`, `BaseCurrency`, opções em `src/lib/app/money-base.ts`): só com permissão de editar, uma linha `meta` no fim do Resumo (também por baixo do estado vazio) "Somado em EUR · Mudar moeda". O link abre um diálogo curto (padrão §7.3) com o `Select` "Somar em" (a moeda da conta primeiro) e a frase do que muda: totais, meta e €/h passam para a nova moeda, convertidos com o câmbio do dia de cada registo; cada registo mantém a sua moeda; uma meta noutra moeda deixa de contar até ser definida outra vez. O primário "Somar em X" fica indisponível com motivo enquanto a moeda é a mesma e chama `setFinanceCurrency`; depois aviso "Agora somado em X" e `router.refresh()`.
- **Movimentos** (APP-527) · `v2/screens/money/movements.tsx` · `MoneyMovementsView({ c, locale, data, labels, today, canEdit, currencies, statementHref, exportHref })`, dados de `loadMoneyMovements(account, period)` (`src/lib/app/money-movements-load.ts`) e regras puras em `src/lib/app/money-movements.ts`:
  - **Barra em duas linhas** (QA M6): linha 1 = período em `Segmented` (mês atual · mês anterior · ano, `?p=YYYY-MM` ou `?p=YYYY`; sem `p` = mês atual no fuso da conta) + `Select` de mês com nomes curtos ("dez 2026", próximos 3 meses e últimos 24; placeholder "Mês…"); linha 2 = tipo em `Segmented` Todos · Pagos · Pendentes · Despesas (`?t=`, filtro no browser, `replace`) + "+ Movimento" (secundário; o primário da página continua "+ Ganho"; no telemóvel passa para o ⋯) e ⋯ (Importar CSV, Colar da folha → Conferência mensal, "Exportar este período" com `?p=&t=` e "Exportar tudo"). Todos os parâmetros do URL são validados (`parsePeriod`, `parseMovementType`): lixo → valor por omissão (QA B1).
  - **Lista** agrupada por dia (`groupByDay`, cabeçalho `caption` maiúsculas "12 NOV", formatado no servidor), cada dia uma `List`. Linha: `RowIcon` por tom (entrada paga `ArrowDownLeft` ok, pendente `Clock` warn, despesa `ArrowUpRight` neutro), título = plataforma (ou projeto, categoria, "Ganho"/"Despesa"), meta = projeto · horas · valor original quando foi convertido ("100,00 US$") · "pendente" (warn) · "sem câmbio" (warn, com tooltip; é para aqui que o Resumo leva) · "numa conferência fechada"; à direita o valor na moeda base com sinal (`fmtMoney(…, { sign: true })`; + em success, pendente em fg-2, − em fg; zero sem sinal), coluna tabular.
  - **⋯ em `hoverActions`:** Editar, Duplicar, Marcar como pago (pendentes), Apagar (danger). Nada de lixos na linha nem `window.confirm`. Apagar usa `removeEntry` → token assinado `fin-delete` → Desfazer chama `restoreEntry` (mesmo id, campos e nota ainda cifrada; recusa com `closed` se a conferência desse mês foi fechada entretanto, e recusa se a linha já voltou; QA M3); entradas numa conferência fechada não se editam nem apagam (erro `closed`). Marcar como pago (`markPaid`) devolve um token `fin-paid` e o Desfazer (`undoMarkPaid`) repõe estado, data e câmbio; um pendente com data futura passa para hoje (fuso da conta) com o câmbio desse dia (decisão do APP-513). O foco segue as regras do `useUndoable` (linha seguinte/anterior; a linha reposta depois de Desfazer).
  - **Primeira linha** quando o período tem ganhos pendentes **até hoje** e o filtro é Todos ou Pendentes: "Conferir N pagamentos pendentes" (`RowIcon` brand) → Conferência mensal (QA M4).
  - **Marcar como pago um pendente futuro** (passa para hoje): se sai do período visível, a linha sai da lista, o foco vai para a linha seguinte (ou para o filtro de tipo) e o aviso diz "Marcado como pago · passou para hoje (27 nov)" com **"Ver"** (abre o mês de hoje) e "Desfazer" (QA I4). "Ver" é a ação secundária do aviso (`secondaryAction` do `useUndoable`, `secondary` do `toast`: botão mais discreto antes de "Desfazer").
  - **Diálogo de movimento** (`entry-dialog.tsx`, novo/editar/duplicar): tipo (só novo), estado (ganhos), valor (`parseMoneyInput`) e moeda, data (`min`/`max` com as regras do servidor, `entryDateError`), plataforma (sugestões por `datalist`), categoria (despesas) ou horas (ganhos), projeto, trabalho (ganhos, se a conta tiver). Nota: ao editar ou duplicar, a nota guardada é decifrada no servidor (`entryNote`) e fica editável (QA M1); a lista nunca decifra notas. Duplicar abre os mesmos campos como movimento novo com a data de hoje.
  - **Importar CSV** (`movements-import.tsx`; regras partilhadas com o v1 em `src/lib/app/finance-csv.ts`): `FileDrop` (.csv até 2 MB), "estas linhas são" ganhos/despesas, moeda por omissão, **separador decimal do ficheiro** (adivinhado pelos valores, `guessDecimal`, e editável; "1.500" num ficheiro com vírgula decimal é 1 500), mapa de colunas (`guessFinColumns`), as primeiras linhas como vão ficar, as linhas que ficam de fora com linha e motivo (data impossível, valor ilegível, negativo num ficheiro de ganhos, regras de data do App) e "Importar N" só com as válidas. O servidor (`importEntries`) volta a verificar cada linha (dia real, `entryDateError`, valor positivo) e devolve `skipped` (QA I1–I3). Datas impossíveis ("2026-02-31") são recusadas também no `parseDate` partilhado e no esquema de `addEntry`/`updateEntry`.
  - **Vazios:** período sem movimentos → `EmptyState` (ilustração `money`) "Sem movimentos em {mês}" com o primário "+ Movimento" e o cabeçalho sem primário (`hidePrimary`); filtro sem resultados → "Sem {tipo} neste período" + "Ver todos".
  - **Ligar a um projeto** (APP-539 M1, era o atalho do v1): num ganho sem projeto em que o nome da plataforma ou do projeto coincide com um só projeto (`suggestWork`, `data.suggestions`), o ⋯ da linha tem "Ligar a “{projeto}”" (`linkEntryToWork`), com Desfazer que desliga outra vez.
- **Plataformas** (APP-528) · `v2/screens/money/platforms.tsx` · `MoneyPlatformsView({ c, pc, wc, locale, data, monthName, today, canEdit, currencies, payoutsHref })`, dados de `loadMoneyPlatforms(account, canEdit)` (`src/lib/app/money-platforms-load.ts`: as mesmas linhas do €/h do Resumo, `loadPlatforms`, mês corrente no fuso da conta), copy em `src/lib/app/copy-money-platforms.ts` (fases, cadências e textos de trabalho vêm de `PLATFORMS_COPY` e `WORK_COPY`), regras puras em `src/lib/app/platforms-v2.ts`:
  - **Projetos em "A trabalhar" (correção 27/11):** mover uma candidatura para "A trabalhar" cria um trabalho debaixo da sua plataforma (a empresa). A linha da plataforma mostra "N projetos ativos" (`activeProjectsMeta`), o painel lista cada trabalho com o estado em `Chip` e "da tua candidatura" / "da candidatura: {título}" (`fromApplicationMeta`), e o aviso do movimento diz "Adicionado a {plataforma} em Dinheiro" com a ação secundária **Ver** (`workingToastTarget` → `/finance?tab=platforms&platform=…`, ou `__none` sem empresa; sem acesso ao Dinheiro, fica o aviso normal sem "Ver"). Desfazer continua a ser a ação principal.
  - **Barra:** `caption` "N plataformas · horas de {mês}: X h" + secundário "Registar horas" (Registar; no telemóvel passa para o ⋯) + ⋯ (Adicionar plataforma, Importar horas CSV). **Só o mês corrente** (decisão 27/11: o histórico vive em Movimentos e no Relatório anual; um seletor de mês aqui duplicava Movimentos).
  - **Linhas, sem tabela em nenhuma largura:** título = plataforma; meta = `Chip` da fase (`stageTone`: Ativo ok, Avaliação/Candidatura brand, Lista de espera/Pausado warn, Por começar/Terminado neutral), tarifa, horas do mês (`fmtHours`; menos de 6 min = "< 0,1 h"), pendente (warn); à direita o €/h real (o mesmo número do Resumo, APP-524) com o rótulo "por hora real" por baixo, ou "—" com o motivo em `title`. `hoverActions` = botão de ícone "Registar horas em X" (`openCapture("horas", { platform })`: 2 toques até Guardar). Clicar abre o painel.
  - **Trabalhos sem plataforma:** uma linha própria (`NO_PLATFORM_KEY`) quando há trabalhos sem plataforma nem cliente escritos; sem ela, ficavam sem casa depois de `/work` passar a redirecionar para aqui.
  - **Painel da plataforma** (`platform-panel.tsx`, mesmo padrão dos painéis de vaga e candidatura): `?platform=key` (`useUrlLayer` shallow; o valor é normalizado por `resolvePlatformParam`, por isso "Mercor" e "MERCOR" abrem "mercor"; um valor desconhecido mostra "Esta plataforma não está na tua lista." e sai do URL; o Sheet só abre com uma plataforma resolvida, lida do URL vivo também depois de voltar atrás, QA B1), abre logo com a linha e lê o resto numa só chamada (`platformPanelData`). Cabeçalho: nome (foco inicial), "28 h este mês · 39,63 € por hora real", fase como botão-menu (`MenuRadioGroup`: Automática ou uma fase manual, `setPlatformStage`). Secções: **Trabalhos** (ex-`/app/work`: novo, editar, pausar/retomar/terminar, apagar com Desfazer), **Horas recentes** (30 últimas, ⋯ → Apagar com Desfazer), **Detalhes** (tarifa, pagamento, dia de pagamento, notas; editar ou acrescentar; "Remover detalhes" com Desfazer — horas, trabalhos e dinheiro ficam), **Formas de receber** (linha para a ferramenta). Rodapé: primário "Registar horas". As horas registadas a partir do painel ou da linha voltam a ler o painel. Fechar devolve o foco à linha.
  - **Desfazer** (`src/app/actions/app-platforms-v2.ts`): `removeSession`/`restoreSession`, `removeWork`/`restoreWork` (desliga os ganhos e horas ligados e volta a ligá-los se ainda estiverem soltos), `removePlatform`/`restorePlatform` (recusa se o mesmo nome foi gravado entretanto). Tokens assinados como nos outros ecrãs (mesmo id; recusa se a linha já voltou). Depois de apagar, o foco vai para a linha seguinte/anterior, senão para o controlo da secção ou o título do painel.
  - **Diálogos** (`platform-dialogs.tsx`): detalhes/nova plataforma e trabalho, só com `Field`/`Input`/`Select`/`Textarea`; tarifas lidas por `parseMoneyInput` ("1.500,50" em pt).
  - **Importar horas** (`hours-import.tsx`): `FileDrop` → primeiras linhas como vão ficar e quantas ficam de fora → "Importar N". `importableSessions` aplica a regra das horas (hoje ou antes, até 10 anos) e tira as repetidas no ficheiro; `countExistingSessions` diz quantas já existiam. O servidor (`importSessions`, também no v1) volta a aplicar tudo: mesma plataforma (`platformKey`), dia e duração = a mesma sessão (`sessionDupKey`/`dedupeSessions`), por isso importar a mesma folha duas vezes não duplica as horas (QA I3).
  - **Inquérito da semana** (piloto, `pulse-dialog.tsx`): uma linha "N perguntas sobre esta semana" que abre um diálogo com uma plataforma por passo (Seguinte → Enviar). Cada passo tem "Não uso esta plataforma" (salta e nada fica gravado para ela); Enviar manda só as respondidas, numa só chamada e numa transação (`savePulseBatch`), e pede pelo menos uma. A semana é a semana local da conta (`pulseWeek(now, timeZone)`), por isso "até domingo" é o domingo da pessoa (QA I2, M2, M3). O primário fica indisponível com o motivo à vista até as duas perguntas do passo terem resposta (nada de "Enviar" cinzento com ar de primário). Depois: "Respondido esta semana" → resultados só em totais e só a partir de 5 respostas. O texto diz isso e não promete anonimato: as respostas ficam ligadas à conta na base de dados, só a exibição é agregada.
  - **Vazio:** sem plataformas → `EmptyState` com "Adicionar plataforma" e o cabeçalho sem primário.
- **Rotas antigas:** `/platforms` e `/work` redirecionam para `?tab=platforms` (§7.8).
- Nota de rodapé "Isto é um registo pessoal…" só no Resumo, em `caption`.

**Perfil** · `v2/screens/profile/` · APP-529/530 (com os CVs; `/cv` → `/profile#cvs` e `/cv-check` → `/profile?check=1`)
- `ProfileScreen(props: ProfileScreenProps)`: dados de `loadProfile(account.id)` (os mesmos do v1) mais `cvChecksLeft`, `hasProfileCv`, `humanReviewHref` (Pro+ com o Plus ligado, ou um crédito de revisão: a mesma regra da página da Revisão humana) e `openCheck` (`?check=1`). Textos em `PROFILE_V2_COPY` (`src/lib/app/copy-profile-v2.ts`); rótulos dos campos em `PROFILE_COPY` e do CV check em `CVCHECK_COPY`.
- **Cabeçalho sem moldura:** `PageHeader` com `leading` = avatar de 64 px (iniciais por grafema, `initials` do shell, fundo neutro em gradiente suave), título = nome (ou a parte local do e-mail), descrição = título profissional (ou a 1.ª função alvo) · país · línguas ("PT, EN"); sem nada, "Junta o que fazes e onde vives…". Secundário "Editar perfil" (no ⋯ abaixo de 900 px) e ⋯ "Importar do CV". **Sem primário na página**: os primários vivem nas camadas (Guardar no editor, Verificar no CV check).
- **Completude como ação:** uma `List` com uma `Row`: `ProgressRing`, "Perfil 88% completo", meta com o passo em falta e porquê ("Faltam as funções que procuras · são a base das vagas para ti"), ação "Completar" que abre o editor nesse campo (`nextProfileStep(data, paid)` em `src/lib/app/profile-v2.ts`: o passo mais pesado que o plano pode editar, com os mesmos pesos de `completeness()`; testado). Escondida a 100 %. No Grátis, se só faltam passos do Pro, a linha diz "faz parte do Pro" com cadeado e abre o `useUpgrade()`; e há uma linha de convite ("O perfil completo faz parte do Pro"), o único caminho de upsell da página.
- **Os teus CVs** (`#cvs`, `cv-list.tsx`, APP-530): `CvList(props: CvListProps)` com as versões de `loadCvVersions(account, ent, l)` (`src/lib/app/cv-rows-load.ts`, a mesma leitura da página v1 dos CVs; tipos `VersionRow`/`AiState` em `src/lib/app/cv-rows.ts`). Textos novos em `CV_V2_COPY` (`src/lib/app/copy-cv-v2.ts`); o resto vem de `CV_COPY`.
  - **Linha:** `RowIcon` file-text (sparkles brand para versões feitas com IA ou para uma vaga), nome, meta = `Chip` da língua · "Para: {vaga}" ou a origem ("Do perfil", "Cópia", "Preparado com IA"…) · "atualizado 12 nov" · "em N candidaturas" (escondido abaixo de 560 px) · estado da IA ("A preparar com IA…", ou a falha em warn). À direita a pontuação "71/100" (escondida abaixo de 560 px, com texto para leitor de ecrã) e **uma ação visível**, "Descarregar" (PDF; só ícone no estreito). Clicar na linha abre o editor (só leitura: a análise).
  - **⋯:** Editar · Melhorar com IA · Traduzir com IA (diálogo com a língua) · O que a IA mudou (versões IA) · Analisar esta versão (`Sheet`) · Modelo: {nome} (diálogo com `Select`, hint do modelo e "Pré-visualizar" o PDF) · Ver em Vagas (versões para uma vaga) · Descarregar Word · Descarregar texto simples · Duplicar · Apagar CV (danger).
  - **IA nunca cinzenta:** `cvAiBlock(ai, v)` (puro, testado) dá o motivo pela ordem em que a pessoa pode agir (teste → Grátis → em breve → pedido em curso → versão para uma vaga → quota); escolher a ação mostra o motivo num aviso (no teste, com "Ver plano"). Consentimento para enviar à IA: o mesmo `Dialog` do v1.
  - **Apagar CV:** `AlertDialog` (um dos três casos) "Apagar "{nome}"?" + a consequência real (`removeConsequence`: "Está ligado a 2 candidaturas, que ficam sem CV. Não dá para desfazer."), Cancelar com o foco. Sem Desfazer (exceção explícita). Descartar uma versão da IA usa o mesmo padrão.
  - **Nova versão:** secundário no cabeçalho da secção (no limite de 20, motivo em tooltip); `Dialog` com nome (cursor no campo, `initialFocus="field"`) e língua (`Select`). Sem versões: `EmptyState` com "Criar a primeira versão".
  - **Foco:** ao fechar uma camada aberta a partir de uma linha, o foco volta ao ⋯ dessa linha (apagar: à linha seguinte); duas tentativas, para passar à frente do regresso de foco do Radix e da animação de saída do editor v1.
  - **Editor (APP-532 D):** `CvEditorV2` (`v2/screens/profile/cv-editor/cv-editor.tsx`), num `Sheet size="wide"` (ecrã inteiro abaixo de 900 px). Passos à esquerda a partir de 900 px (abaixo, um `Select` "Passo"); pré-visualização à direita a partir de 1200 px (abaixo, `Segmented` "Ver: Editar · Pré-visualizar"). Passos: título e resumo, uma por experiência (pontos com subir/descer/remover e a posição da experiência), educação e línguas (só leitura: vêm do perfil), skills (adicionar com motivo quando não dá, subir/descer/remover), ordem das secções e modelo (`Select` com a dica do modelo), rever. Reordenar pontos, experiências, skills e secções usa `useReorder` (foco segue o item, posição anunciada; remover leva o foco ao seguinte). "Voltar" não aparece no passo 1. Validação com `CV_DOC_LIMITS` (`src/lib/cv/cv-limits.ts`, os mesmos números do schema do servidor): o erro fica no campo e Guardar salta para o passo do primeiro; uma recusa do servidor mantém o editor aberto com o motivo (`damaged` quando o documento guardado já não cumpre o schema: o servidor recusa em vez de saltar a regra dos factos, v1 e v2). A pré-visualização (`CvPaper`) mostra o nome e o e-mail no topo (como o texto e o PDF) e desenha as mesmas frases e a mesma ordem da exportação em texto e do PDF (`previewBlocks`; teste de paridade com `docToText` em `cv-editor-v2.test.ts`), numa página branca com o acento do modelo (tokens do papel, §3). Abre na URL (`?cv=<id>`): o voltar do browser fecha e guarda o rascunho; Esc, ×, fundo e "Fechar" com alterações perguntam "Sair sem guardar?" (`AlertDialog`); recarregar com alterações pergunta (`beforeunload`); ao fechar, o foco volta ao ⋯ da linha. A ponte `profile-v2-bridge.tsx` e a opção `stacked` saíram; a página v1 `/cv` continua com o editor v1.
  - **Apagar e foco:** a linha seguinte (ou a anterior, ou "Nova versão") escolhe-se antes de a linha sair; a linha sai logo (`flushSync`) e o foco vai para lá, antes da página atualizada chegar (APP-530 QA I2).
  - **Duplicar:** "Nome (2)", depois "Nome (3)" (`nextCopyLabel`, testado), nunca "Nome (2) (2)".
  - **Telemóvel:** "Descarregar" e "Nova versão" em tamanho normal (44 px); "em N candidaturas" sai da meta (um item escondido deixava o "·" pendurado).
  - **Grátis** (`cvVersions:view` falso): uma linha com cadeado "Um CV para cada tipo de função · Faz parte do Pro", sem ação (o convite da página é a linha de convite do topo). **Só leitura:** frase "Só leitura…", Descarregar e Analisar.
  - "Market Match" nunca aparece no v2 (teste em `cv-rows.test.ts`): a origem lê "Preparado com IA" e os nomes guardados pelo serviço semanal ("Market Match · {vaga}") mostram-se como "Preparado com IA · {vaga}" (`cvDisplayLabel`, só na apresentação, também no nome do ficheiro descarregado e no título do PDF). Desde o APP-530 o serviço semanal já grava "Preparado com IA · {vaga}" (na língua da conta); as linhas antigas não foram migradas.
- **O que procuras:** `Section` com "Editar" (link → editor em Preferências) e um `Panel` com `dl` em 2 colunas (Funções, Área, Tarifa mínima, Horas, Onde podes trabalhar = país · fusos); valores em falta em fg-3 "Por definir".
- **Verificar um CV:** `List` com "CV check" (meta "Pontuação e correções em 30 segundos · 2 de 3 este mês" / "ilimitado" / "Usaste as 3 deste mês") e, só com Pro+, "Revisão humana" → `/human-review`.
- **CV check** (`cv-check-dialog.tsx`): `Dialog` com `FileDrop` (.pdf/.docx até 5 MB) ou "Usar o CV guardado no meu perfil" (`Checkbox`; escolher um ficheiro desmarca-a), a mesma action do v1 (`runCvCheck`, mesmo limite mensal) e o resultado no diálogo (largo): `ProgressRing lg`, categorias "x/max" e "O que corrigir primeiro" (`Chip` de gravidade + porquê + como corrigir), sem molduras. Sem verificações (Grátis): a explicação e um link para o Pro (`useUpgrade`), nunca um botão cinzento. `?check=1` abre-o uma vez e tira o parâmetro.
- **Editor** (`profile-editor-sheet.tsx`): `Sheet` por `?edit=` (`useUrlLayer` shallow; o valor é a secção, e uma ligação direta faz scroll até ela) com as 7 secções do v1 em sequência (Dados, Experiência, Educação, Skills e certificados, Preferências, Elegibilidade, Links), só com controlos da biblioteca (`Field`/`Input`/`Textarea`/`Select`/`Checkbox`; funções alvo como `Checkbox` com o limite de 5 explicado por `unavailableReasonId`). Um só **"Guardar alterações"** no rodapé grava as secções que mudaram (`dirtySections`), pela mesma action do v1 (`saveProfileSection`), uma a uma; as que falham ficam por guardar e o rodapé diz quais. Os erros (`validateExperience`, `validateCertificates`, `validateLinks`, `validatePreferences`, `validateWorkAuth`…) aparecem junto do campo antes de enviar, com o foco no primeiro. Fechar com alterações pergunta "Sair sem guardar?" (`AlertDialog`); o voltar do browser fecha sem perguntar mas guarda o rascunho, e o rodapé diz "Tens alterações por guardar" ao reabrir. "Completar" abre o editor com o foco no campo em falta (scroll e foco por id: `pf-roles`, `pf-rate`, `pf-country`, `pf-exp-add`…). **Grátis:** só Preferências e as bases da Elegibilidade (país e línguas), a regra do servidor; o resto numa secção "Faz parte do Pro" com um link para o trial.
- **Limites e erros (APP-529 QA I1):** os máximos dos campos vivem num só sítio, `PROFILE_LIMITS` em `src/lib/app/profile-limits.ts`, usado pelos schemas do servidor (`profile-schema.ts`, `saveProfileSection`) e pela validação do editor (`validateAbout`, `validateSkills`, `validateLanguages`… em `profile-v2.ts`). O erro diz o limite ("No máximo 6.", "No máximo 40 caracteres.") junto do campo; um "+ Adicionar" no limite fica focável com o motivo por baixo (`disabledReason`). Se mesmo assim o servidor recusar (`invalid`), a action devolve os caminhos recusados (`fields`, ex. "items.2.title") e o editor marca esses campos (`serverFieldId`, que converte o índice do envio na linha do rascunho com `keptRows`) e diz "Corrige os campos marcados.", nunca "Tenta outra vez". Tarifa mínima: inteira (o modelo guarda USD inteiros), e o hint diz "Valor inteiro em USD".
- **Outras regras:** `?edit=` com uma secção desconhecida é ignorado e limpo; uma camada aberta por ligação direta (`?edit=`, `?check=1`) devolve o foco ao seu gatilho ("Editar perfil", linha do CV check) ao fechar; com alterações por guardar, recarregar ou fechar o separador pergunta (`beforeunload`); uma experiência não pode começar depois do mês atual (fuso da conta). No Grátis há um só convite ao Pro na página: com só passos do Pro em falta, a linha de completude diz "faz parte do Pro" sem ação própria e o convite é a linha de convite. O resultado do CV check é anunciado por uma região viva sempre montada no diálogo.
- **Limite mensal do CV check (Grátis, v1 e v2):** `runCvCheck` reserva a verificação de forma atómica antes de correr (`reserveCvCheck` em `src/lib/app/cv-check-quota.ts`: um `UPDATE … WHERE cvChecksUsed < 3`, ou "começa o mês a 1"), e devolve-a (`releaseCvCheck`) só se a verificação não correu (ficheiro ilegível). Dois pedidos em paralelo nunca passam as 3 (teste de integração).
- **Importar do CV** (`import-cv-dialog.tsx`, mantido do v1): `FileDrop` → "Confirma o que encontrámos" → "Guardar no meu perfil" (`readCvForProfile`, `applyProfileDraft`).
- **Ferramentas:** cada ferramenta desenha o seu próprio cabeçalho com o `back` "← Dinheiro" (APP-532 B).

#### Plano · `v2/screens/billing/billing-screen.tsx` · APP-531

- **Estado numa só função:** `billingView(input, copy, date, money)` em `src/lib/app/billing-v2.ts` decide o bloco do plano (chip, título, uma frase, nota e no máximo uma ação: `trial`, `waitlist` ou `manage`) para Grátis com teste disponível, lugares esgotados, lista de espera, Grátis simples, teste com dias, oferecido, só leitura, ativo, pagamento em falta e cancelado. Testes por estado em `billing-v2.test.ts`.
- **Honestidade (R8):** "Renova a {data} · {valor}" só quando o Stripe confirmou uma subscrição ativa que não está para cancelar; senão "Período atual até {data}". O texto do teste nunca aparece numa conta ativa. Com a faturação desligada (`billingReady` falso) não há botão: uma linha diz "A faturação ainda não está ativa. Por agora não há nada para pagar."
- **Estrutura:** `PageHeader` sem primário (Ajuda no ⋯); `Panel` do plano; "Subscrever" (só com faturação pronta) como `List` de linhas Mensal/Anual; lugar de fundador num `Panel` com o convite e "Entraste na lista com outro e-mail?"; última fatura (projeção `BillingState`) numa linha; Pro+ e pacotes como linhas com `Chip` "Em breve" quando não estão à venda, nunca botões desligados; créditos num `Panel` com `dl`. Uma só moldura por bloco.
- **Sem portal (QA I3):** pagamento em falta ou cancelado sem faturação ativa ou sem cliente Stripe não diz "atualiza o cartão": diz para falar connosco e mostra o link de Ajuda. Uma subscrição paga confirmada ganha a um acesso oferecido, que passa a nota (QA M4). Dias do teste contados em dias de calendário no fuso da conta; datas no fuso da conta, com o ano quando não é o atual.
- **Promessas de e-mail (R8):** nenhum texto da App promete um e-mail que nenhum código envia. O teste `copy-email-promises.test.ts` procura essas frases em `src/lib/app/copy*.ts`; só passam as que estão na lista com o código que envia o e-mail (fundadores, preparação pronta).
- **Cancelar:** não há ação local; cancela-se no portal do Stripe ("Gerir pagamento e faturas"), que só aparece com faturação pronta e cliente Stripe.
- **Dados:** os mesmos do v1 (`billing-load.ts` partilha `loadExtras` e `founderState`), as mesmas server actions (`startTrial`, `joinWaitlist`, `startCheckout`, `openPortal`, `joinWaitlistFromApp`, `linkWaitlistEmail`, `startPlus`, `buyPack`).

#### Definições · `v2/screens/settings/settings-screen.tsx` · APP-532 A

- **Estrutura:** `PageHeader` (Ajuda no ⋯) e secções sem molduras aninhadas: Conta (nome, e-mail só de leitura, língua em `Select`, fuso horário em `Combobox` com sugestões; "Escreve uma cidade"), E-mails (`Switch` por e-mail; no Grátis os do Pro ficam indisponíveis com "Disponível com o SOJI Pro."), Perfil público (só com o switch e plano pago), Os teus dados (descarregar) e Apagar conta.
- **Um primário:** "Guardar" no fim da conta e dos e-mails (um só formulário, a mesma `saveSettings`); o perfil público tem o seu "Guardar perfil público" secundário. Mudar de língua leva à mesma página na língua nova.
- **Apagar conta:** um dos três casos do `AlertDialog`, com uma frase curta (o texto longo fica na secção); mantém a confirmação do v1 com o e-mail escrito (`children`), e a ação fica indisponível com motivo até o e-mail coincidir. Erros do servidor (`mismatch`, `stripe`) aparecem no campo e o diálogo fica aberto.
- **Fuso horário:** aceita o id IANA ("Europe/Lisbon") ou uma cidade que corresponda a um só fuso ("Lisbon", "São Paulo"), sem maiúsculas nem acentos (`tzFromText`, testado).
- **Alterações por guardar:** `useUnsavedGuard` (§6).

- **IA nas candidaturas** (`ai-consent.tsx`, `AiConsentSection`, APP-552, `id="ai"`): a data em que a pessoa aceitou enviar o texto do CV (sem contactos) e o anúncio ao fornecedor de IA, e "Retirar consentimento" (com Desfazer). Depois de retirar, a próxima preparação com IA pergunta outra vez; o servidor recusa qualquer preparação sem consentimento guardado (`consentDecision`, versão do texto `JOB_PREP_CONSENT_VERSION`: texto novo → pergunta de novo) e o worker falha as que estão na fila sem consentimento. Aparece nos planos pagos ou a quem já deu o consentimento.

- **Progresso e metas** (`game-settings.tsx`, `GameSettingsSection`, APP-554, `id="game"`): só com o switch `gamification` ligado. "Mostrar progresso e metas" (desligado esconde tudo, barra de topo incluída, e Progresso responde 404), "Sons" (desligados por omissão) e "Lembrete diário" (`Select`: Desligado ou 08:00–22:00; só no sino). Cada controlo grava logo (`saveGamePrefs`), com aviso.

#### Progresso · `v2/screens/progress/` · APP-554
- **Rota:** `/app/progress`: item próprio na barra lateral em desktop; no telemóvel conta como Hoje na barra de baixo e abre pela chama do topo e pelo link em Hoje. Só existe com o switch ligado e a gamificação visível; senão 404.
- **Estrutura:** `PageHeader`; diálogo do marco pendente (um por visita); linha de coach com a mascote a 88 px conforme o estado (ou boas-vindas a acenar nos primeiros dias); cartão de rejeição (mascote a consolar, dica pelo padrão: 3 na mesma fase → dica dessa fase); duas colunas a partir de 900 px. Primeiro (esquerda; no telemóvel em cima): Sequência (`StreakFlame lg`, melhor, congelamentos, "Estou de pausa" com a mascote a dormir, `StreakCalendar`), Meta da semana (`WeekGoal`, com o diálogo de meta 1–30) e Nível (`LevelMeter` + "Como se ganha XP"). Depois (direita): O teu percurso (`JourneyPath`), Missões de hoje (`MissionCard`) e Marcos (`List` de `Row` estáticas com troféu ou cadeado e a dica). Os títulos das missões quebram linha (nunca cortados).
- **Hoje** (`v2/screens/today/game-today.tsx`): secção "Missões de hoje" logo depois dos números, com o anel da semana ao lado das 3 missões (empilhados abaixo de 560 px), a nota de pausa e o cartão de rejeição. As tarefas de follow-up ganham "Fiz follow-up" no ⋯ (com Desfazer). Peças partilhadas em `v2/screens/progress/game-parts.tsx`; marcos com `useGameMilestones` (`game-milestones.tsx`).

#### Ajuda · `v2/screens/help/` · APP-532 A

- **Início (`HelpHomeV2`):** artigos primeiro, com a pesquisa num formulário GET (funciona sem JavaScript; `role="searchbox"`), resultados ou temas em `List` de linhas; depois "Os meus pedidos" em `List` com o estado num `Chip` (novo brand, à espera de ti warn, resolvido ok). Primário "Novo pedido" só com a abertura de pedidos ligada.
- **Artigo (`HelpArticleV2`):** medida de leitura de ~70 caracteres, passos numerados, quem reviu e quando, e "Abrir um pedido" no fim.
- **Pedido (`SupportConversationV2`):** "← Os teus pedidos", título, estado, mensagens (as tuas à direita em brand-soft), e o formulário de resposta (`SupportFormV2`, as mesmas ações e a mesma chave de idempotência do v1) ou "Abrir pedido relacionado" quando já não se pode reabrir.
- **Novo pedido (`NewRequestV2`):** categoria em `Select`, assunto, mensagem e o contexto que segue com o pedido; erros junto ao campo; mensagens de erro e de envio em regiões vivas que estão sempre na página.

#### Calendário · `v2/screens/calendar/` · APP-532 A

- **Destino próprio** (mudança do calendário): `/calendar` é o 4.º destino (sidebar; no telemóvel pelo menu da conta, Hoje e ⌘K, ver "Shell"). `PageHeader` "Calendário" com a descrição, primário "Novo lembrete" e ⋯ (Modelos, Categorias, Subscrever).

- **Barra:** `Segmented` Mês · Semana · Lista; no mês e na semana, ← → (um mês ou uma semana), o título e "Hoje"; na lista, Próximos · Passados; filtros de tipo e categoria em `Select`.
- **Semana** (revisão do Lead): os 7 dias de segunda a domingo (`weekStart`, `calRange("week")`), cada um com o seu título (hoje em brand-text) e as mesmas linhas da lista do dia. A vista Ano do v1 saiu (pouco valor; decisão do Lead).
- **Grelha do mês:** dias de 40 px (botões com `aria-pressed`, `aria-current="date"` em hoje), hoje em brand-text, o dia escolhido sólido (fg; no escuro surface-3 + fg), até 3 pontos de cor por dia (`StatusDot` com `categoryDot`). Setas, Home, End, PageUp e PageDown (mês anterior/seguinte, mesmo dia) mudam de dia (`gridKey`, puro em `src/lib/app/calendar-v2.ts`), com uma só paragem de Tab. A lista do dia escolhido vem logo por baixo, em `Section` + `List`.
- **Detalhe:** diálogo com a data, notas, fonte oficial e as ações do lembrete (Marcar feito com Desfazer, Adiar num `Menu`, Saltar, Editar) ou "Abrir" para os outros tipos.
- **Lembretes:** o formulário do v1 refeito com a biblioteca (`ReminderDialog`), as mesmas ações. Um lembrete único é para hoje ou depois, no fuso da conta (`reminderDateOk`, verificado no cliente e no servidor); o servidor devolve um código por recusa (`date_past`, `limit` de 300) e o formulário diz o motivo junto ao campo; "Tenta outra vez" só para falhas de rede. Apagar (no detalhe ou no editor) tem Desfazer, que recria a série com os mesmos campos (`restoreReminder` + `seriesToInput`; aceita uma data única já passada; as marcas de cada ocorrência não voltam). Foco: depois de apagar, a linha seguinte (ou a anterior, ou o título do dia); depois do Desfazer, a linha reposta; marcar como feito e o seu Desfazer deixam o foco na linha. Modelos, categorias (amostras de cor com `role="radio"`) e o link ICS no ⋯ do cabeçalho.
- **Planos sem lembretes:** `CalendarLocked`, um estado vazio com um só convite ao Pro (`useUpgrade`).
- **Regra partilhada:** entrevistas e testes só de candidaturas em Teste ou Entrevista (`EVENT_STAGES`, a mesma regra do Hoje), também na Agenda v1.

#### Ferramentas do Dinheiro · `v2/screens/money-tools/` · APP-532 B

Seis páginas (Cofre, Relatório, O teu ano, Calculadora, Formas de receber, Conferência mensal), com as ações partilhadas de `src/app/actions`; textos novos em `copy-tools-v2.ts`.

- **Moldura comum (`ToolPage`):** `PageHeader` com `back` "← Dinheiro" (desenhado pela própria página). Uma ferramenta paga no Grátis mostra um só estado vazio com o convite (`useUpgrade`, R4); a Conferência mensal deixa de saltar para Dinheiro no Grátis.
- **Cofre de impostos:** "Este mês" e "Este ano" lado a lado (`.v2-tools-pair`, ≥ 900 px) em `Panel` com `.v2-kv`; pagamentos do mês em `List`; conjuntos em `List` com ⋯ (Usar este, Editar, Apagar). Editar num `Dialog` (país em `Select`, percentagens lidas com `parseMoneyInput`). Apagar tem Desfazer real: o `deleteTaxProfile` devolve um código assinado (só para esta conta, 15 min) e `restoreTaxProfile(código)` recria o mesmo conjunto (mesmo id e data); volta ativo só se o ativo atual ainda for o que o apagar escolheu automaticamente, senão volta inativo e o aviso diz "Reposto como inativo". As linhas somam no máximo 100% (`taxTotalError`, no editor com o total ao vivo e no servidor); cada erro fica no seu campo (nome, nome da linha, percentagem, total) e o servidor devolve os caminhos recusados. Um primário: no cabeçalho enquanto há conjuntos; no estado vazio quando não há.
- **Relatório anual:** anos como `PageTabs` (`?y=`), 4 números em `StatStrip`, "Por plataforma" (o total do ano é o valor principal, à direita; o €/h partilhado do APP-524 e as horas vão na meta: "39,63 € por hora real · 28 h") e "Por mês" com `BarChart` (≥ 2 meses com dados) e só os meses com rendimento. Primário "Descarregar PDF"; CSV e "O teu ano" no ⋯. Os números vêm do mesmo `loadAnnualReport` e do mesmo formatador do v1, CSV e PDF. A nota final diz a mesma regra do APP-524 ("ao câmbio do dia em que registaste cada ganho"), também no v1 e no PDF; percentagens sempre com `fmtPercent` ("40,5%"), nunca um número cru seguido de "%".
- **O teu ano:** o cartão gerado + `Panel` com a `Checkbox` "Mostrar os meus ganhos" (desligada por omissão), primário Descarregar e Partilhar secundário.
- **Calculadora:** `Segmented` Tarifa alvo · Comparar · Moeda (`?tab=`), resultado no topo de cada ferramenta, `Select` para moedas, país e área do Pay Index; números lidos na língua da conta e dentro do intervalo de cada campo (`calc-input.ts`, também no v1). O gráfico do câmbio é uma linha local (`FxLine`, tokens, `role="img"` com o resumo) com 7/30/90 dias. Simulações em `List` (abrir pela linha, apagar com Desfazer).
- **Formas de receber:** título "Formas de receber" (a pergunta passa a descrição); a mesma comparação da ferramenta pública (`comparePayouts`, Wise ao vivo), valor lido com `parseMoneyInput`, moedas em `Select`, resultados numa `List` com o mais barato marcado.
- **Conferência mensal:** "Conferir um mês" (formulário GET), resumo em `StatStrip`, tempos em `List`, formulários com a mesma action (`changeStatement`), associados, caixa do mês, histórico, meses conferidos (linha com ligação) e "Colar folha" refeito com a biblioteca (`StatementPasteV2`: `Textarea`, `Select` por coluna, `Checkbox` por linha, tabela com scroll focável). As linhas coladas seguem as mesmas regras de data que escrever (`pasteRowDateError`: pagamentos como `entryDateError`, horas até hoje e 10 anos para trás, no dia da conta), assinaladas na pré-visualização com o motivo; o servidor ignora as que falham e diz quantas, e um pagamento noutra moeda fica com o câmbio do seu dia (`rateOn`), como em `addEntry` (v1 e v2). Um primário: "Conferir" sem mês escolhido, "Confirmar fecho" com mês aberto.

#### Páginas restantes · APP-532 C

Cinco páginas (Treino de entrevista, Verificar proposta, Revisão humana, Academy, Feedback de uma sugestão), com as ações partilhadas de `src/app/actions`; textos novos em `copy-pages-c-v2.ts` (paridade testada). Nenhum texto promete prazos ou e-mails: "avisamos-te no sino" é o que o código faz (`notify()`).

- **Treino de entrevista** (`v2/screens/interview/`): "Novo treino" num `Panel` com a quota da semana na primeira linha (visível em todas as larguras; origem em `Select`: "Escrever a vaga" ou uma candidatura; título, empresa e anúncio), meta da secção com o que resta da semana; "Começar" com `disabledReason` (sem treinos ou sem título, `startBlock`). Lista dos treinos em `List` com `Chip` do estado. A sessão: respostas em `Field` + `Textarea` (erro junto à primeira se estiverem todas vazias), "Enviar para feedback" com `loadingLabel`; na fila ou falhado, `EmptyState`; com feedback, uma `Section` por pergunta com a pontuação em `Chip` e um `Panel` (a resposta, o que funciona, o que mudar e a resposta mais forte com borda brand à esquerda). Grátis ou só leitura: um `EmptyState` com o convite (`useUpgrade`).
- **Verificar proposta** (`v2/screens/scam-check/`): o mesmo `checkOffer` no browser (nada é enviado). `?job=<slug>` (⋯ do painel da vaga) cola o anúncio dessa vaga e corre a verificação uma vez; um slug inválido ou de uma vaga fechada mostra "Esta vaga já não está disponível; cola o anúncio para verificar." A região viva só anuncia um resumo curto (`scamSummary`: "Risco baixo · 2 avisos"); "Limpar" devolve o foco ao campo. Resultado com o nível no título da secção, sinais numa lista com `Chip` de gravidade.
- **Revisão humana** (`v2/screens/human-review/`): cabeçalho com `descriptionWrap` (a frase "avisamos-te no sino" lê-se inteira; não nomeia ninguém: "Uma pessoa da equipa SOJI"). Com acesso, formulário (`Segmented` CV · Candidatura, versão do CV em `Select`, link https, nota): só se validam e enviam os campos do tipo escolhido (`reviewErrors`, `reviewPayload`; o servidor ignora o link num pedido de CV); respostas com `.v2-prose--pre`; sem acesso, uma linha com cadeado que leva ao Plano (nunca um botão desligado). Pedidos numa lista com `Chip` do estado e a resposta por baixo.
- **Academy (fechada):** `EmptyState` com "Voltar a Hoje". Aberta, a página continua a levar à Academy, que vive fora da App.
- **Feedback de uma sugestão** (`/matches/feedback`): os 4 motivos, cada um numa `Section` com `Panel` e a mesma action (`saveMatchFeedback`), controlos da biblioteca (`Select`, `Checkbox`, `Input`), erros junto ao campo (`feedbackErrors`). "← Vagas" em vez de "Market Match". Planos só de leitura leem uma nota e não veem botões.

#### Onboarding · `v2/screens/onboarding/onboarding-screen.tsx` · APP-533

O wizard do perfil (ações `saveWizardAnswers`, `setWizardProgress`, `wizardResult`, `setOnboardingStep`), dentro de um `FlowShell`; textos novos em `copy-onboarding-v2.ts`, regras puras em `src/lib/app/onboarding-v2.ts` (testadas).

- **Uma pergunta por ecrã** com "Passo N de 5 · nome" em `meta`, título com foco ao mudar de passo e a frase de apoio.
- **Passo 1 (CV):** `FileDrop` (PDF/Word, 5 MB). O primário "Ler o meu CV" tem `disabledReason` "Escolhe primeiro o teu CV." até haver ficheiro; "Preencho à mão" é ghost na barra.
- **Passo 2:** o que foi lido num `Panel` (`dl`); "Está certo" aplica o rascunho.
- **Passo 3:** tipos de trabalho em `ChoiceList multi` (máx. 5, motivo visível), área em `Select`, tarifa e horas em `Input` com os limites do perfil (`parsePrefsNumbers`: inteiros, 0–1000 USD e 1–80 h; erro junto ao campo).
- **Passo 4:** país em `Combobox`, línguas em linhas `Select` + nível + remover (o foco passa à linha seguinte ou a "Acrescentar").
- **Passo 5 / resumo:** `Panel` com o que ficou configurado; Pro/trial vê os primeiros matches numa `List`; Grátis vê uma linha de convite ("7 dias grátis" só quando o teste pode mesmo começar; senão "Ver o Pro") e nunca um botão cheio. Primário "Ir para Hoje".
- **Navegação:** todos os passos podem ser saltados ("Saltar por agora"); o passo vive em `?step=` (`initialStep`, nunca além do passo mais avançado já alcançado; o servidor só deixa o progresso avançar até 2 passos de cada vez, `onboardingStepAllowed`). "Voltar" do fluxo recua pelo histórico quando o passo anterior foi aberto pelo fluxo, por isso o voltar/avançar do browser ficam coerentes; Enter avança quando o primário pode correr; Esc não sai; "Sair" (44 px no telemóvel) pergunta num `AlertDialog` só quando o passo atual tem respostas por guardar (`hasAnswers` contra o que estava ao entrar no passo).
- **Línguas:** "Adicionar língua" escolhe a primeira língua ainda não usada (`nextFreeLanguage`) e põe o foco na linha nova; cada linha tem nome próprio ("Língua 2", "Nível da língua 2"); uma língua repetida mostra o erro na linha (`duplicateLanguageIndex`) e o servidor também a recusa (`languagesSchema`). O mesmo vale para o editor do Perfil.
- **Gravações parciais:** o onboarding só envia o que pergunta; `saveProfileSection` guarda só os campos presentes nas secções Preferências e Elegibilidade (fusos, plataformas excluídas, autorização de trabalho e formas de receber ficam como estão).
- **Decisão:** "Continuar" só fica indisponível no passo 1 (sem ficheiro); nos outros passos as respostas são opcionais (como no v1), por isso não há nada a explicar.

#### Wizard de perfil · `v2/screens/onboarding/onboarding-screen.tsx` · APP-544

Substitui o onboarding v2 de 5 passos (o v1 não muda). **10 ecrãs**, uma pergunta cada, no mesmo `FlowShell` (o progresso tem tantos segmentos quantos os passos): 1 objetivo · 2 CV (ler e confirmar no mesmo ecrã) · 3 tipo de trabalho e área · 4 línguas · 5 país · 6 horas por semana e quando começar · 7 tarifa mínima · 8 experiência · 9 equipamento · 10 resultado. Regras puras em `src/lib/app/profile-wizard.ts`, textos em `copy-wizard-v2.ts`.

- **Cada resposta é usada** (regra do ticket): objetivo e "quando começar" → linha do Hoje e tarefa "Candidata-te a 3 vagas esta semana" (`todayNudge`; semana de calendário, de segunda, no fuso da conta); experiência e equipamento → avisos no painel da vaga quando o anúncio diz que o candidato precisa do que a pessoa disse não ter (`profileHints`: o item tem de estar perto de "required / obrigatório / precisas de / se requiere…", sem negação; anos só em frases "N anos de experiência / years of experience / años de experiencia"; sem resposta = sem aviso; "Não tenho nenhum destes" é uma resposta); tudo aparece em Perfil › O que procuras, com "Rever respostas". Formas de receber não se pergunta porque nada as usa ainda.
- **Progresso:** `wizardStep` 0..10 (ecrãs completos; o servidor só avança até 2 de cada vez, `wizardStepAllowed`). `onboardingStep` acompanha (3 com o tipo de trabalho, 4 com línguas e país, 5 no fim, `legacyOnboardingStep`) para o e-mail semanal, o banner do Hoje e as estatísticas. "Feito" = `setupDone` (wizard ou onboarding antigo).
- **Resultado:** "N vagas abertas encaixam no teu perfil" é **contado no servidor** (`wizardResult`, `forYouCandidates` sobre a mesma lista de Vagas; Para ti são as 10 primeiras). Sem loader encenado nem números inventados: skeleton só depois de 300 ms. Grátis: a mesma contagem e 3 títulos (sem acesso antecipado, sem pontuação nem elegibilidade) e o diálogo partilhado do teste quando pode começar (senão "Ver o SOJI Pro").
- **Sem tipo de trabalho:** "Saltar" no ecrã 3 avisa uma vez ("Sem tipo de trabalho não conseguimos escolher vagas para ti."); no resultado, o primário passa a "Escolher tipo de trabalho" (volta ao ecrã 3 e, ao gravar, regressa ao resultado) e "Ir para Hoje" fica secundário.
- **Rever respostas (Perfil):** abre o wizard no ecrã 1 com as respostas já preenchidas; quem acabou pode saltar entre ecrãs.
- **Gravações:** cada ecrã grava só o que pergunta (`saveProfileSection` parcial e `saveWizardAnswers` parcial). Todos os ecrãs se podem saltar.

#### Wizard adaptativo · `src/lib/app/wizard-graph.ts` · APP-546 (parte A)

O wizard do APP-544 passa a ser um **grafo declarativo**: secções → passos, cada passo com uma condição opcional `when(respostas)`. O ecrã, as server actions e os testes leem o mesmo ficheiro.

- **Secções:** CV · O que procuras · Onde e como · Experiência · Condições · Resultado. A barra do `FlowShell` mostra **secções** (6 segmentos), e a linha por cima da pergunta diz "Secção · passo N de M · faltam cerca de X min" (estimativa somada dos passos visíveis que faltam).
- **Passos condicionais (parte A):** "Objetivo principal" só com mais de um objetivo; "Tipo principal" só com mais de um tipo de trabalho; "Tarifa mínima" e "Equipamento" só para quem quer projetos à hora (ou ainda não escolheu tipos). As partes B e C acrescentam os passos de onde/vistos e de condições.
- **URL e progresso:** `?step=<id>`; o progresso guarda-se como o id do passo mais avançado (`AcademyLearner.wizardAt`, "done" no fim). As comparações usam a posição na ordem completa, por isso mudar uma resposta que esconde ou mostra passos nunca anda para trás. O servidor só deixa avançar até **2 passos visíveis** de cada vez (`progressAllowed`). Contas do APP-544 retomam pelo contador antigo (`fromLegacyStep`).
- **CV primeiro:** o que o CV traz (línguas, cargos das experiências) aparece nos passos seguintes marcado "Do teu CV", para confirmar.
- **Funções:** chips com as funções do matching (`targetRoles`) e cargos escritos à mão (`targetTitles`, até 5 no total). As sugestões do `Combobox` vêm em grupos: "Do teu CV" e as funções do matching.
- **Onde cada resposta é usada:** objetivos + principal → linha do Hoje (`mainGoal`); tipos de trabalho + principal → Vagas › Para ti só mostra esses tipos, o principal com +5 pontos na % (`applyWizardPrefs`, APP-551), e a contagem do resultado segue a mesma regra; cargos escritos e setores a procurar → texto que ordena os matches (`wizardScoringText`); setores a evitar → essas vagas vão para o fim (nunca escondidas, `sectorHit`).
- **Tipo de cada vaga:** `jobWorkTypes` (`src/lib/app/job-work-types.ts`) é uma interface: hoje SOJI = à hora e Tech & Startups = emprego (part-time/contrato pelo título); o APP-547 troca o interior pelos dados estruturados dos anúncios.
- **Perfil › O que procuras** mostra objetivos, tipos (com o principal), funções escritas e setores; "Rever respostas" abre o wizard na secção "O que procuras".

#### Autenticação · `v2/screens/auth/` · APP-534
- **Mesmas ações e regras do v1** (`app-auth.ts`, convites em `app-invitation.ts`): o fluxo, os tokens, os limites e os e-mails não mudam. Só muda o formulário.
- **Campos:** `Field` + `Input` da biblioteca com o `autocomplete` certo (`email`, `current-password`, `new-password`, `name`); o e-mail com teclado de e-mail, sem maiúscula nem correção automática. **Colar nunca é bloqueado** (nenhum `onPaste`/`onCopy`/filtro de teclas; um teste garante). A password tem o botão "Mostrar password" (`aria-pressed`). Não há campos de código (`one-time-code`) nestas páginas.
- **Erros:** os formulários são `noValidate` e verificam no envio com `validateAuth` (`src/lib/app/auth-v2.ts`, as mesmas regras do servidor; um teste compara a regra da password com `academy/crypto`). Com problemas nada é enviado: cada campo mostra a sua mensagem e um **resumo** no topo do formulário (uma secção com título, sem `role="alert"`: o foco basta e não há anúncio a dobrar) recebe o foco, com uma linha por campo ("E-mail: Preenche este campo.") que leva ao campo. Um erro do servidor vai para o mesmo resumo e, quando é de um campo (`serverErrorField`), também para o campo; "E-mail ou password errados" nunca aponta um campo (não revela se a conta existe). Editar um campo limpa a sua mensagem.
- **Primário** com `loading` (spinner, sem duplo envio). Entrar com Google/Apple (quando ligados no servidor) são botões secundários abaixo de um separador "ou".
- **Criar conta:** a introdução diz para que serve a conta, sem preços nem Pro. Por baixo, o **resumo do plano** (`RegisterPlanSummary`, `screens/auth/plan-summary.tsx`, Onda 1 de 08/12): conta grátis, 7 dias de Pro sem cartão com 1 CV adaptado, o dia 8 (volta ao grátis, nada cobrado) e o preço normal com "IVA incluído onde aplicável" e 14 dias de reembolso; uma linha para fundadores (mesmo e-mail, preço do grupo). Só factos, sem botão (o primário continua a ser o do formulário). Estilos `.v2-auth-plan*`, só tokens. Com as adesões suspensas, uma frase e a ligação para entrar. O campo-armadilha (`website`) mantém-se.
- **Entrar:** o browser só pede o e-mail preenchido e com "@" (nunca mais exigente do que o servidor, que responde "E-mail ou password errados"); um erro do regresso do Google/Apple aparece no mesmo resumo.
- **Nova password:** o link é verificado ao abrir (só leitura, `src/lib/app/reset-token.ts`, as mesmas condições de `appReset`); expirado ou usado mostra logo "Este link já não funciona" com "Pedir novo link".
- **Confirmar e-mail:** ícone + título + frase (o ícone nunca é o único sinal) e um primário; a aba diz "Confirmar e-mail".

#### Convidar amigos · `v2/screens/invites/` · 07/12 (ESPECIFICACAO_CONVITES_2026-12-07)
- **Rota** `/app/referrals` (`/app/invite` é o registo por convite do admin). Switch próprio `app_invites` (desligado por omissão); desligado: 404, sem entrada no menu, sem cartão no Hoje, sem secção em Progresso. Com o switch ligado e a faturação desligada (modo "launch"): `Panel` + `EmptyState` "Os convites começam no lançamento" e as regras, sem link.
- **Ecrã** (`InvitesScreen`): `PageHeader`; `Section` com o link (`InviteShare`): `InviteLink` com copiar + toast, partilha nativa quando existe `navigator.share`, e botões `ghost` WhatsApp / LinkedIn / e-mail (links `wa.me`, `share-offsite`, `mailto:`; a SOJI não envia nada). Esqueleto enquanto o código é criado; erro com "Tentar outra vez".
- `StatStrip`: meses ganhos (aplicados / guardados) e "este mês N de 3". Uma frase diz onde vai o mês: na próxima fatura (quem paga) ou guardado até começar a pagar.
- **Lista** (`List` + `Row`): "Convite N · estado" (inscrito, Pro ativado, mês ganho, não contou) com o motivo e a data. **Nunca** nome, e-mail ou id do amigo (privacidade; teste de integração garante). Vazio: `EmptyState`.
- **Regras** (lista com ícone, o mesmo que o código aplica): 1 mês grátis quando o amigo paga a 1.ª fatura; máx. 3 por mês (os seguintes esperam por um mês com vaga); não conta a mesma pessoa (mesma rede **e** mesmo dispositivo, ou o mesmo e-mail normalizado: minúsculas, sem +etiqueta, sem pontos no Gmail/googlemail) nem o mesmo cartão ou cliente Stripe de quem convida ou de outro amigo que já pagou; qualquer reembolso (parcial ou total) ou contestação em 14 dias anula o mês ainda não começado, e ganhar a contestação não o devolve. Com cancelamento agendado, o mês prolonga o fim da subscrição. O texto de partilha não promete nada ao amigo.
- **Cartão no Hoje** (`today/invite-card.tsx`, `InviteCard`): faixa discreta na coluna lateral com `Gift`, ligação e botão-ícone × que fecha para sempre (`uiTips` `card:invites`, toast). Só no modo "live".
- **Menu da conta**: entrada "Convidar amigos" (`Gift`). **Progresso**: `InviteSection` resume os meses e liga ao ecrã.
- Estilos: `.v2-invite-share`, `.v2-share-row`, `.v2-invite-rules`, `.v2-invite-card*` em `app-v2.css`, só tokens. Textos em `src/lib/app/copy-invites.ts` (pt/en/es).

## 8. Acrescentar um componente

1. **Primeiro confirma que nenhum existente serve.** Muitas vezes a resposta é compor (`Row` + `Menu`) ou acrescentar uma prop a um componente que já existe.
2. **Cria-o em `src/components/app/v2/ui/<nome>.tsx`:**
   - estilos em `app-v2.css`, com classes `.v2-<nome>*` e só tokens;
   - motion com os tokens;
   - todos os estados;
   - acessibilidade (nome, teclado, foco, contraste).
3. **Demo em `src/components/app/v2/kit/`:** com todos os estados (podes usar `force`), ligada à `/app/kit` e com uma âncora estável.
4. **Secção neste documento:** importação, props, exemplo, quando usar e quando não usar, e a âncora do kit. O teste de cobertura falha se faltar.
5. **Testes:** a lógica pura em Vitest e o comportamento com o banco de capturas (`scripts/ux/shots.mjs`).
6. **Revisão do Lead Designer** antes de o usar num ecrã.

**Manutenção (regra):**
- Qualquer mudança a um componente, token, hook ou padrão atualiza este documento **no mesmo commit**.
- Cada ticket que crie um componente ou padrão novo acrescenta aqui a sua secção. Por exemplo: APP-511 o shell (navegação, barra inferior, botão +), APP-512 o `PageHeader` (que substitui o markup do §7.1/7.2), APP-513 o Registar rápido.
- Os testes de cobertura falham quando falta um ficheiro de `v2/ui` ou um token.

Um token novo segue o mesmo caminho: valor em claro e escuro em `app-v2.css`, linha na tabela do §3 e par de contraste no teste `v2-contrast.test.ts` quando for cor de texto ou de borda de controlo.

---

<a id="textos"></a>
## 9. Textos, línguas e formatos

- **Onde ficam os textos:** em `src/lib/app/copy-*.ts`, em todas as línguas de `AppLocale` (en, pt, es). O teste de paridade (`copy.test.ts`) falha se faltar uma chave. Nunca há texto escrito à mão dentro de um componente de ecrã.
- **Formatos:** só os de `src/lib/app/format.ts`.
  - `fmtDate(d, "list" | "detail" | "full", locale)`, por exemplo "12 nov", "quinta, 12 nov", "quinta-feira, 26 de novembro";
  - `fmtRelative(d, locale)`, por exemplo "há 2 dias";
  - `fmtMoney(cêntimos, moeda, locale, { sign })`, por exemplo "1 592,67 €";
  - `fmtHours(minutos, locale)`, por exemplo "3,5 h"; entre 1 e 5 minutos dá "< 0,1 h" (APP-528);
  - `fmtPercent(valor, locale)`: 40.5 → "40,5%" (pt), "40.5%" (en), no máximo uma casa (APP-532 B);
  - `fmtTime(d, locale, { timeZone })`, por exemplo "15:00" (24 h, fuso da conta; APP-519).
  - **Ler dinheiro escrito por pessoas:** `parseMoneyInput(texto, locale, { allowNegative?, max?, maxDecimals? })`, o único parser de valores (APP-526 QA I1). pt/es: "1.500,50", "1500,5", "1 500", "1.500" = 1 500; en: "1,500.50", "2,000" = 2 000; com os dois separadores, o último é o decimal; recusa expoentes ("1e3"), mais de um separador decimal, milhares mal agrupados, mais de 2 casas e sinais (salvo `allowNegative`). Usado no Registar (`parseAmount(texto, locale)`), na meta do Resumo, no diálogo de contratação e, no v1, em `parseUserNumber`/`parsePositive` quando recebem o locale (ganhos, meta, tarifas de trabalho e plataforma, cofre).
  - Tarifa de uma vaga: `formatPay(job, locale)` de `src/lib/app/format-pay.ts`, por exemplo "45–60 US$/h", "14 €/h", "$45–60/h" (en), "90–120 k US$/ano"; o período deduz-se do valor (< 1 000 por hora, < 20 000 por mês, acima por ano); nas vagas Tech & Startups mostra o texto do anúncio, cortado com "…" a 40 caracteres (`PAY_TEXT_MAX`); sem tarifa devolve `null`.
- **Proibido:** emoji na interface (incluindo bandeiras de moeda). Ícones só Lucide.
- **Honestidade:** nenhum texto promete resultados nem mostra contadores inventados.

---

<a id="guard"></a>
## 10. Regras automáticas (guard)

`src/lib/app/v2-library-guard.test.ts` corre no `npm test`.

**Como lê o código:** cada ficheiro passa pelo compilador TypeScript. Assim os comentários nunca escondem nem inventam falhas, uma URL numa string é só uma string, e as importações são todas vistas e resolvidas para um caminho absoluto antes de se aplicarem as regras: `import`, `export … from`, `import()` e `require()`, com alias `@/` ou caminho relativo.

**Cores:** contam só em strings, templates e valores de atributos JSX. `href`, `id` e semelhantes (âncoras como `#cafe`) não contam.

Verifica:

| Onde | Proibido | Usar em vez disso |
|---|---|---|
| `v2/screens/**`, `v2/shell/**`, `v2/capture/**` | qualquer importação que vá parar a `src/components/ui/**` (shadcn do v1) | o componente equivalente em `v2/ui/` |
| idem | qualquer importação que vá parar a `src/components/app/**` fora de `v2/`, exceto a lista de exceções do teste | a versão v2, ou um ticket de migração |
| `v2/ui/**`, `v2/hooks/**` (a própria biblioteca) | importar ou reexportar de `src/components/ui/**` ou de `src/components/app/**` fora de `v2/` (um barrel não pode reexportar o shadcn) | construir a peça na biblioteca; só `v2/ui/toast.tsx` pode importar `sonner`, porque é quem o embrulha |
| idem | elemento JSX `<select>` (mesmo em várias linhas), `confirm()` e `window.confirm()`, `CardShell`, `LockedPreview`, importar de `"sonner"` | `Select`, `useUndoable`/`AlertDialog`, `List`/`Panel`, regras do §7.6, `toast` de `v2/ui/toast` |
| idem e `v2/ui/**` | cores literais (`#hex`, `rgb(`, `hsl(`) e classes de cor da paleta Tailwind (`bg-red-500`, `text-gray-…`) | tokens `--v2-*` e utilitários `v2-*` |
| idem e `v2/ui/**` | tamanhos de letra arbitrários (`text-[13px]`) | classes do §4 |

- **Exceções:** ficam listadas no próprio teste, cada uma com motivo e com o ticket que a remove.
- **Kit:** as demos em `v2/kit/**` estão fora das regras de importação, porque podem forçar estados.
- **Outros testes:**
  - `v2-docs-tokens.test.ts`: este documento cobre todos os ficheiros de `v2/ui/` e todos os tokens.
  - `v2-contrast.test.ts`: contraste.
  - `v2-no-small-text.test.ts`, `v2-no-raw-motion.test.ts` e `v2-no-window-confirm.test.ts`.

---

<a id="checklist"></a>
## 11. Checklist de entrega (todo o trabalho na App)

- [ ] Só componentes, tokens e formatos da biblioteca. Nenhuma exceção nova ao guard, a não ser que o Lead Designer a tenha aprovado com ticket.
- [ ] Um primário por ecrã, uma moldura, Desfazer em vez de confirmar.
- [ ] Estados vazio, a carregar e erro tratados.
- [ ] Textos em todas as línguas (`copy.test.ts` passa).
- [ ] `npx tsc --noEmit`, `npm run lint` e `npm test` a passar.
- [ ] `node scripts/ux/shots.mjs --ticket <ID> --phase depois --routes <rotas> --accounts pro,free --ui v2`: 0 overflow, 0 texto abaixo de 12 px, 0 violações axe (WCAG 2.0, 2.1 e 2.2) nas 6 variantes. Única exceção (decisão do Lead, APP-518): um `target-size` em que tudo o que tapa o alvo é a `FloatingBar`, a barra inferior ou o + do shell não conta como falha (o conteúdo passa por baixo dessas camadas e o alvo fica alcançável), mas fica no `report.json` como `axeAccepted` / `accepted:floating-layer`.
- [ ] Componente novo? Demo no kit, secção neste documento e testes (§8).
- [ ] Mudou um componente, token, hook ou padrão? Este documento foi atualizado no mesmo commit.
- [ ] Revisão de design do Lead Designer registada no ticket.

---

<a id="decisoes"></a>
## 12. Decisões já tomadas (não reabrir sem motivo)

Fontes: `soji-app/DECISIONS.md` e as revisões no fim de cada ticket APP-500 a 510.

- **Linhas:** padrão único do título esticado, por causa das regras axe `nested-interactive` e `label-content-name-mismatch` (WCAG 2.5.3).
- **Segmentado e separadores:** o segmentado é um radiogroup e os PageTabs são ligações com `aria-current`.
- **Select:** um só controlo no DOM, nativo na primeira pintura.
- **Bordas de controlo:** `--v2-border-control`, com ≥ 3:1.
- **Camadas:** `--v2-surface-raised` no escuro, `aria-modal` explícito, menu não modal e corpo do Sheet focável.
- **Números:** aparecem já no valor final e só animam quando mudam.
- **Desfazer:** ação real imediata e ação inversa real. O foco tem sempre um sítio para onde ir.
- **Spinner:** continua a rodar com reduzir movimento (é informação).
- **Botões danger:** usam tokens próprios. No escuro, o hover e o pressionado do primário escurecem.
- **Datas:** o mês abreviado nunca leva ponto final ("nov").
