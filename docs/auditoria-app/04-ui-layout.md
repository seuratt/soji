# Auditoria de UI (organização e layout) da app SOJI (`/pt/app`)

Data: 2026-11-11 · Papel: UI/UX architect · Só análise: **nenhum código da app foi alterado, nenhum deploy**.
Lentes: `design-audit` (principal), `impeccable` e `design:design-critique` (critério de hierarquia/consistência). `design-taste-frontend` **só como medidor**: nada aqui propõe mudar emojis nem o índigo da marca (o índigo `--accent-brand` fica; os emojis do site ficam; na app a regra do próprio `APP_DESIGN_SYSTEM.md` é "sem emojis na UI", e só as bandeiras de Finanças usam emoji).
Complementa `02-ux-utilizador.md` (não repito o que já lá está: jargão, paywall, onboarding, copy, preço).

## 0. Método e limites (ler primeiro)

- Produção devolve 404 (app desligada). Corri a app **localmente** (`localhost:3001`, dev server partilhado, BD local `soji_qa` com `app_enabled=true`, `MAIL_TRANSPORT=json`; nenhum e-mail enviado, nenhuma credencial real, nenhum `.env` de produção).
- Conta de teste própria (`ui-layout-audit@example.test`, plano **TRIAL** posto na BD local, sem Stripe). **Semeei dados de teste** na BD local para ver estados "com dados": 12 candidaturas (todos os estados, uma com título de 80 caracteres), 16 movimentos de finanças (EUR+USD, pagos/pendentes/despesa), meta mensal, perfil completo (84 %), Market Match entregue com 10 vagas e 3 com CV/mensagem, 12 vagas copiadas da BD de desenvolvimento.
- Screenshots **full-page** de todas as páginas do shell, em **1440, 1024, 768 e 375 px**, em **pt** e **es** (claro), mais **escuro** (pt, 1440 e 375): `docs/auditoria-app/img-ui/{lingua}-{rota}-{largura}[-dark].jpg`. Ferramenta: Chrome headless (playwright-core instalado só no scratchpad, fora da app) para os screenshots e para medir overflow por JS; o browser integrado serviu para validar o drawer mobile e o scroll da sidebar. As métricas automáticas ("cortado", "fora do viewport", "alvos pequenos") estão no §4.
- **de/fr não existem na app**: `APP_COPY` só tem `en/pt/es` (`src/lib/app/copy.ts`); `/de/app` e `/fr/app` mostram **inglês**. Usei **es** (a língua mais longa que a app tem) como teste de texto comprido. Quando de/fr forem activados, repetir esta passagem: o alemão vai partir os mesmos sítios com mais força (ver §4, bugs L-03, L-06, L-08).
- **Não vi** (limites honestos): (a) a lista de **Vagas** com cartões (o motor de matching não devolveu vagas à conta de teste; analiso o componente `jobs-feed.tsx`); (b) estados de erro de rede e "trial terminado/PAST_DUE"; (c) o resultado do **CV check** (só o formulário); (d) a Academy real (é um stub); (e) a rota `/app/kit` (componente kit, **404 em produção**, fora do âmbito).
- Ruído de teste: o círculo preto com "N" no canto inferior esquerdo de todos os screenshots é o indicador do Next.js em modo dev; **não existe em produção**. Idem a sobreposição dele com o item "Início" da tab bar mobile.
- Os screenshots *full-page* esticam a viewport: a tab bar fixa (mobile) e o botão do rodapé da sidebar aparecem a meio das imagens; ignorar, é artefacto da captura (verifiquei o comportamento real com o browser integrado).

### Rotas percorridas

Shell (autenticado): `/app` (Início), `/matches`, `/jobs`, `/applications`, `/profile`, `/cv`, `/cv-check`, `/academy`, `/calculator`, `/finance`, `/billing`, `/settings`, `/kit` (dev). Fora do shell (já cobertas em `02`, só revistas): `/login`, `/register`, `/forgot`, `/reset/[token]`, `/verify-email/[token]`, `/onboarding`.

---

## 1. Veredicto geral

**Nota: 7/10 em desktop largo, 5/10 em 768–1024 px, 6/10 em mobile.** Sistema visual coerente e sóbrio (monocromático + índigo, cartões com cabeçalho cinza, números tabulares, tema escuro bem feito, bons estados vazios), mas com **três problemas estruturais** que explicam quase todos os bugs:

1. **A sidebar ocupa sempre 256 px a partir de 768 px** (o design system manda colapsá-la para ícones entre 768 e 1023; não acontece). A 768 px sobram 512 px de conteúdo; a 1024 px sobram 744 px. É a causa-raiz do Market Match partido, do funil truncado, da tabela de candidaturas com 8 linhas por título, dos KPI com título cortado.
2. **Grelhas dimensionadas pelo viewport e não pelo espaço do contentor** (`sm:grid-cols-2 xl:grid-cols-3`, `sm:grid-cols-2` dentro de um painel estreito). Resultado: cartões órfãos, colunas que se sobrepõem, "buracos" enormes por causa de `items-start`.
3. **Páginas com larguras e alinhamentos de contentor diferentes** (1440 cheio, `max-w-4xl` à esquerda, `max-w-3xl` à esquerda, `max-w-2xl` centrado) e ~25 `<select>` nativos com estilo próprio. A app parece feita de várias mini-apps.

O que está **bom e não mexer**: tipografia Inter + `tabular-nums`, hierarquia título/subtítulo/CTA no canto superior direito, `CardShell` com banda de cabeçalho, estados vazios (`EmptyState` com ícone + frase + 1 acção), Market Match em master-detail, calendário e lembretes, tema escuro (sem inversões, contrastes bons), cores semânticas sempre com texto, mobile com tab bar de 5 itens + drawer.

Bugs: **0 críticos, 5 altos, 9 médios, 9 baixos** (§4). Quick wins (≤ 1 dia, só classes Tailwind): 12 dos 23.

---

## 2. Sidebar e navegação

### 2.1 O que existe hoje (`src/components/app/app-shell.tsx`, `navGroups` linha 77)

```
[S] SOJI                [Período grátis]
Início
Procurar        Market Match · Vagas · Candidaturas
Perfil          Perfil · CVs · CV check
Aprender        Academy
Dinheiro        Calculadora · Finanças
Conta           Plano · Definições
[cartão: "Período grátis · Faltam 5 dias · Escolher plano"]
```
Top bar: botão colapsar · ⌘K · sino · tema · avatar (com Plano/Definições/Sair). Mobile: tab bar `Início · Matches · Candidaturas · Dinheiro · Mais` (Mais abre o mesmo menu completo em drawer).

### 2.2 Diagnóstico

