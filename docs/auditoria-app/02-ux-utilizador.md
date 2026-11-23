# Auditoria da app SOJI (/pt/app) — UX designer + utilizador

Data: 2026-11-11 · Papel: utilizador novo (A) e UX designer sénior (B) · Sem alterações a código, sem deploy.

## Âmbito e método (ler primeiro)

- **Produção não foi auditada visualmente.** `https://hiring.sojistudio.com/pt/app` devolve **404** (a app está desligada: `app_enabled` off). Por isso corri a app **localmente** (`localhost:3001`, BD local `soji_studio`), com uma conta de teste criada por mim (`ux-audit-test@example.test`, e-mails para `.mail-outbox`, nada enviado). Para isso pus `app_enabled=true` na **BD local** (linha em `AppSetting`); não toquei em código nem em `.env`.
- Percorri: login, registo, onboarding (5 passos), plano grátis (todas as páginas bloqueadas), início de trial (sem cartão), plano em trial, Início, Vagas, Market Match, Candidaturas, Perfil, CVs, CV check, Calculadora, Finanças, Academy, Definições. Desktop (1440×900), mobile (375×812), tema escuro e claro.
- **Limites:** BD local sem vagas nem Market Match entregue, por isso **não vi** os estados "com dados" (lista de vagas real, Market Match entregue, kanban com cartões, finanças preenchidas, resultado do CV check). Não testei fr/de/it/hi (só confirmei que redirecionam para a app em inglês). Não testei o ecrã de plano "trial terminado" (li o copy no código). Stripe não existe, por isso o ponto de subscrição é só o ecrã `/billing`.
- Lentes usadas: design-audit, bencium-controlled-ux-designer, impeccable (apenas como critério). **design-taste-frontend não foi usado para restilizar**; nada aqui propõe mudar emojis nem o índigo da marca. Nota: o design system da app decidiu *sem emojis na UI* e lucide; a regra do Pedro sobre emojis aplica-se ao site, e a app já cumpre o seu DS (só há emojis nas bandeiras de Finanças).
- Screenshots: `docs/auditoria-app/img/` (`d##` desktop, `m##` mobile). As imagens têm baixa resolução (a ferramenta devolve 800×500); servem de evidência de layout/copy, não de pixel-perfect.

---

## 1. Resumo executivo

**Veredicto: a app está bem construída por dentro e mal apresentada por fora.** O sistema visual é limpo e consistente (dark/light a funcionar, contraste ≥4.5:1 em tudo o que medi, bom mobile, bottom bar, estados vazios com texto útil). O problema é de **proposta de valor e primeira impressão**, não de acabamento.

Os 7 problemas que mais custam conversão/confiança, por ordem:

1. **Não existe um sítio onde a app explique o que é e porque vale 19 €/mês.** A primeira coisa que um visitante vê em `/pt/app` é um formulário de login. A única "página de venda" é `/billing`, que só se vê depois de criar conta, e mostra o preço em letra pequena no fim. (A página pública `/pro` ainda está pendente, APP-110.)
2. **O paywall aparece antes de qualquer valor.** Se o utilizador carrega "Começar sem CV" no onboarding, salta do passo 1 para o passo 3 e bate num muro "O resto faz parte do SOJI Pro" (D04). Ao fim de 30 segundos já lhe pediram para "experimentar" algo que ainda não percebeu.
3. **Jargão não explicado:** "Market Match", "matches externos", "Pro", "elegibilidade", "RLHF", "Pay Index". O produto-estrela (Market Match) nunca é definido em linguagem de candidato.
4. **A promessa vende 6 coisas, mas hoje entrega 3 e uma está vazia:** a Academy é um stub ("Esta página está a ser feita") e é um dos 6 pontos do pitch; as vagas "da SOJI" já existem de graça no site público; o Market Match só chega à segunda-feira, por isso nos primeiros dias o utilizador vê ecrãs vazios.
5. **O fim do trial é um beco sem saída:** "Escolher plano" leva a "Os pagamentos abrem em breve". Para a auditoria é esperado (Stripe off), mas o copy actual não dá data, nem alternativa, nem garantia de preço.
6. **Quase nenhuma prova social ou garantia:** zero testemunhos, zero exemplo real de Market Match, zero política de cancelamento/reembolso/IVA visível, zero "o que é feito de forma automática vs por pessoas". Os previews bloqueados usam dados "Exemplo · …" desfocados e ilegíveis.
7. **Onboarding frágil:** não retoma onde ficou, o passo de CV (o mais valioso) é fácil de saltar, e o "payoff" do passo 5 pode ser "Nenhuma vaga aberta serve o teu perfil" (D22), o pior fim possível para um funil.

O que está bem e deve ser protegido: tema claro/escuro sem falhas, tipografia e hierarquia dos cartões, calculadora (valor imediato, grátis, com aviso fiscal honesto), CV check com "o resultado não fica guardado" (confiança), mensagens de estado vazio com CTA, página Plano honesta sobre "pagamentos abrem em breve", Definições com exportar/apagar conta.

---

## 2. Papel A — o utilizador (primeira pessoa)

Perfil: Joana, 34 anos, Porto, ex-tradutora, quer trabalhar remoto para plataformas de IA/avaliação de respostas. Não é técnica. Chega por um link do blog da SOJI.

**Passo 1 — chego a /pt/app.**
"Vejo um ecrã preto com 'Entrar na SOJI — Uma só conta para a app e para a Academy'. *Que app? Que Academy?* Não há nada que me diga o que isto faz. Se não viesse com curiosidade, fechava." (D01)

**Passo 2 — clico 'Cria uma'.**
"O texto diz: 'Grátis: CV check e calculadora de freelance. O Pro junta o Market Match semanal, o painel de candidaturas e a Academy.' Percebi que há um plano grátis e um 'Pro'. *Market Match* não sei o que é. Pedem-me nome, e-mail, password e aceitar termos. É razoável." (D02) "Recebi (ou deveria receber) um e-mail a dizer 'confirma para terminares a criação da conta', mas eu já estou dentro da app. Confuso: então a conta já existe ou não?"

**Passo 3 — onboarding, passo 1/5: 'Começa pelo teu CV'.**
"Gosto: promete preencher o perfil por mim e diz que confirmo depois. Tenho o CV no telemóvel, no Drive… e não sei se o posso carregar daqui. Hesito: *o que fazem com o meu CV?* Não vejo nenhuma frase sobre privacidade aqui. Carrego em 'Começar sem CV' (é um link pequeno, quase escondido)." (D03)

**Passo 4 — fico no passo 3/5 com um cadeado.**
"Saltou do passo 1 para o 3. E agora diz 'O resto faz parte do SOJI Pro… Experimenta 7 dias grátis'. Ainda nem sei o que é o Pro e já me estão a vender. Carrego em 'Agora não' e demora uns segundos até algo acontecer; fico a pensar se bloqueou." (D04) **Ponto em que muita gente desiste.**

**Passo 5 — Início (plano grátis).**
"Dois cartões úteis (CV check, Calculadora). Por baixo, três cartões borrados com uma caixa a dizer 'A tua procura num só sítio'. A barra lateral tem **seis cadeados**: Market Match, Vagas, Candidaturas, CVs, Academy, Finanças. Sinto que a app é quase toda para pagar, e o que é grátis é pouco. Mas os cadeados também me dizem o que existe, o que é bom." (D05)

**Passo 6 — clico em Market Match.**
"'As tuas melhores vagas todas as segundas. 10 vagas novas para o teu perfil, CV ajustado e mensagem de candidatura para as 3 primeiras, e as skills a trabalhar.' Isto sim é uma promessa clara e valiosa. *Mas* o fundo está borrado com 'Exemplo · AI trainer, 94, Podes candidatar-te'. Quero ver um exemplo **a sério**, legível, para saber se vale a pena." (D06)

**Passo 7 — vou ver o preço.**
"'Sem cartão. Depois 19 €/mês.' Bom. Na página Plano aparece a lista do que desbloqueio. O preço (19 €/mês ou 190 €/ano) está numa linha minúscula no fim. Não vejo: posso cancelar quando quiser? Há IVA? E se não gostar? Quanto poupo no anual?" (D07)

**Passo 8 — experimento a semana grátis.**
"Carreguei em 'Começar a semana grátis' e fui parar ao Início, sem terminar o que saltei no onboarding. Os cartões mostram '–' e '0'. 'Matches externos novos: –'. *Externos a quê?* 'Completa o perfil para veres as vagas que te servem.' OK, vou ao Perfil: uma página com 7 separadores e dois campos vazios (Título, Resumo). Trabalho: preciso de saber o que escrever. Há um exemplo ('Avaliadora de respostas de IA · Português e Inglês') que ajuda." (D16, D23)

**Passo 9 — Market Match.**
"'O teu primeiro Market Match semanal vem a caminho. Chega à segunda às 08:00 (Lisboa).' Hoje é quarta-feira. Então durante 5 dos meus 7 dias grátis só tenho um ecrã vazio e uma promessa. Se eu não voltar à segunda-feira, o trial passa em branco." (D18)

**Passo 10 — telemóvel.**
"No telemóvel o Início tem três cartões gigantes com '0', '–', '0' antes de qualquer coisa útil. O 'Faltam 7 dias' do período grátis só aparece se abrir o menu 'Mais' e fazer scroll; Plano e Definições estão escondidos no fim dessa lista, por baixo do cartão do trial." (M01, M02)

**Passo 11 — fim da semana (previsto).**
"Carrego em 'Escolher plano' e leio 'Os pagamentos abrem em breve. Enviamos-te um e-mail assim que puderes subscrever.' Para mim, que já usei a semana, é frustrante: o meu trial acaba e eu não consigo pagar." (M03)

**O que me faria desistir:** (1) o ecrã de login sem explicação; (2) o muro no onboarding; (3) não saber o que é "Market Match"; (4) esperar até segunda-feira para ver valor; (5) não encontrar um exemplo real do que vou receber; (6) a Academy ser uma página em construção que consta do pitch.