| # | Achado | Gravidade |
|---|---|---|
| S1 | **"Perfil" aparece duas vezes seguidas** (rótulo do grupo "Perfil" + primeiro item "Perfil"). O grupo mistura coisas de natureza diferente: dados (Perfil), documentos (CVs) e uma ferramenta (CV check). | Média |
| S2 | **Os grupos têm 1 item (Aprender → só Academy, que é um stub) ou 2 itens (Dinheiro, Conta).** 6 rótulos de grupo + 12 itens = 18 linhas; 704 px de altura. Rótulos pequenos demais para o peso que ocupam. | Média |
| S3 | **O rodapé (cartão do trial) tapa o último item.** A 900 px de altura (e no drawer a 812) o `SidebarContent` tem 704 px de conteúdo para 614 px de espaço; "Definições" fica meio escondida atrás do cartão e só se vê com scroll interno invisível. Em **pt** acontece (corpo do cartão em 2 linhas); em **es** não (1 linha). Ou seja, depende do comprimento do texto: `de/fr` vão partir. Medido: `content.scrollHeight 704 > clientHeight 614`, `footerTop 670`, "Definições" `bottom 756`. | **Alta** |
| S4 | **Itens de conta (Plano, Definições) estão em dois sítios**: sidebar (grupo Conta) e menu do avatar. Duplicação sem ganho; e ocupam o espaço que falta no S3. | Média |
| S5 | **Estado colapsado** (`collapsible="icon"`, 3 rem): funciona em desktop (botão na top bar), mas o cartão do rodapé desaparece sem alternativa, e o badge do plano ("Período grátis") também. Sem tooltip visível no teste (o `tooltip` existe). Não persiste entre páginas? Persiste por cookie do `SidebarProvider`; não verifiquei entre sessões. | Baixa |
| S6 | **768–1023 px: a sidebar fica aberta e fixa** (DS §3 pede ícones). Ver §4 L-01. | **Alta** |
| S7 | **Item activo**: fundo `bg-sidebar-accent` + texto índigo + peso 500. Bem visível e consistente, mas **sem barra/indicador à esquerda** e sem `aria-current` visual além da cor; em tema escuro o contraste do fundo é discreto mas aceitável. OK. | Baixa |
| S8 | **Ícones:** lucide, 16 px, traço consistente. `Perfil`=UserRound, `CVs`=Files, `CV check`=ScanSearch, `Candidaturas`=KanbanSquare (promete um Kanban e a vista por defeito é uma **tabela**, ver §3.4), `Market Match`=Sparkles (genérico: o mesmo ícone da acção "Ver vagas" no Início e dos "Matches" da tab bar). | Baixa |
| S9 | **Cadeado nos itens bloqueados** só em plano grátis; alinhado à direita. Bom. Mas no estado `readOnly` (trial acabado) todos os itens ficam acessíveis sem sinal (por desenho, só leitura). Registo aqui para decidir um selo "só leitura". | Baixa |
| S10 | **Mobile:** tab bar com 4 destinos + Mais. "**Dinheiro**" leva a Finanças (e `/calculator` fica "dentro", `match: ['/calculator']`) mas o rótulo não diz que há 2 coisas; "Matches" é em inglês nas 3 línguas (`label: "Matches"` fixo no código). "**Mais**" abre o drawer com **18 linhas** (outra vez S3 no drawer). Os alvos tácteis da tab bar são bons (≥ 48 px). Perfil/CVs/CV check só se alcançam pelo drawer. | Média |
| S11 | **Ordem vs. frequência de uso:** o fluxo principal declarado (spec) é Market Match → Candidaturas. Estão em 1.º e 3.º lugar do grupo certo, mas `Vagas` (que o utilizador pagante usa menos que o Market Match e que é cópia do site público) está entre os dois. O utilizador em trial vai: Início → Market Match → Candidaturas → Finanças/Calculadora. | Média |
| S12 | **Falta um "Perfil completo 84 %"** no menu: é a maior alavanca de valor do produto (o Market Match depende do perfil) e só aparece no Início e no Perfil. | Média |

### 2.3 Proposta (antes → depois)

Princípios: **menos grupos, nomes de utilizador, o que gera valor em cima, conta fora da lista, rodapé que não tape nada**.

```
ANTES (12 itens, 6 grupos)               DEPOIS (11 itens, 4 blocos, 0 rótulos "órfãos")
─────────────────────────                ───────────────────────────────────────────
Início                                   Início

Procurar                                 CANDIDATURAS ("Procurar trabalho")
  Market Match                             Market Match            (sem rótulo "Procurar")
  Vagas                                    Candidaturas
  Candidaturas                             Vagas

Perfil                                   O MEU PERFIL
  Perfil                                   Perfil e CVs           (1 item; CVs como separador
  CVs                                      CV check                 dentro de Perfil: ver §3.5)
  CV check

Aprender                                 DINHEIRO E APRENDER
  Academy                                  Finanças
                                           Calculadora
Dinheiro                                   Academy
  Calculadora
  Finanças

Conta                                    (rodapé fixo, fora do scroll)
  Plano                                    [cartão compacto: dias de trial + CTA]
  Definições                               Conta do utilizador → no avatar: Plano · Definições · Sair
```

Notas de execução:
1. **Passar Plano e Definições para o menu do avatar** (já lá estão) e libertar 2 itens + 1 rótulo (≈ 120 px). Mantém-se **um** atalho "Plano" quando o utilizador está em trial/grátis através do cartão do rodapé (já tem o CTA). Isto resolve S3 e S4 sem mexer no tamanho do cartão.
2. Rótulos de grupo só onde há ≥ 2 itens. "Aprender" com 1 item (Academy) funde-se com Dinheiro **enquanto a Academy for um stub**; quando existir curso, volta a ter grupo.
3. Reordenar o primeiro grupo: **Market Match, Candidaturas, Vagas** (o fluxo real). Manter o cadeado.
4. Renomear: `CVs` + `Perfil` num só item **"Perfil e CV"**, com separadores internos (o `/profile` já tem tabs laterais: Dados, Experiência, Educação, Skills, Preferências, Elegibilidade, Links; acrescentar **CVs** e **Verificar CV** como tabs/links no fim). Se o Pedro preferir manter as rotas, manter 3 itens mas **tirar o rótulo "Perfil" do grupo** (chamar ao grupo "O teu CV" ou deixar sem rótulo) para acabar com a repetição.
5. **Barra de completude de perfil** de 4 px sob o item Perfil (ou badge "84 %"), só quando < 100 %.
6. **Altura:** `SidebarContent` com `min-h-0 overflow-y-auto` já existe; acrescentar **máscara de fade** no fundo (`[mask-image:linear-gradient(to_bottom,black_calc(100%-24px),transparent)]`) para sinalizar scroll, e **o cartão do rodapé a 1 linha** (`line-clamp-1`) + CTA. Ver bug L-02.
7. **Estado colapsado**: manter ícones com `tooltip` (já), mostrar um ponto de cor (índigo) no ícone do avatar/Plano quando o trial acaba em ≤ 2 dias; esconder o badge do plano.
8. **Mobile:** tab bar `Início · Match · Candidaturas · Finanças · Mais`. Renomear "Matches"→"Match" (cabe) e **traduzir** (`copy.nav.matchesShort`). Drawer "Mais" passa a lista curta (Vagas, Perfil e CV, CV check, Calculadora, Academy, Plano, Definições, Sair) com os mesmos rótulos, **sem repetir** os 4 destinos da tab bar. O nome do grupo "Dinheiro" some da tab bar (o ícone de carteira + "Finanças" é mais honesto, e a Calculadora fica em "Mais").
9. **Tablet (768–1023):** `SidebarProvider defaultOpen={false}` abaixo de `lg` + `useIsMobile` a 768 → sidebar em ícones (3 rem), ganhando 208 px. Resolve L-01.

Resultado esperado: sidebar de 12 → 9 linhas + 3 rótulos (≈ 480 px), cabe em 800 px de altura com o cartão a 1 linha, sem scroll, em pt, es e línguas longas.

---

## 3. Página a página

Legenda: **Bom como está / Mudar / Alternativa recomendada**. Imagens em `img-ui/` (pt 1440 salvo indicação).

### 3.1 Início (`/app`) — `pt-home-1440.jpg`, `pt-home-1024.jpg`, `pt-home-768.jpg`, `pt-home-375.jpg`
- **Bom:** saudação + data, banner "Termina a configuração" com 1 CTA, secções "Procura / Progresso", calendário e lembretes úteis, funil.
- **Mudar:**
  1. **6 KPI em cartões de 156 px de altura (cabeçalho + corpo) = 300 px de ecrã para 6 números.** São cartões "pesados" para dados leves. Alternativa: **uma faixa única de 6 KPI compactos** (`grid-cols-2 md:grid-cols-3 xl:grid-cols-6`, sem banda de cabeçalho, label em cima/valor/legenda; altura ≈ 96 px). Em mobile: 2 por linha, scroll de 3 ecrãs → 1,3.
  2. **A 1024/768 os KPI ficam em 2 colunas e o 3.º cartão de cada linha fica órfão** (`sm:grid-cols-2 xl:grid-cols-3`). Corrigir com `grid-cols-2 lg:grid-cols-3` (6 = 3×2 ou 2×3), ou a faixa acima.
  3. **`items-start` + colunas 8/4 e 7/5**: "Vagas para ti" (110 px) ao lado de "Calendário" (480 px) deixa **~330 px de buraco**; idem Lembretes vs. Funil. Trocar para `items-stretch` (cartões da mesma altura) ou pôr o calendário **por baixo dos lembretes na coluna lateral**. Alternativa recomendada: layout `lg:grid-cols-[1fr_360px]` com coluna esquerda = *Vagas para ti → Lembretes* e direita = *Calendário → Funil*; sem buracos.
  4. **"Perfil e Academy" tem uma única barra** (Academy sem módulos não mostra a segunda) e título que promete duas coisas. Chamar "Perfil" enquanto a Academy não existir, e transformar o cartão num anel (reutilizar `GoalRing`) com link "Completar".
  5. **Duplicação:** o Funil do Início repete o Funil de Candidaturas (310 px). No Início, uma versão de **uma linha** (barra empilhada + legenda inline) basta; o detalhe vive em Candidaturas.
  6. Texto do calendário: **"Novembro De 2026"** (`capitalize` em `mini-calendar.tsx:62` põe maiúscula no "de"). Ver L-07.
- **Alternativa de apresentação:** "Hoje" primeiro (lembretes + próximos eventos), KPI depois. É um painel operacional; o que é accionável hoje deve vir antes do que é estatística.
- **CTA principal:** em trial/pago "Ver vagas" (índigo) + "+ Candidatura". Correcto; mas o CTA principal deveria ser **Market Match** (é o produto), não "Vagas".

### 3.2 Market Match (`/app/matches`) — `pt-matches-1440.jpg`, `pt-matches-1024.jpg`, `pt-matches-375.jpg`
- **Bom:** master-detail (lista de 10 + painel), score, estado de elegibilidade com cor+texto, ícone de "CV ajustado", filtros Todas/Top 3/Com CV, "Skills em falta" no fim. É a melhor página da app a 1440.
- **Mudar:**
  1. **A 1024 px o layout parte** (L-01, L-04): lista com títulos "Ro…" e painel com "Posso candidatar-me?" a sobrepor "Verificação automática".
  2. Cabeçalho do detalhe repete título e empresa ("Role 1 – Mercor / Mercor"): subtítulo só se a empresa não estiver no título.
  3. "Verificada nos últimos 7 dias" aparece **riscada** (negativo) mas o estilo "riscado" lê-se como "feito". Usar ícone `X` + texto normal vermelho/âmbar, sem `line-through`.
  4. **Tab "CV ajustado" vazia mostra uma barra cinza** (sem texto, sem aviso) quando não há CV gerado: precisa de estado vazio ("O CV ajustado chega com o próximo Market Match").
  5. 6 botões em 2 linhas a 1024 (Candidatei-me / Guardar / Comparar / Abrir vaga / Reportar): CTA único "Candidatei-me", resto em menu `⋯` (Comparar, Reportar), e "Abrir vaga" como link com ícone. Em mobile, barra de acções fixa em baixo no detalhe.
  6. **Mobile:** em lista, o pill de elegibilidade ocupa ~40 % da linha e **trunca o título** ("Role 1 – M…", "Senior Mu…"). Passar o pill para a 2.ª linha (junto à empresa) ou para ponto colorido + tooltip.
- **Alternativa:** manter master-detail; abaixo de `xl` (< 1280) usar **lista → detalhe em ecrã** (já existe para < 1024: `mobileDetail`), subir o breakpoint de `lg` para `xl` ou colapsar a sidebar (§2.3.9).

### 3.3 Vagas (`/app/jobs`) — `pt-jobs-1440.jpg`, `pt-jobs-768.jpg`, `pt-jobs-375.jpg` (estado vazio; estado com dados **não visto**)
- **Bom:** pesquisa + filtros em segmented control; estado vazio com ícone e frase.
- **Mudar:** 1) segmented control `overflow-x-auto` **corta "Confirma primeiro / Não elegível"** a 768/375 sem fade nem seta (L-05); 2) o `<select>` "Alertas de vagas: Semanais" (nativo, largo) está no canto do título: passar para um botão `🔔 Alertas · Semanais` que abre popover; 3) o estado vazio não diz **porquê** (filtros? perfil? sem vagas abertas?) nem oferece acção ("Limpar filtros", "Afinar o perfil").
- **Alternativa (lendo `jobs-feed.tsx`):** lista densa de linhas com score à esquerda, título+empresa, pill de elegibilidade e botão de guardar à direita (já é isto). Para pagantes, acrescentar **ordenação** (Melhor score / Mais recentes) em vez de 4 filtros de estado + filtros de elegibilidade misturados (os 4 chips "Todas / Novas esta semana / Podes candidatar-te / Confirma primeiro / Não elegível" misturam recência e elegibilidade). Separar: chip "Novas" + select "Elegibilidade".

### 3.4 Candidaturas (`/app/applications`) — `pt-applications-1440.jpg`, `-1024`, `-768`, `-375`
- **Bom:** alternador Tabela/Quadro, pills de estado, CSV, funil.
- **Mudar:**
  1. **A vista por defeito é Tabela, mas o ícone da sidebar é um Kanban e o produto é um funil.** Para uma lista que o utilizador *move* (Guardada → Candidatada → Teste → Entrevista → Oferta), o **Quadro (kanban)** deve ser o padrão em ≥ 1280 px e a tabela em < 1024 px (a coluna "Quadro" já existe e funciona por drag).
  2. A tabela mostra **Candidatura** e **Atualizada** (duas datas quase sempre iguais, em formato ambíguo "10/11"): trocar por **Próximo passo** (data do teste/entrevista/lembrete a 7 d) e **Última actividade** relativa ("há 2 d"). O que o utilizador precisa de ver é *o que falta fazer*.
  3. O Funil ocupa **310 px acima da lista** e empurra a tabela para baixo da dobra. Passar a uma barra de 1 linha (como no Início) ou a **chips-contador** que também filtram (Todas 12 · Candidatadas 3 · Teste 1 · …).
  4. A 768 px a tabela **não é responsiva**: título com 8 linhas ("Senior / Linguistic / Quality …"). Usar `ResponsiveTable` (cartão por linha) < `lg` (L-06). Em mobile já mostra lista agrupada por estado, que é boa; falta o mesmo para tablet.
  5. Em 375 px o campo de pesquisa colapsa para 48 px (L-09).