**O que me convenceria:** ver um Market Match de exemplo completo (vaga + CV ajustado + mensagem); uma frase simples sobre quem faz o quê (automático ou pessoa); saber que posso cancelar com um clique; ver 2 ou 3 resultados reais (nº de vagas verificadas, de candidatos…); a calculadora e o CV check serem realmente úteis (são, e são o melhor gancho).

---

## 3. Papel B — problemas de UX por ecrã

Severidade: **Crítica** (bloqueia/destrói confiança ou conversão) · **Alta** · **Média** · **Baixa**.

### 3.0 Transversal

| # | Sev. | Problema | Evidência | Correção recomendada |
|---|---|---|---|---|
| T1 | Crítica | Sem proposta de valor fora do paywall. `/pt/app` = login. Nenhum ecrã explica o que é a app, para quem é e porque custa 19 €. | D01, D02; prod: 404 | Fazer `/pro` (APP-110) a página de entrada e apontar todo o tráfego do site para lá. Ver copy em §4.1. Enquanto não existir, o `/pt/app/login` deve ter 3 linhas de pitch ao lado do formulário (desktop) / acima (mobile). |
| T2 | Alta | Jargão não definido: Market Match, Pro, "matches externos", elegibilidade, Pay Index, RLHF. | D06, D16, D20 | Definir na primeira ocorrência ("Market Match = todas as segundas recebes as 10 melhores vagas para ti, com CV e mensagem prontos"), pôr tooltip `ⓘ` (o DS já tem `InfoPopover`) e um glossário curto na página Plano. Renomear o cartão "Matches externos novos" para "Vagas de outras plataformas para ti". |
| T3 | Alta | Nomenclatura do plano inconsistente: "SOJI Pro", "Período grátis" (pill), "semana grátis" (Plano), "7 dias grátis" (CTAs), "plano grátis". O utilizador não sabe se "Pro" é o plano pago ou o trial. | D05, D07, M03 | Um só vocabulário: plano **Grátis** / **SOJI Pro** (pago) / **Teste de 7 dias** (trial). CTA único: "Experimentar 7 dias grátis". |
| T4 | Alta | Navegação: 6 de 14 itens bloqueados no plano grátis; Plano e Definições escondidos no fundo da barra (cortados atrás do cartão do trial a 1440×900; em mobile só com scroll no menu "Mais"). | D05, D16, M02 | Reduzir a barra (secção "Conta" fixa no topo do avatar menu), tirar o cadeado de ao lado do texto e usar apenas o selo "Pro" pequeno; garantir `padding-bottom` ao scroller para o cartão não tapar itens. |
| T5 | Média | Toque: botões de topo (🔔, tema, avatar) 36×36 px, botões de acção 36 px, setas de calendário 32 px, dias do calendário 41×36. Abaixo dos 44 px recomendados para toque (cumpre o mínimo WCAG 2.2 AA de 24 px). | medição JS em 375 px | Alvos ≥44×44 px em mobile (apenas `@media (pointer: coarse)`), ou `min-h-11` nos botões de acção primária. |
| T6 | Média | Sem "skip to content"; só 1 `h1` por página (bom); `lang` correcto (bom). | medição JS | Adicionar link "Saltar para o conteúdo" no AppShell. |
| T7 | Média | Língua: a app existe só em EN/PT/ES; fr/de/it/hi são redirecionados para a app em inglês sem aviso. O site tem 7 línguas e a app promete-se em "português" como pt-PT ("Subscrever", "tens"), enquanto parte do público remoto é brasileiro. | `curl`: `/fr/app` → 307 `/app`; D07 | Ao redirecionar mostrar um aviso "A app ainda não está em francês. A continuar em inglês." Decidir pt-PT vs pt-BR e dizê-lo no pitch. |
| T8 | Baixa | Capitalização no calendário: "Novembro De 2026" (devia ser "novembro de 2026"). Iniciais dos dias "S T Q Q S S D" repetem Q/S e dificultam. | D16, D25 | Usar `Intl.DateTimeFormat` sem capitalizar "De"; abreviar dias "seg ter qua qui sex sáb dom". |
| T9 | Baixa | Dev-only: o badge "N" do Next sobrepõe o cartão do plano no canto inferior-esquerdo (aparece em todos os ecrãs). Em produção não existe. | todos | Ignorar. Só confirmar em produção que nada fica sob esse canto. |

### 3.1 Login / registo (D01, D02)

| # | Sev. | Problema | Correção |
|---|---|---|---|
| L1 | Alta | "Uma só conta para a app e para a Academy" assume que o visitante já sabe o que é a app e a Academy. | Substituir por: "Entra na SOJI — a tua procura de trabalho remoto num só sítio." e adicionar sob o botão "Cria uma conta grátis em 1 minuto." |
| L2 | Média | Registo sem a promessa principal. O subtítulo cita "Market Match" sem o definir. | "Grátis: verificar o teu CV e calcular a tarifa certa. Com o SOJI Pro, por 19 €/mês, recebes todas as segundas as 10 melhores vagas para ti, com CV e mensagem prontos. 7 dias grátis, sem cartão." |
| L3 | Média | Sem login social (Google). Para um candidato não técnico, escrever uma password de 10+ caracteres é fricção. (Fora do âmbito "sem criar contas", só se nota a ausência.) | Avaliar "Entrar com Google" ou link mágico por e-mail. |
| L4 | Média | A conta entra na app **sem confirmar o e-mail**, mas o e-mail diz "Confirma o teu e-mail para terminares a criação da conta". Mensagem contraditória; sem banner na app. Se o e-mail estiver errado, as notificações (Market Match, lembretes) nunca chegam. | Mostrar banner persistente "Confirma o teu e-mail para receberes o Market Match" até confirmar, e mudar o e-mail para "Confirma o teu e-mail para receberes as nossas mensagens". |
| L5 | Baixa | Password com mínimo 10 caracteres explicado só abaixo do campo; sem mostrar/ocultar visível nas capturas. | Botão "mostrar password" e regra visível durante a escrita. |