- **Alternativa recomendada:** Quadro por defeito (cartões 256 px, com o próximo passo), Tabela como vista secundária para exportar/ordenar.

### 3.5 Perfil (`/app/profile`) — `pt-profile-1440.jpg`, `pt-profile-375.jpg`
- **Bom:** anel de completude ao lado do título, tabs verticais (desktop) e horizontais (mobile), um único botão "Guardar".
- **Mudar:** a tab "Dados" tem só 2 campos e o resto do ecrã fica vazio (≈ 420 px de cartão para 900 de altura); mostrar, junto às tabs, o **checklist do que falta** ("Skills · 0/6", "Educação · vazio", "Elegibilidade ✓"), que aumenta a completude, que é o objectivo. Tabs horizontais mobile cortam "Skills e cert…" sem fade (L-05). `Guardar` só no fim: em formulários longos usar barra fixa "Guardar alterações" quando há dados sujos.
- **Alternativa:** manter tabs; passar o item "Importar do CV" a CTA primário quando completude < 60 %.

### 3.6 CVs (`/app/cv`) — `pt-cv-1440.jpg`
- **Bom:** estado vazio com 1 CTA claro. **Mudar:** o CTA aparece duas vezes ("Nova versão a partir do perfil" no cabeçalho, nada no vazio): pôr o botão também dentro do estado vazio. Com dados (não visto): cartões de versão com função-alvo + data + descarregar PDF/Word; confirmar que cabem 3 colunas a 1024.
- **Alternativa:** juntar a Perfil como tab (§2.3).

### 3.7 CV check (`/app/cv-check`) — `pt-cv-check-1440.jpg`
- **Bom:** frase de privacidade ("o resultado não fica guardado"), um só campo.
- **Mudar:** (1) `<input type="file">` **nativo** ("Choose File No file chosen" em inglês, com a língua do browser) numa app localizada; trocar por zona de drop com ícone (`border-dashed`, 120 px) e botão "Escolher ficheiro"; (2) contentor `max-w-4xl` alinhado à esquerda deixa 40 % do ecrã vazio a 1440; (3) o pill "Verificações ilimitadas com o SOJI Pro" está solto sob o subtítulo; deve estar no cartão, junto ao botão, como "N verificações este mês".
- **Alternativa:** duas colunas: formulário à esquerda, "O que verificamos" (5 itens com ícones: formato, estrutura, contactos, impacto, língua) à direita; no resultado, lista de problemas por prioridade com contador.

### 3.8 Academy (`/app/academy`) — `pt-academy-1440.jpg`
- **Mudar:** **não tem cabeçalho de página** (`h1`): o `EmptyState` começa em y=90 enquanto as outras páginas começam em y=104 com título. É um stub; enquanto o for, **tirar o item da sidebar** (ou mostrar como "Em breve" desactivado, sem link) para não prometer. O botão do vazio diz "Início" (devia ser "Avisem-me quando estiver pronto").
- **Alternativa quando existir:** grelha de cartões de módulo com progresso; certificado no topo.

### 3.9 Calculadora (`/app/calculator`) — `pt-calculator-1440.jpg`, `-768`, `-375`
- **Bom:** 3 tabs, cálculo ao vivo, aviso fiscal honesto, "Pay Index".
- **Mudar:** (1) **o resultado ("Tarifa mínima 26,16 €/h") está *depois* de 6 campos**; em mobile fica abaixo da dobra e fora do cruzamento de leitura. Em desktop pôr o resultado **em coluna sticky à direita**; em mobile, **barra fixa em cima** com o valor (`sticky top-14`); (2) inputs sem **sufixo de unidade** (€/mês, h, %, semanas): `Quanto queres receber por mês (líquido)` = "2000" sem "€"; (3) "Simulações guardadas": linha nome+botão tem `px-3` e o cartão `p-5` → **desalinha 8 px** (L-10); (4) números sem agrupamento coerente: "1129,94 €" ao lado de "37 664,60 €" (pt-PT não agrupa 4 dígitos; usar `useGrouping: "always"`).
- **Alternativa:** tabs → cartões lado a lado em desktop? Não: manter tabs (são 3 ferramentas diferentes), mas pôr o resultado sempre visível.

### 3.10 Finanças (`/app/finance`) — `pt-finance-1440.jpg`, `-1024`, `-768`, `-375`
- **Bom:** é a página mais rica e está bem organizada: totais por moeda → movimentos com tabs (Pagos/Pendentes/Despesas) → meta → câmbio → €/h → pago vs pendente → 12 meses; aviso fiscal. Cores semânticas (verde recebido, vermelho apagar).
- **Mudar:**
  1. **Cabeçalho com 5 controlos numa linha** (mês + Exportar + Importar + Despesa + Ganho) que a 1024 partem em 2 linhas e a 375 em 3. Agrupar: **Ganho** (primário) + **Despesa** visíveis; **Exportar / Importar** no menu `⋯`; mês como seletor junto ao título.
  2. **Faixa de "banner" (Pendente: 165,60 €) acima do título** empurra tudo e **repete** o subtítulo ("pendente: 165,60 €") e o cartão "Pago vs pendente". Remover (é informação, não alerta), ou restringir a pendentes > 30 dias.
  3. **A coluna esquerda tem 1 cartão (Movimentos, 170 px) e a direita 5 cartões**: buraco de ~1000 px à esquerda a 1440. Subir "Pago vs pendente" e "Últimos 12 meses" para a esquerda (grelha 2 colunas independentes: esq. = Movimentos + 12 meses; dir. = Meta + Câmbio + €/h + Pago vs pendente) ou `grid-auto-flow: dense`/masonry por `columns-2`.
  4. **Tiles de saldo por moeda**: 2 de 3 colunas (órfãos) — usar `grid-cols-[repeat(auto-fit,minmax(220px,1fr))]`.
  5. **Gráfico "Últimos 12 meses"**: 7 meses vazios à esquerda e rótulos `26-08` (ISO, ilegível; usar "ago", "set"), sem unidade no eixo Y, sem legenda para a barra cinzenta (despesas). Para contas novas, mostrar só os meses com dados + 2.
  6. **Câmbio**: rodapé "1 USD · · 2026-11-10" tem **ponto duplicado**, e a 1024 parte em `2026-11-/10` (L-08).
  7. Mobile: linha do movimento tem o botão apagar a **cair para baixo do valor**; descrição truncada; e o apagar, vermelho, está ao lado do valor sem confirmação visível (acção destrutiva demasiado acessível; precisa de menu `⋯`).
- **Alternativa de apresentação para Movimentos:** tabela densa (data · plataforma/projeto · estado · valor) com totais no rodapé, filtro por plataforma e pesquisa. Hoje é uma lista de 1 linha por tab; com 50 movimentos precisa de paginação ou "Ver mais".

### 3.11 Plano (`/app/billing`) — `pt-billing-1440.jpg`
- **Bom:** honesto sobre "pagamentos abrem em breve". **Mudar (só layout; copy/preço em `02`):** contentor `max-w-2xl` **centrado** quando as outras páginas são alinhadas à esquerda; cartão "Subscrever" sem tabela de planos; sem preço em destaque. Sugestão de estrutura (compatível com a de `02` §4.2): cabeçalho "Plano" + estado em *stepper* (Grátis → Semana grátis → Pro), cartão de preços de 2 colunas (Mensal 19 € / Anual 190 € "poupas 38 €") e lista do que está incluído em 2 colunas.
- **Alternativa:** tabela comparativa Grátis vs Pro (3 colunas) em desktop, cartões empilhados em mobile.