### 3.2 Onboarding (D03, D04, D20–D22, M06)

| # | Sev. | Problema | Correção |
|---|---|---|---|
| O1 | **Crítica** | Ao "Começar sem CV" salta para o passo 3 e o utilizador encontra o muro Pro **antes** de ver qualquer valor, sem ter percebido o que é o Pro. O passo 2 ("Confirma os dados") some, o indicador diz "Passo 3 de 5" sem o utilizador ter feito os passos 1–2. | Nunca mostrar o muro no onboarding. Quem salta o CV vai para o passo "O que procuras?" com o plano grátis a ver o seu progresso. Mostrar a oferta de trial **depois** do passo 5, no payoff, quando já viu vagas. |
| O2 | Alta | O CV é o gesto de maior valor e o de maior atrito ("não sei o que fazem ao meu CV"). | Por baixo do botão: "O teu CV só serve para preencher o perfil. Não o partilhamos com empresas. Podes apagá-lo quando quiseres." + link "Ver como tratamos os teus dados". Acrescentar "Importar do LinkedIn" mais tarde. |
| O3 | Alta | "Começar sem CV" é um link pequeno e fraco; as alternativas não são visíveis. | Botão secundário (outline) "Preencho à mão (3 minutos)". |
| O4 | Alta | O onboarding **não retoma**: voltar a `/onboarding` recomeça no passo 1, apesar de já ter respondido; também não está ligado a partir do Início (só há "Completa o perfil…"). | Guardar o passo e retomar; no Início, mostrar "Faltam 2 passos para o teu primeiro Market Match" com barra de progresso. |
| O5 | Média | Passo 3: 13 chips (Anotação e etiquetagem, "RLHF: ranking e avaliação", "Especialista (código, matemática…)", etc.) + "Área profissional" + "Tarifa mínima por hora (USD)" + "Horas por semana". Mistura "tipos de trabalho" (chips) com "área" (select) sem explicar a diferença. USD para quem está em Portugal. Nenhum campo mostra valores típicos. | Passo 3a: só os chips, em linguagem normal ("Avaliar respostas de IA", "Traduzir e rever textos"), explicar RLHF numa linha. Passo 3b opcional: tarifa, com sugestão do **Pay Index** ("a maioria destas vagas paga 15–25 $/h") e moeda do utilizador. |
| O6 | Média | Passo 4: "Onde podes trabalhar?" só mostra um select e "Adicionar língua"; não explica porque é preciso (o país decide a elegibilidade). Há a frase de apoio, mas está sob o título num cinzento fraco. | Pôr o motivo em destaque: "Algumas empresas só contratam em certos países. Dizemos-te logo se podes candidatar-te." |
| O7 | Alta | Passo 5 pode terminar em "Nenhuma vaga aberta serve o teu perfil neste momento. Voltamos a ver todos os dias." Uma parede vazia no fim do funil. | Se não houver correspondências: mostrar as 3 vagas mais próximas com o motivo ("falta-te inglês C1"), ou o próximo Market Match + um exemplo e dois links de valor imediato (CV check, Calculadora). |
| O8 | Baixa | O botão "Agora não" do muro demora alguns segundos a responder em dev (compilação); em produção validar com `useTransition` e estado "a carregar". | Estado de carregamento no botão. |

### 3.3 Início (D05, D16, D25, M01)

| # | Sev. | Problema | Correção |
|---|---|---|---|
| H1 | Alta | Para um utilizador novo, 6 dos 9 cartões mostram "–" ou "0". O ecrã de abertura é um quadro de bordo vazio. Em mobile ocupa 3 ecrãs de cartões antes de qualquer acção. | Para contas com perfil <50%: substituir o painel por **um único cartão "Próximos passos"** (1. Carrega o CV → 2. Confirma as funções → 3. Recebes o primeiro Market Match na segunda). Só mostrar KPIs quando houver dados. |
| H2 | Alta | "Matches externos novos" não se percebe. | Ver T2. |
| H3 | Média | Em plano grátis, três cartões bloqueados desfocados com um cartão central a sobrepor. O desfoque esconde precisamente o que se quer mostrar. | Mostrar um exemplo **legível** (não desfocado), com um selo "Exemplo", e um CTA ao lado. |
| H4 | Média | Mobile: o estado do trial ("Faltam 7 dias") só se vê no menu "Mais". | Barra fina no topo do Início em mobile: "Teste grátis · faltam 7 dias · Escolher plano". |
| H5 | Baixa | Saudação "Olá, Teste" usa o primeiro nome (bom). A frase "é aqui que está a tua procura" é genérica. | "Hoje: 0 vagas novas para ti. Carrega o CV para melhores resultados." (frase útil, não decorativa) |