### 3.12 Definições (`/app/settings`) — `pt-settings-1440.jpg`, `pt-settings-375.jpg`
- **Bom:** secções claras, "Apagar conta" em zona de perigo com borda vermelha, exportar dados.
- **Mudar:** (1) o botão **"Guardar" fica fora de qualquer cartão e só serve os e-mails**: o cartão "Conta" (nome/língua/fuso) não tem botão, ambíguo; um `Guardar` por cartão ou auto-guardar com toast; (2) toggles **pretos** (cor `primary`), quando todo o resto "activo" é índigo: usar `bg-brand` no estado on; (3) subtítulo do cartão E-mails **truncado** a 375 (`truncate` no `CardShell`): permitir 2 linhas (L-11); (4) contentor `max-w-3xl` alinhado à esquerda (ver L-12); (5) o campo e-mail desactivado tem contraste muito baixo (`text-muted-foreground` sobre cinza).
- **Alternativa:** layout 2 colunas ≥ 1024 (rótulo+explicação à esquerda, campos à direita), padrão das páginas de definições.

### 3.13 Fora do shell (só revisão visual rápida; detalhe em `02`)
Login/Registo/Onboarding são de uma coluna centrada, estilo próprio (fundo escuro no tema do sistema). Consistência com o shell: o logótipo "S" é o mesmo; o stepper do onboarding usa `max-w-2xl`. Sem bugs de layout novos além dos já listados em `02`.

---

## 4. Bugs de layout

Gravidade: **Alta** = parte o uso ou esconde informação; **Média** = visível e feio, funcional; **Baixa** = acabamento. Largura = onde se reproduz. "Ficheiro" = componente provável.

| ID | Sev. | Largura | Onde / o que | Evidência | Ficheiro provável | Correção sugerida |
|---|---|---|---|---|---|---|
| L-01 | **Alta** | 768–1023 (e agrava até 1279) | Sidebar **expandida e fixa a 256 px** abaixo de `lg`; conteúdo só 512 px a 768. Causa de L-04, L-05, L-06, KPI truncados. | `pt-home-768`, `pt-applications-768` | `app-shell.tsx` (`SidebarProvider`, `Sidebar collapsible="icon"`); `ui/sidebar.tsx` (`md:block`) | `SidebarProvider defaultOpen={false}` para < `lg` via `useMediaQuery("(min-width:1024px)")`; ou `collapsible="offcanvas"` abaixo de `lg` e botão de menu na top bar. DS §3 já o manda. |
| L-02 | **Alta** | 1440×900 pt; drawer 375×812 | Item **"Definições" tapado** pelo cartão do rodapé; scroll interno sem indicação. Em es não acontece (texto curto). | `pt-home-1440` (canto inf. esq.), `pt-drawer-mobile-375-dark` | `app-shell.tsx` linhas 160–191 (`SidebarContent`/`SidebarFooter`), `SideCard` linha 197 | Mover Plano/Definições para o avatar (§2.3); cartão com `line-clamp-1`; `SidebarContent` com máscara de fade e `pb-4`; rodapé `sticky bottom-0 bg-sidebar`. |
| L-03 | **Alta** | 1024 | **Market Match**: lista com coluna estreita, títulos viram "Ro…", pill de elegibilidade e botão de ficheiro disputam a linha; em 1024 a coluna de títulos mede **32 px**. | `pt-matches-1024`, `es-matches-1024` | `weekly-match.tsx:109` `grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]`; linha 134 | Subir para `xl:` (e `lg:grid-cols-1`); no item, pill para a 2.ª linha (`flex-wrap`), `min-w-0` no título; esconder o ícone `FileText` < `xl`. |
| L-04 | **Alta** | 1024 | **Market Match, detalhe**: dois blocos "Posso candidatar-me?" e "Verificação automática" **sobrepõem-se** (grelha `sm:grid-cols-2` dentro de um painel de ~400 px). | `pt-matches-1024`, `es-matches-1024` | `weekly-match.tsx:155` `grid gap-4 sm:grid-cols-2` | `grid-cols-1 2xl:grid-cols-2` ou container query (`@container` + `@md:grid-cols-2`); o título do bloco com `whitespace-normal` e o pill em linha própria. |
| L-05 | **Alta** | 768, 375 | **Segmented controls cortados** sem pista de scroll: Vagas ("Confirma primeiro / Não elegível" fora do ecrã), Perfil (tabs), Calculadora ("Moeda e taxas" encosta ao bordo). | `pt-jobs-768`, `pt-jobs-375`, `pt-profile-375` | `jobs-feed.tsx:150` (`overflow-x-auto`), `profile-editor.tsx` (tabs), `calculator.tsx` | Fade lateral (`[mask-image:linear-gradient(to_right,black_85%,transparent)]`), `snap-x`, ou `flex-wrap`; em Vagas trocar por `Select` abaixo de `sm`. |
| L-06 | Média | 768 | **Tabela de candidaturas não é responsiva**: coluna "Vaga" com título de 80 car. em 8 linhas, filtro de pesquisa truncado ("Procurar título o…"). | `pt-applications-768` | `applications-board.tsx:188` (tabela), filtros ~linha 134 | Abaixo de `xl` renderizar a lista agrupada por estado (a de mobile) ou `ResponsiveTable`; `min-w-[14rem]` na pesquisa; `table-fixed` + `truncate` nas colunas de data. |
| L-07 | Média | todas | **"Novembro De 2026"**: `capitalize` capitaliza também "De"/"de". Visível em pt, es e (provável) fr/it. | `pt-home-1440`, `es-home-1440` | `mini-calendar.tsx:62` `font-semibold capitalize` | Trocar `capitalize` por `first-letter:uppercase` (como já faz o subtítulo do Início). |
| L-08 | Média | 1024 | **Finanças — coluna direita estreita**: "Meta de nove…" truncado; anel de meta com texto em 6 linhas; rodapé do Câmbio parte (`2026-11-/10`, `0,8917 / EUR`); a linha **"Pendente 165,60 € 46 %" sai do cartão** "Pago vs pendente" (extremo direito fora da borda). | `pt-finance-1024` | `finance-board.tsx:154` `grid lg:grid-cols-12`, coluna `lg:col-span-4` (linha 218); `money.tsx` (`ThinBars`, `FxChart`) | `lg:grid-cols-12` → `xl:grid-cols-12` (coluna dir. só a partir de 1280); `shrink-0` no valor e `flex-wrap` no rodapé do FX; `min-w-0` + `truncate` no `<li>` de legenda; CardShell `title` com `truncate` → `line-clamp-2`. |
| L-09 | Média | 375 | **Candidaturas, barra de filtros**: campo de pesquisa **colapsa para 48 px** (só a lupa) ao lado do `<select>` e do alternador Tabela/Quadro. | `pt-applications-375` | `applications-board.tsx:134` (`relative min-w-0 flex-1 sm:max-w-xs`) | `basis-full` abaixo de `sm`, select + alternador na linha seguinte (`flex-wrap`). |
| L-10 | Baixa | 375, 768 | **Calculadora — "Simulações guardadas"**: linha nome+botão com `px-3` num cartão com `p-5`; o botão chega a 4 px da borda. | `pt-calculator-768`, `pt-calculator-375` | `calculator.tsx` (bloco "saved") | `px-5` igual ao corpo do cartão; `flex-col sm:flex-row`. |
| L-11 | Baixa | 375 | **Subtítulos de `CardShell` truncados** (`truncate`): "Os e-mails de faturação e de seg…", "Convertidos à taxa do dia d…". Texto útil perdido. | `pt-settings-375`, `pt-finance-375` | `card-shell.tsx` (`p … truncate text-xs`) | `line-clamp-2` no subtítulo e `min-h` do cabeçalho mantido. |
| L-12 | Média | 1440 | **Largura/alinhamento de contentor inconsistentes**: Plano `max-w-2xl mx-auto`, Definições `max-w-3xl`, CV check `max-w-4xl`, resto até 1440. | `pt-billing-1440` vs `pt-settings-1440` vs `pt-cv-check-1440` | `billing/page.tsx:39`, `settings-form.tsx:58`, `cv-check.tsx:37` | Um só `PageContainer` com 2 variantes (`wide` 1440; `narrow` `max-w-3xl`, sempre **à esquerda**). |
| L-13 | Média | 768 | **KPI do Início com título cortado** ("Vagas SOJI novas…", "Matches externos…", "Ofertas SOJI nuev…") e valor "193,70 €" colado à borda do cartão. | `pt-home-768`, `es-home-768` | `kpi-tile.tsx` → `CardShell` (`truncate`); `GoalRing` bloco `flex items-center gap-3.5` | `line-clamp-2` no título; `flex-wrap`/`text-2xl` no valor; resolve-se melhor com a faixa compacta (§3.1). |
| L-14 | Média | 1024, 768 | **KPI órfãos**: 6 cartões em grelha de 2 colunas deixam 1 cartão sozinho em cada fila. | `pt-home-1024`, `pt-home-768` | `page.tsx:149,155` `sm:grid-cols-2 xl:grid-cols-3` | `grid-cols-2 lg:grid-cols-3` ou `grid-cols-[repeat(auto-fit,minmax(240px,1fr))]`. |
| L-15 | Média | 1024–1440 | **Buracos por `items-start`**: Início (Vagas para ti vs Calendário; Lembretes vs Funil), Finanças (Movimentos vs coluna direita). 300–1000 px de vazio. | `pt-home-1440`, `pt-finance-1440` | `page.tsx` (`grid items-start gap-4 lg:grid-cols-12`), `finance-board.tsx:154` | Reorganizar por colunas independentes (`flex-col` por coluna) ou `items-stretch` + conteúdo que preenche. |
| L-16 | Baixa | 1024 | **Calendário do Início**: o segmented "Todos / Entrevistas / Testes" **encosta/sai** da borda direita; mês parte em 2 linhas ("Novembro De / 2026"). | `pt-home-1024` | `mini-calendar.tsx` (filtros, título) | `flex-wrap`, título `whitespace-nowrap` + setas `ml-auto`. |
| L-17 | Baixa | 1024 | **Funil**: rótulo "Candidatada · 3" truncado ("Candidatada…"). | `pt-home-1024` | `pipeline-bar.tsx` (`truncate` na linha) | `min-w-[9ch]` + esconder a mini-barra abaixo de `xl`. |
| L-18 | Média | 375 | **Alvos tácteis < 36 px**: segmented/tabs (24 px de altura: Todas, Top 3, Com CV…, Tabela/Quadro, 7D/30D/90D, "Todos"), botões de ícone 32×32 (apagar, Editar), toggles 32×18, "Ver tudo" 32 px. Mínimo recomendado 44 (iOS) / 48 (Material). | métricas `small` de `pt-*-375` | `ui/button.tsx` (`size="sm"`), `weekly-match.tsx:115`, `jobs-feed.tsx:158`, `finance-board.tsx`, `settings-form.tsx` | `min-h-11` abaixo de `md` (`max-md:min-h-11 max-md:px-3`); `after:absolute after:-inset-2` (já existe no `sidebar.tsx`) nos ícones; `Switch` com `scale` ou hit-area 44. |
| L-19 | Baixa | 375 | **Finanças, linha de movimento**: botão apagar cai para baixo do valor; descrição truncada. | `pt-finance-375` | `finance-board.tsx:189` `grid-cols-[minmax(0,1fr)_auto]` | 3 colunas em mobile (`minmax(0,1fr) auto auto`), apagar num menu `⋯`. |
| L-20 | Baixa | 375 | **Calculadora**: o resultado fica depois de 6 campos (abaixo da dobra). Não é "bug" de layout, é de prioridade visual. | `pt-calculator-375` | `calculator.tsx` | Resultado `sticky` (ver §3.9). |
| L-21 | Baixa | todas | **Academy sem `h1`** e `EmptyState` com altura/posição diferentes das outras páginas. | `pt-academy-1440` | `academy/page.tsx` | Usar o `PageHeader`; remover do menu até existir. |
| L-22 | Baixa | 1440 | **Gráfico 12 meses**: rótulos "26-08", 7 meses vazios, eixo sem unidade, série cinza sem legenda. | `pt-finance-1440` | `money.tsx` (`ThinBars`/chart) | Formatar `Intl.DateTimeFormat(locale,{month:"short"})`; cortar meses vazios à esquerda; legenda. |
| L-23 | Baixa | todas | **Banner "Pendente: 165,60 €" acima do título** (Finanças) desloca o título 70 px e repete o subtítulo. | `pt-finance-1440` | `finance-board.tsx:107–111` (`TopBanner tone="info"`) | Remover; usar o cartão "Pago vs pendente". |