### 3.4 Plano / subscrição (D07, M03)

| # | Sev. | Problema | Correção |
|---|---|---|---|
| B1 | **Crítica** | A única "página de preços" não vende: preço em `text-xs` no fim (19 €/mês ou 190 €/ano), sem comparação de planos, sem equivalente mensal do anual (≈15,8 €), sem a lista do que o plano grátis já inclui, sem FAQ. | Estrutura em §4.2 (tabela Grátis vs Pro, anual com "poupas 38 €", FAQ). |
| B2 | Alta | Sem garantias: cancelamento, reembolso, IVA incluído?, o que acontece aos dados, o que é feito por IA e o que é verificado por pessoas. O copy em EN diz "hand-checked automation" e em PT "com verificação", e o spec diz "sem revisão humana". Risco de promessa inconsistente. | Um parágrafo único e verdadeiro: "O Market Match é preparado automaticamente com IA e as vagas são verificadas por regras (link activo, país, pagamento). Pode haver erros, por isso mostramos sempre a fonte." Alinhar EN/PT/ES. |
| B3 | Alta | Em trial, "Escolher plano" → "Os pagamentos abrem em breve". Sem data, sem opção de reservar o preço, sem alternativa. | Enquanto o Stripe não estiver ligado, **não** oferecer o trial (ou dizer na criação da conta "Estamos em acesso antecipado: a semana grátis é completa e, quando terminar, deixamos-te subscrever a 19 €/mês; preço mantido para quem entrou agora"). |
| B4 | Média | Trial sem lembrete visível do que se ganha: a página Plano em trial só tem a contagem e a frase "dados ficam só para leitura". Perdeu-se a lista de benefícios. | Mostrar "Já usaste: 2 CVs, 3 candidaturas, 1 Market Match" (uso concreto) + CTA. |
| B5 | Média | "A tua semana grátis" mas o plano grátis também se chama "Grátis": quem acabou o teste fica "Grátis" ou "só leitura"? | Definir uma máquina de estados simples e mostrá-la: Grátis → Teste (7 d) → Pro ou volta a Grátis (dados só de leitura). |
| B6 | Média | A seat cap (50 vagas) e a lista de espera só aparecem quando está cheio. A escassez é uma prova social útil se for real. | "Faltam 12 lugares neste mês" só se for verdade e se o cap for mesmo 50. |

### 3.5 Market Match (D06, D18)

| # | Sev. | Problema | Correção |
|---|---|---|---|
| M1 | Alta | Pitch bom ("10 vagas… CV ajustado… skills a trabalhar") mas com previews desfocados "Exemplo · AI trainer · 94". Nenhum exemplo real. | Página pública `/pro` com 1 Market Match de exemplo **completo e legível** (anonimizado). |
| M2 | Alta | Trial = 7 dias, entrega às segundas. Quem começa na terça tem **um** Market Match; quem começa na segunda às 09:00 também só um, na semana seguinte. O valor chega tarde. | Gerar um **Market Match imediato** ao completar o perfil (mesmo que reduzido: 3–5 vagas), ou alongar o trial até incluir 2 segundas-feiras. |
| M3 | Média | Estado vazio "O teu primeiro Market Match semanal vem a caminho. Chega à segunda às 08:00 (Lisboa)." É honesto mas passivo. | Acrescentar contagem ("em 5 dias"), botão "Melhorar o perfil para melhores resultados" e "Ver vagas agora". |
| M4 | Média | "10 vagas novas todas as segundas" é uma promessa quantitativa. Se numa semana houver menos de 10 verificadas, a expectativa falha. | "Até 10 vagas… e dizemos-te quando há menos." |

### 3.6 Vagas / Candidaturas / CVs (D08, D09, D17, D19, D24)

| # | Sev. | Problema | Correção |
|---|---|---|---|
| V1 | Alta | As vagas da SOJI são públicas no site; atrás do cadeado fica só o filtro por perfil e elegibilidade. O utilizador pode sentir que o pagam duas vezes. | Dizê-lo: "As vagas continuam abertas no site. Com o Pro, filtramos as que servem a ti e dizemos-te se podes candidatar-te." |
| V2 | Média | Vagas sem funções-alvo: "O teu perfil ainda não tem funções alvo." (empty state correcto) mas o CTA "Completar o perfil" leva ao Perfil com 7 separadores, sem guia. | Levar ao passo certo do onboarding (3: O que procuras?). |
| V3 | Média | Candidaturas: boa mensagem ("carrega em 'Candidatei-me' numa vaga"). Mas o botão aparece em 2 sítios (cabeçalho e centro) com estilos diferentes. | Manter só o primário e explicar a vantagem: "Lembrete aos 7 dias sem resposta". |
| V4 | Média | CVs: "Nova versão a partir do perfil" depende do perfil, que está 0%. Quem não tem perfil não consegue criar CV. | Se o perfil <30%: botão "Primeiro completa o perfil" com progresso, ou permitir "importar CV". |
| V5 | Baixa | Dois botões "+ Candidatura" no Início e no cabeçalho. | Um só. |

### 3.7 Perfil (D10, D23, M04)

| # | Sev. | Problema | Correção |
|---|---|---|---|
| P1 | Alta | Em plano grátis o perfil mostra **0%** e só deixa editar país e línguas ("O perfil completo faz parte do SOJI Pro"). O anel 0% é frustrante porque o utilizador não consegue subi-lo. A aba abre em "Elegibilidade" mas a lista de abas mostra "Dados" primeiro. | Esconder o anel no plano grátis ou mostrar "Perfil básico". Abrir na primeira aba editável. |
| P2 | Alta | 7 separadores para um formulário que podia ser guiado. Em mobile, os separadores ficam cortados ("Skills e cert…"). | Perfil em secções numa só página, com âncoras e guardar automático; ou assistente por passos. |
| P3 | Média | Campos sem ajuda: "Autorização de trabalho" mostra rótulo sem controlo visível; "Formas de receber pagamentos" aparecem desactivadas/cinza (D10). | Texto de ajuda e estados claros; verificar que o controlo existe. |
| P4 | Baixa | Select de país: lista alfabética de 190+ países sem pesquisa. | Combobox com pesquisa e país sugerido pelo fuso. |

### 3.8 CV check (D11)

Bom ecrã: promessa clara ("regras do formato, estrutura, contactos, impacto e língua"), limite visível ("Restam 3 de 3"), e confiança ("O resultado não fica guardado"). Melhorias:
| # | Sev. | Problema | Correção |
|---|---|---|---|
| C1 | Média | Sem exemplo do que se recebe. | Imagem/mini-relatório de exemplo ao lado do upload. |
| C2 | Média | "Choose File / No file chosen" é o controlo do browser em inglês dentro de uma app em português. | Zona de arrastar e largar traduzida: "Arrasta o teu CV ou escolhe um ficheiro (PDF ou Word, até 5 MB)". |
| C3 | Baixa | O contador de 3 verificações é pill cinzenta pouco visível. | Realçar ao esgotar: "Usaste as 3 deste mês. Renova a 1 de dezembro, ou com o Pro é sem limite." (só se verdade). |

### 3.9 Calculadora (D12, M05)

Melhor ecrã da app: valor imediato, sem conta paga, aviso fiscal honesto. Melhorias:
| # | Sev. | Problema | Correção |
|---|---|---|---|
| K1 | Média | Painel "Pay Index" diz "Ainda não há vagas suficientes com pagamento indicado." (com dados reais pode não acontecer, mas é um estado frágil). | Esconder o cartão se não houver dados, ou mostrar o último valor conhecido com data. |
| K2 | Baixa | Separador de milhares inconsistente (`37 664,60 €` vs `1129,94 €`, comportamento pt-PT do `Intl`, mas visualmente irregular em coluna). | Forçar `useGrouping: "always"`. |
| K3 | Baixa | "Moeda e taxas", "Comparar vagas" estão em separadores cortados em mobile. | Scroll horizontal com indicador, ou segmented control. |
| K4 | Média | Em mobile, o item da barra inferior "Dinheiro" leva a **Finanças** (bloqueada para o grátis), não à Calculadora (grátis). | Para plano grátis, "Dinheiro" deve abrir a Calculadora. |

### 3.10 Finanças (D14)

| # | Sev. | Problema | Correção |
|---|---|---|---|
| F1 | Média | Pré-visualização bloqueada mostra "USD · Example" em inglês numa app em português. | Traduzir "Exemplo". |
| F2 | Média | Valor para o utilizador pouco claro: "ganhos por plataforma e moeda, €/hora real, despesas e meta mensal" sem imagem. | Um gráfico de exemplo legível e uma frase sobre o benefício ("sabe quanto ganhas realmente por hora, depois de taxas"). |
| F3 | Baixa | Não vi com dados (não testado). | — |

### 3.11 Academy (D13)

| # | Sev. | Problema | Correção |
|---|---|---|---|
| A1 | **Alta** | A Academy faz parte do pitch ("Curso da SOJI Academy" na lista do Plano) mas, quando está desligada, a página é "Esta página está a ser feita." Isso é pior do que não estar no menu e destrói a confiança. | Esconder o item do menu e da lista enquanto `academy` estiver desligada, ou pôr "Em breve — entra na lista" com data. Não vender o que não existe. |

### 3.12 Definições (D15)

| # | Sev. | Problema | Correção |
|---|---|---|---|
| S1 | Média | Interruptores "Lembretes de candidaturas" e "Market Match semanal por e-mail" estão **ligados** para quem está no plano grátis (não tem essas funções). Sensação de spam futuro. | Estado inicial coerente com o plano; ligar ao activar o trial. |
| S2 | Média | Fuso horário é a lista crua IANA ("America/Sao Paulo", ~400 entradas, em inglês). | Combobox com pesquisa, nomes de cidade traduzidos ("Lisboa (WET)"), com valor sugerido pelo browser. |
| S3 | Baixa | "Apagar conta" explica bem (bom). Falta aviso de que apaga também o trial e que não repõe a semana grátis. | Acrescentar. |