Contagem: **Alta 5** (L-01, L-02, L-03, L-04, L-05) · **Média 9** (L-06, L-07, L-08, L-09, L-12, L-13, L-14, L-15, L-18) · **Baixa 9** (L-10, L-11, L-16, L-17, L-19, L-20, L-21, L-22, L-23).

### 4.1 O que **não** encontrei (verificado)
- **Sem scroll horizontal de página** em nenhuma das 12 páginas × 4 larguras × pt/es (`documentElement.scrollWidth <= innerWidth`; os únicos `overflow-x-auto` são os controlos em L-05 e o quadro kanban, intencional).
- **Sem elementos fora do viewport** (`getBoundingClientRect().right > innerWidth`) fora do caso L-08 (linha da legenda, dentro de um contentor com `overflow-hidden`).
- Tema escuro sem inversões partidas (ver §5.5).
- Alturas desiguais entre KPI da mesma fila: **não**; entre colunas de grelha 8/4 e 7/5: **sim** (L-15).

---

## 5. Inconsistências do design system

Referência: `APP_DESIGN_SYSTEM.md` (decidido 2026-11-10) vs. o que está no código (`src/components/app/*`, `app.css`).

### 5.1 Raios
DS: **card 12 px · interior 8 px · pill 999**. Código (ocorrências em `components/app`): `rounded-lg` 27 · `rounded-full` 26 · `rounded-md` 23 · `rounded-xl` 22 · **`rounded-[10px]` 5** (avatar do score, `weekly-match.tsx:134`, `page.tsx` jobs). Há 3 raios entre 6 e 10 px a competir (`md` 6, `lg` 8, `[10px]`). **Unificar:** `rounded-xl` (cartões, 12), `rounded-lg` (botões, inputs, blocos, 8), `rounded-full` (pills, avatares). **Eliminar `rounded-md` e `rounded-[10px]`** (segmented controls, `<select>` nativos com `rounded-md`, botões de ícone).