### 3.13 Confiança e prova social (transversal)

| # | Sev. | Problema | Correção |
|---|---|---|---|
| R1 | Alta | Zero prova social em toda a app. Nenhum número, citação ou caso. | Quando houver dados reais: "N vagas verificadas esta semana", "X% de vagas com país indicado", 3 testemunhos curtos (com consentimento). Nunca inventar. |
| R2 | Alta | Pessoas pagam por resultado (emprego). A app não diz o que **não** garante. | "Não garantimos emprego. Garantimos que cada vaga tem link activo e te dizemos se podes candidatar-te." |
| R3 | Média | Sem informação visível sobre quem está por trás (SOJI, Pedro), suporte, e-mail de contacto dentro da app. | Rodapé em Definições: "Dúvidas? info@sojistudio.com". |

### 3.14 Acessibilidade e consistência visual (resumo)

- Contraste: nenhum texto abaixo de 4.5:1 detetado nos modos escuro e claro (verificação automática no Início). Bom.
- Foco: não validei a navegação completa por teclado; tabs, ⌘K e sidebar são componentes shadcn (base sólida). A verificar manualmente antes do lançamento.
- Alvos de toque: ver T5. Skip link: ver T6.
- Consistência com o site: a app segue o DS próprio (cinzentos shadcn + índigo), diferente do site público (mais colorido, com emojis). Para quem vem do blog, a transição de "site com emojis" para "app monocromática" é marcada mas aceitável; a marca (índigo, "S") liga as duas. Não recomendo restilizar.

---

## 4. O que falta face à necessidade do utilizador

### 4.1 Uma página de entrada que vende (APP-110 `/pro`)

Proposta de estrutura e copy (pt-PT), para aprovação:

> **Título:** Todas as segundas, as melhores vagas remotas para ti, com o CV e a mensagem já ajustados.
> **Sub:** Para quem procura trabalho remoto em IA, tradução, escrita ou apoio ao cliente e está cansado de ver centenas de anúncios sem saber se pode candidatar-se.
> **3 provas:** "Cada vaga tem link activo e país verificado" · "Dizemos-te se podes candidatar-te antes de gastares tempo" · "CV ajustado e mensagem prontos para as 3 melhores".
> **Como funciona (3 passos):** 1. Carregas o CV. 2. Dizes o que procuras. 3. Na segunda às 08:00 recebes o teu Market Match.
> **Exemplo real** (legível) de um Market Match.
> **Preço:** Grátis: CV check + calculadora. Pro: 19 €/mês (ou 190 €/ano, 2 meses grátis). 7 dias grátis, sem cartão. Cancelas quando quiseres.
> **FAQ:** O que é Market Match? É feito por pessoas ou por IA? E se não encontrar vagas? Posso cancelar? Há IVA? O que acontece aos meus dados?

### 4.2 Página Plano que converta

Tabela **Grátis vs Pro** (o que cada um inclui), preço mensal e anual com a poupança calculada, FAQ de 5 perguntas, e um bloco "Sem compromisso: cancelas num clique, os teus dados ficam guardados". Garantias visíveis acima da dobra.

### 4.3 Funcionalidades/conteúdos que o candidato espera e hoje não vê

1. **Um exemplo de Market Match** (conteúdo).
2. **Valor imediato no dia 1** (um mini Market Match ao terminar o onboarding).
3. **Explicação de "elegibilidade"**: o utilizador precisa de saber o que significa "Podes candidatar-te / Confirma primeiro / Não podes" e onde a SOJI viu isso (citação do anúncio, como o DS já prevê).
4. **Guia do utilizador**: "Primeiros 7 dias" (checklist), para o trial ter objectivo (ex.: "Dia 1: carregar CV; Dia 2: …; Segunda: Market Match").
5. **Notificações compreensíveis:** o sino existe (D05) mas não explica o que notifica.
6. **Garantias:** cancelamento, reembolso, IVA, privacidade do CV, quem vê os dados.
7. **Suporte:** contacto visível, tempo de resposta.
8. **Seleção de língua do perfil e do pitch** (pt-PT/pt-BR).
9. **Alternativa à password** (Google/link mágico).
10. **Pagamento:** quando o Stripe estiver ligado, mostrar o fluxo com 3 passos e o recibo; o "Escolher plano" tem de abrir o checkout, não um texto.

---

## 5. Roteiro priorizado

### Quick wins (≤1 dia cada, só copy/UI)

1. Tirar o muro do onboarding (O1) e mover a oferta para o fim do passo 5.
2. Unificar o vocabulário de planos (T3) e definir "Market Match" na primeira ocorrência, com tooltip (T2).
3. Esconder/rotular a Academy enquanto estiver desligada (A1). Remover "Curso da SOJI Academy" da lista do Plano.
4. Pôr o preço em destaque e a tabela Grátis vs Pro na página Plano; acrescentar FAQ de 5 linhas (B1/B2).
5. Alinhar o copy de "verificação" em EN/PT/ES com a realidade (B2). Verdade em primeiro lugar.
6. Login/registo com 3 linhas de pitch (L1/L2); corrigir o e-mail de confirmação (L4).
7. Traduzir "Example"/"Choose File" e capitalização do calendário (F1, C2, T8).
8. Alvos de toque ≥44 px em mobile e skip link (T5, T6).
9. Botão da barra inferior "Dinheiro" → Calculadora no plano grátis (K4).
10. Interruptores de e-mail coerentes com o plano (S1); fuso horário com pesquisa (S2).

### Projetos maiores (por ordem de impacto)

1. **Página pública `/pro`** (APP-110) com exemplo legível de Market Match, FAQ e garantias (T1, M1, §4.1). *Maior impacto de conversão.*
2. **Market Match imediato no dia 1** (ou trial de 2 segundas) (M2). Muda a percepção de valor do trial.
3. **Onboarding retomável e guiado** com CV importado e progresso no Início (O4, H1).
4. **Perfil redesenhado** como assistente (P2) com estado "perfil básico" para o grátis (P1).
5. **Prova social real**: números honestos e depois testemunhos (R1).
6. **Fluxo de subscrição** com Stripe, recibo e cancelamento visíveis, e política de preços do anual (B1–B3, §4.3.10).
7. **Login social / link mágico** (L3).
8. **Estratégia de língua:** pt-BR vs pt-PT, aviso nas línguas sem app (T7).
9. **Revisão de acessibilidade por teclado e leitor de ecrã** antes do lançamento (T6, §3.14).

### Para testar com utilizadores antes do lançamento

- 5 pessoas não técnicas: "O que achas que esta app faz?" (T1), "O que é o Market Match?" (T2), "Pagarias 19 €? Porquê/porque não?" (B1).
- Teste de 5 segundos no ecrã de login e na página `/pro`.
- Observar se alguém carrega CV real no passo 1 do onboarding (O2).

---

## Anexo — registo do que foi feito/estado deixado

- Conta de teste local: `ux-audit-test@example.test` (BD local `soji_studio`), com trial activo. `AppSetting.app_enabled = true` na BD local. Nenhuma alteração a código nem a produção. Se preferirem, repor `app_enabled` e apagar a conta de teste.
- Servidor de desenvolvimento em `localhost:3001` já estava ativo (outra sessão), reutilizei-o.
- Limitações descritas no início (estados com dados e línguas fr/de/it/hi por testar).

---

## Correções aplicadas (2026-11-11, local; zip `hiring-deploy-2026-11-11-sec.zip`)

| Ref | Estado | O que mudou |
|---|---|---|
| O1 | Feito | Sem muro a meio do onboarding: o plano grátis faz os passos 3–4 (preferências e elegibilidade passam a gravar-se no grátis); a oferta de 7 dias aparece no passo 5 ("O teu perfil está pronto"). |
| O2 / O3 | Feito | Frase de privacidade sob o CV; "Preencho à mão (3 minutos)" como botão. |
| T2 / M4 | Parcial | Market Match definido na lista do Plano, no registo e nos cartões bloqueados ("até 10 vagas… com CV ajustado e mensagem"). Sem tooltip ⓘ nem glossário. |
| T3 | Feito | Um só nome: "7 dias grátis" / "Experimentar 7 dias grátis" (pill, cartão, Plano, CTAs). |
| T4 / K4 / T5 / T6 | Feito | Plano e Definições no avatar; "Dinheiro" abre a Calculadora no grátis; alvos ≥ 44 px em telemóvel; skip link. |
| A1 | Feito | Academy fora do menu e da lista do Plano enquanto fechada. |
| B1 | Parcial | Preço em destaque no topo do cartão do Plano. Sem tabela Grátis vs Pro nem FAQ (esperam textos legais, APP-003). |
| B2 | Feito | Copy da lista de espera alinhado em EN/PT/ES: "preparado automaticamente, com cada vaga verificada por regras" (sai "hand-checked"). |
| L1 / L2 | Feito | Login e registo com pitch (o que é, preço, 7 dias sem cartão). |
| C2 / F1 / T8 | Feito | Seletor de ficheiro traduzido; "Exemplo" traduzido; "Novembro de 2026". |
| M3 | Feito | Market Match vazio com "Ver vagas" e "Melhorar o perfil". |
| V1 | Feito | Vagas bloqueadas explicam que continuam abertas no site e o que o Pro acrescenta. |
| S1 / S3 / R3 | Feito | Interruptores de lembretes/Market Match desligados e com "Disponível com o SOJI Pro" no grátis; aviso de que uma conta nova não volta a ter os 7 dias; contacto info@sojistudio.com nas Definições. |
| K2 | Feito | Milhares agrupados sempre ("1 129,94 €"). |
| Decisão do Pedro | — | Página `/pro` (APP-110), FAQ/garantias/IVA/reembolso (APP-003), trial antes do Stripe (B3), Market Match imediato no dia 1 (M2), prova social (R1), pt-PT vs pt-BR e aviso fr/de/it (T7). |
| Por fazer | — | L4 banner "confirma o e-mail" (só faz sentido com fornecedor de e-mail), O4 retomar o onboarding no Início, O5–O7, H1 "Próximos passos" para contas novas, P1–P4, S2 fuso com pesquisa, C1/C3, login social. |