### 5.2 Alturas de controlo
`h-10` ×15, `h-9` ×14, `h-8` ×1 usados à mistura em botões/inputs. Botões da Finanças `h-9`, CTA de Candidaturas `h-10`, `<select>` `h-9 rounded-md`, `Input` `h-10`. Criar **3 tamanhos** (`sm 32 · md 40 · lg 48`) e no mobile `md` = 44; todas as barras de filtro em `md`. Ver L-18.

### 5.3 Controlos nativos
**25 `<select>` nativos** (finance 8, profile 6, onboarding 4, applications 3, calculator 3, settings 2, jobs 1, weekly 1) com estilos locais, chevron do SO e altura distinta do `Input`. Substituir por `ui/select` (Radix), ou no mínimo um `<NativeSelect>` partilhado (`h-10 rounded-lg border bg-card px-3 text-sm`) para uniformizar; manter nativo **só** em mobile (melhor UX). Idem `<input type="file">` (CV check, Perfil).

### 5.4 Sombras, bordas, banda de cabeçalho
- Cartões: sem sombra (correcto). `LockedPreview` usa `shadow-lg` no cartão central (único), DS só autoriza `shadow-sm` em popovers; baixar para `shadow-sm`.
- Banda de cabeçalho `bg-card-header` **em todos os cartões, incluindo os de 1 número** (KPI): pesado. Variante `CardShell variant="flat"` (sem banda, label em cima) para KPI e para listas simples.
- Dois padrões de "cartão": `CardShell` (`rounded-xl border bg-card`) e blocos manuais (`rounded-xl border bg-card` + `divide-y`) em candidaturas/matches/vagas: mesmo visual, **código diferente**; migrar para `CardShell bodyClassName="p-0"`.
- Cartão do rodapé da sidebar: `rounded-xl border bg-card p-3.5`; os outros cartões usam `p-5` e banda: aceitável, mas `p-3.5` vs `p-5` vs `px-5 py-3.5` nas linhas de lista; fixar **16/20 px** (DS: card header 16×20, body 20).

### 5.5 Cor
- **Índigo** (`--accent-brand`) bem usado: CTA, item activo, links, série principal. **Excepções:** toggles de Definições (pretos), botão **Ganho** de Finanças (preto sólido, `bg-primary`), "Adicionar candidatura" (índigo): dois "primários" de cores diferentes na mesma família de acções. Regra: **1 primário por ecrã e é índigo**; o preto (`--primary`) fica só para botões neutros "Exportar".
- Funil/pipeline: 4 tons de cinza + índigo no último; legível, mas a **ordem cinza→preto** não comunica progresso; usar rampa de índigo (claro→escuro) e verde só para "A trabalhar/Oferta".
- Verde `success` de "Pago" (`#15803d` + barras claras) é o único verde saturado da app e só aparece em Finanças; manter como "dinheiro".
- **Escuro (pt 1440 e 375, `*-dark.jpg`):** fundos `#0a0a0a/#141414`, índigo `#6366f1` e CTA `#5457e5`; banners/pills com `*-soft` translúcidos; texto secundário `#a3a3a3` ≥ 4.5:1 sobre o cartão. **Sem problemas de contraste ou inversões**; o único ponto é o banner `info` azul claro de Finanças, que no escuro ganha fundo translúcido (ok). Verificar o fundo azul "claro" do banner de onboarding no modo escuro (está correcto em `pt-home-375-viewport-dark`).

### 5.6 Tipografia
DS: título 24/32 semibold · card title 14/20 · KPI 32/40 (mobile 28) · body 14/20 · caption 12/16. Código: `text-[11px]` ×5 (tab bar, kbd), `text-[13px]` ×6 (corpo do cartão da sidebar, logo), `text-[28px]` ×4, `text-[32px]` ×2, `text-[26px]` no valor "Ganhos do mês" (só aí). **Quatro tamanhos fora da escala** (11, 13, 26, 28). Normalizar: 11→`text-xs` (12), 13→`text-sm` (14) ou 12, 26→`text-2xl`+`leading-8`, 28/32 em tokens `--text-kpi`. Cabeçalho de página: `h1 text-2xl` em Início/Finanças, mas **Perfil usa anel + h1 maior** e Academy não tem `h1`: criar `PageHeader` (título 24, subtítulo `text-muted-foreground`, acções à direita, `min-h-[56px]`).

### 5.7 Espaçamento
- Padding de página: 16 mobile / 24 desktop (correcto). **Margem sob o cabeçalho**: 20 (Início `gap-5`), 16 (Candidaturas `gap-4`), 24 (kit `gap-6`): fixar `gap-5`.
- Padding de linha: `px-5 py-3.5` (listas) vs `px-5 py-3` (finanças) vs `p-3` (reminders). Fixar `px-5 py-3.5` (e 44 px mínimo de altura tocável).
- Segmented controls: `p-[3px]`, `px-2.5 py-1 text-xs` em 3 componentes (weekly-match, jobs-feed, calculator, applications) com cópias do mesmo `className`: extrair `<Segmented>`.

### 5.8 Iconografia e emojis
lucide em toda a app (consistente, 16 px, traço 2). Emojis: **só as bandeiras de Finanças** (`BalanceTile`). Mantém-se a regra do DS e a do Pedro para o site; **sem acção**. `Sparkles` repetido para 3 conceitos distintos (S8).

### 5.9 Componentes em falta (propostos)
`PageHeader`, `PageContainer` (wide/narrow), `Segmented`, `NativeSelect`/`Select`, `KpiStrip` (compacto), `FileDrop`, `StickySummary` (calculadora), `ResponsiveTable` (já existe no admin, não usada na app). Todos sem mudar tokens nem marca.

---

## 6. Roteiro priorizado

### 6.1 Quick wins (≤ 1 dia, só classes/CSS, risco ~0)
1. **L-07** `capitalize` → `first-letter:uppercase` (`mini-calendar.tsx:62`).
2. **L-14** KPI `sm:grid-cols-2 xl:grid-cols-3` → `grid-cols-2 lg:grid-cols-3` (`page.tsx:149,155`, `finance-board.tsx:147`).
3. **L-11 / L-13** `CardShell`: título `line-clamp-2` e subtítulo `line-clamp-2` em vez de `truncate`.
4. **L-03 / L-04** `weekly-match.tsx`: `lg:grid-cols-…` → `xl:`; `sm:grid-cols-2` → `2xl:grid-cols-2`; pill de elegibilidade para a 2.ª linha < `xl`.
5. **L-08** Finanças: `lg:grid-cols-12` → `xl:`; legenda `min-w-0`; `line-clamp` no título "Meta de…".
6. **L-05** fade lateral nos segmented/tabs com scroll (utilitário `.fade-x`).
7. **L-09 / L-10** filtros de Candidaturas com `flex-wrap` e pesquisa a 100 %; linha "Simulações guardadas" com `px-5`.
8. **L-12** unificar `max-w-*` num `PageContainer` (1 ficheiro novo, 3 usos).
9. **L-23** remover banner "Pendente" de Finanças.
10. **L-02 (parcial)** cartão do rodapé com `line-clamp-1` e fade no `SidebarContent` (resolve o texto longo em pt/de/fr).
11. **Raios/altura de controlo:** `rounded-md`→`rounded-lg`, `rounded-[10px]`→`rounded-lg`; botões da barra de filtros `h-10`.
12. **Settings:** toggle `data-[state=checked]:bg-brand`; "Guardar" dentro de cada cartão.

### 6.2 Médio (2–5 dias)
13. **L-01 / S6** Sidebar em ícones entre 768 e 1023 (provider responsivo); testar tooltip e cartão do rodapé em colapso.
14. **Reorganizar a sidebar** (§2.3): Plano/Definições para o avatar, "Perfil e CV" fundido, ordem Market Match → Candidaturas → Vagas, completude do perfil no item; tab bar mobile com `Match` traduzido e drawer curto.
15. **Candidaturas:** Quadro por defeito ≥ 1280, colunas "Próximo passo / Última actividade", funil em linha, lista responsiva < `xl` (L-06).
16. **Início:** faixa de KPI compacta, reordenar blocos "Hoje primeiro", colunas sem buracos (L-15).
17. **Finanças:** cabeçalho com Ganho/Despesa + menu `⋯`, 2 colunas independentes, gráfico com meses legíveis (L-22), tiles `auto-fit`.
18. **Calculadora:** resultado sticky (desktop à direita, mobile no topo), sufixos de unidade.
19. **L-18** alvos tácteis ≥ 44 px em < `md` (utilitário `max-md:min-h-11`).
20. **`NativeSelect` / `Select` partilhado** e `FileDrop` (CV check, Perfil).

### 6.3 Maior (> 1 semana)
21. `PageHeader`/`PageContainer`/`Segmented`/`KpiStrip` como biblioteca em `components/app/` + migrar as 12 páginas (elimina as ~30 duplicações de classes do §5).
22. **Plano/Preços** com tabela Grátis vs Pro + anual (junto com o trabalho de `02` §4.2).
23. **Perfil** com checklist lateral de completude e barra "Guardar alterações" fixa.
24. **Verificação com de/fr** quando as cópias existirem; **teste visual automático** (Playwright com os 12 caminhos × 4 larguras × 2 línguas, `toHaveScreenshot` ou verificação de overflow como a deste relatório) no CI para estes 23 bugs não voltarem. O script desta auditoria (medição de `scrollWidth`, `getBoundingClientRect`, alvos < 36 px) serve de base.

### 6.4 Não fazer
- Não restilizar com `design-taste-frontend`; não mexer no índigo nem em emojis do site.
- Não acrescentar gráficos/animações: o problema é de **espaço e hierarquia**, não de falta de ornamento.

---

## 7. Anexos

- Pasta de screenshots: `docs/auditoria-app/img-ui/` (122 JPEG: `pt|es` × `home, matches, jobs, applications, profile, cv, cv-check, academy, calculator, finance, billing, settings` × `1440, 1024, 768, 375`; `*-dark` pt 1440/375; `pt-drawer-mobile-375-dark.jpg`).
- Métricas automáticas: `img-ui/metrics.json` (por página/largura/língua/tema: overflow horizontal da página, elementos fora do viewport, texto cortado, alvos < 36 px). Resultado global: **0 páginas com scroll horizontal** nas 120 combinações; os cortes e alvos pequenos relevantes estão em §4. Reproduzível com Playwright (login com conta de teste, `fullPage` + `evaluate` de `scrollWidth`/`getBoundingClientRect`).
- Ficheiros-chave: `src/components/app/app-shell.tsx`, `card-shell.tsx`, `kpi-tile.tsx`, `weekly-match.tsx`, `jobs-feed.tsx`, `applications-board.tsx`, `finance-board.tsx`, `money.tsx`, `mini-calendar.tsx`, `calculator.tsx`, `settings-form.tsx`, `src/app/(app)/[locale]/app/(shell)/page.tsx`, `billing/page.tsx`, `APP_DESIGN_SYSTEM.md` §3 (shell).

---

## 8. Correções aplicadas (2026-11-11, local; zip `hiring-deploy-2026-11-11-sec.zip`)

Verificado no build de produção local a 1440, 1024, 820 e 375 px (pt); 631 testes passam.

| Ref | Estado | O que mudou |
|---|---|---|
| L-01 / S6 | Feito ✓ | 768–1023 px: sidebar em ícones (48 px) por defeito; a escolha do utilizador vale para essa faixa (`app-shell.tsx`, `useSyncExternalStore`). |
| L-02 / S3 / S4 | Feito ✓ | Plano e Definições saem da lista (ficam no menu do avatar e no ⌘K); fade no fundo do `SidebarContent`; texto do cartão em 2 linhas no máximo. |
| S1 / S11 | Feito | Grupo "O teu CV" (sem "Perfil" repetido); ordem Market Match → Candidaturas → Vagas. |
| S10 | Feito ✓ | Tab bar com "Match" traduzido; "Dinheiro" abre a Calculadora no plano grátis. |
| L-03 / L-04 | Feito ✓ | Market Match lado a lado só ≥ 1280; pill de elegibilidade debaixo do título; blocos do detalhe em 2 colunas só em `2xl`; subtítulo sem repetir a empresa; check falhado sem riscado; separador vazio com mensagem. |
| L-05 | Feito | Utilitário `fade-x` em Vagas, Perfil (tabs) e Calculadora. |
| L-06 / L-09 | Feito ✓ | Tabela de candidaturas só ≥ 1280 (lista agrupada abaixo); pesquisa a toda a largura em mobile; Quadro por defeito ≥ 1280 sem preferência guardada. |
| L-07 / L-16 | Feito | Mês sem "De", numa linha; filtros do calendário com `flex-wrap`. |
| L-08 / L-15 / L-22 / L-23 | Feito ✓ | Finanças: coluna direita só ≥ 1280; gráfico de 12 meses passa para a esquerda, com meses por extenso e sem meses vazios à esquerda; banner "Pendente" removido; rodapé do câmbio sem "· ·"; saldos `auto-fit`. |
| L-10 / L-20 | Feito | Simulações com `px-5` e empilhadas em mobile; resultado da tarifa antes dos campos em mobile. |
| L-11 / L-13 | Feito | `CardShell`: título e subtítulo com `line-clamp-2`. |
| L-12 | Parcial | Plano alinhado à esquerda `max-w-3xl` (igual a Definições). Sem `PageContainer` partilhado. |
| L-14 | Feito ✓ | KPI numa só grelha de 6 (1/2/3 colunas), sem órfãos. |
| L-17 | Feito | Funil: rótulo com espaço mínimo; mini-barra só em `2xl`. |
| L-18 | Feito ✓ | Em telemóvel (`pointer: coarse`, < 768) tabs e botões ≥ 44 px; avatar e tema 44 px. |
| L-19 | Feito | Linha de movimento em 3 colunas no mobile (o apagar não cai para baixo). |
| L-21 | Feito | Academy fora do menu enquanto fechada; página com título e `h1`. |
| §5.5 | Feito ✓ | Botão Ganho e toggles das Definições em índigo. |
| §5.1 / §5.6 | Parcial | `rounded-[10px]`/`rounded-md` → `rounded-lg` nos sítios tocados; `text-[26px]`/`text-[13px]`/`text-[11px]` normalizados nos sítios tocados. `LockedPreview` com `shadow-sm`. |
| §3.7 | Feito | `FileDrop` traduzido (CV check, Perfil, Onboarding) em vez do "Choose File". |
| §3.12 | Feito | "Guardar" dentro de cada cartão das Definições; e-mail desativado legível. |
| Por fazer | — | `PageHeader`/`PageContainer`/`Segmented`/`NativeSelect`/`KpiStrip` como biblioteca; KPI compactos; Candidaturas "Próximo passo"; menu `⋯` em Finanças/Market Match; calculadora sticky em desktop; checklist do Perfil; testes visuais Playwright. |
