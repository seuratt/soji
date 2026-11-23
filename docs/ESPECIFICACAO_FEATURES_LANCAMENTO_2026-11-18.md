# Funcionalidades para o lançamento (2026-11-18)

Origem: CONSELHO_SOJI_APP_NOVAS_FEATURES_2026-11-18.md (Halbert, Brunson, Hormozi, Sutherland, Sharp) + 4 polls do Pedro em 18/11.
Objetivo do Pedro: tudo construído e pronto a usar no lançamento, mesmo o que depende de pagamentos (fica desligado por interruptor até os pagamentos estarem ligados).

## Regras comuns
- Nada inventado: taxas, prazos e factos de plataformas com fonte e data de verificação; sem fonte não se publica.
- Nunca dizer "é seguro" / "garantido". Impostos: "estimativa, não é aconselhamento fiscal".
- Cada funcionalidade nova tem interruptor (OFF por defeito) quando depende de pagamentos, de tokens externos ou de utilizadores.
- Línguas: ferramentas públicas nas 7 línguas do site; dentro da app EN/PT/ES (como o resto da app).

## Fase 1 · Alcance
1. **Verificador de propostas suspeitas** (público `/scam-check` + na app). Colar texto (mensagem, e-mail, anúncio). Regras sem IA → lista de sinais de alerta com explicação e fonte. Nunca diz "seguro"; diz "não encontrámos estes sinais" + o que verificar sempre. Nada guardado.
2. **Alertas por Telegram:** bot pessoal. A pessoa liga a conta (subscritor dos alertas ou conta da app) com um código; recebe as vagas novas com os mesmos filtros dos alertas por e-mail. Precisa do token do bot (@BotFather) → interruptor OFF até haver token. WhatsApp fica para depois.
3. **Estado das plataformas (piloto fechado):** só na app, Outlier, Mercor e micro1. Perguntas fechadas semanais ("tiveste tarefas esta semana?", "o último pagamento chegou a horas?"). Resultado só com 5+ respostas na semana, nunca nomes, sem texto livre. Interruptor OFF.

## Fase 2 · Pronto para quando os pagamentos estiverem ligados
4. **Cofre de impostos:** sugestão da calculadora do país (a pessoa confirma ou muda). Até 3 perfis guardados (nome + linhas em %, ex. IRS, Segurança Social, IVA), 1 ativo. Cada pagamento mostra quanto pôr de parte por linha; total acumulado do mês/ano.
5. **Relatório anual de rendimentos:** página + PDF + CSV. Por ano: total por plataforma e por mês, moeda original e convertida (câmbio BCE), horas, €/hora, despesas, parte posta de lado no cofre.
6. **Simulador de entrevista:** perguntas a partir da vaga real; respostas escritas; avaliação pela fila de rotinas de IA (como o Market Match) com feedback em minutos. Pro: 3 por semana.
7. **Retrospetiva do ano partilhável:** esforço, sem dinheiro por defeito (candidaturas, plataformas, horas, módulos, certificado; € só se a pessoa escolher). Imagem para partilhar com marca SOJI.

## Fase 3 · Pronto, ligado quando houver subscritores pagos
8. **Perfil público do especialista:** opt-in, desligado por defeito. Nome ou iniciais, título, competências, línguas, certificado da Academy, plataformas. Sem e-mail, ganhos ou país exato. `noindex` até a pessoa escolher.
9. **Comparador de formas de receber** (Wise, Payoneer, PayPal…), público + na app: ordem sempre pelo custo real para a pessoa (nunca pela comissão); taxas com fonte e data; quando existir afiliado, ligação de afiliado com aviso claro.
10. **Plano Pro+** mensal: tudo do Pro + 1 revisão humana por mês (CV ou candidatura), feita pelo Pedro, com limite de vagas mensal definido no admin. Preço por definir (admin).

## Ideias soltas
11. **Pacotes pontuais** (desligados até haver pagamentos; preços no admin): 5 simulações de entrevista · 5 revisões IA do CV · 1 Market Match extra · 1 revisão humana avulsa.
12. **Presente grátis:** Kit de entrada nas plataformas (Outlier, Mercor, micro1…) em PDF por e-mail em troca da inscrição na newsletter. Factos verificados com fonte; sem fonte, a secção não entra.
13. **Previsão "estás no caminho da meta"** (Finanças e Hoje): projeção do mês com base no ritmo atual, em tom de decisão, não de alarme.
14. **Selo "Verificado por uma pessoa"** nas vagas: só aparece quando o Pedro carrega no botão do admin (com data). A verificação automática diária mantém o seu próprio texto.
15. **Ferramentas grátis públicas:** conversor à hora / à tarefa · calculadora de cofre de impostos · comparador de formas de receber · gerador de mensagem de candidatura (modelos por tipo de vaga, sem IA).

## Ordem de construção
Fase 1 (1–3) → ferramentas públicas (15, com 1 e 9) → cofre (4) e previsão (13) → relatório (5) → retrospetiva (7) → simulador (6) + pacotes (11) + Pro+ (10) → perfil público (8) → selo (14) → kit (12, depende de pesquisa de factos).

## Estado (publicado 18/11/2026, build 01a1efb2)
Tudo construído e testado localmente (822 testes, tsc e lint limpos nos ficheiros novos). Uma migração: `20261118120000_launch_features` (espelhada em `APP_STEPS`).

| # | Onde | Interruptor / dependência |
|---|---|---|
| 1 Verificador | `/tools/scam-check` + app Vagas → Verificar proposta | Sempre ligado (corre no browser, nada é enviado) |
| 2 Telegram | Página de alertas (`/alerts/<token>`) + `/api/telegram/webhook` + envio diário no cron de 10 min | **Precisa de:** criar o bot no @BotFather; `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET` no ambiente; depois `POST /api/telegram/setup` com `x-cron-secret` |
| 3 Estado das plataformas | App → Plataformas (Outlier, Mercor, micro1) | `app_pulse_enabled` (admin → SOJI App) |
| 4 Cofre | App → Dinheiro → Cofre de impostos | Acesso de Finanças (pago) |
| 5 Relatório anual | App → Dinheiro → Relatório anual (+ CSV, PDF) | Acesso de Finanças |
| 6 Simulador | App → Candidaturas → Treino de entrevista | `app_interview_enabled` + rotina `soji-interview-agent/` (ROUTINE.md, prompt.md; mesma chave `APP_AGENT_API_KEY`) |
| 7 Retrospetiva | App → Dinheiro → O teu ano (imagem 1080×1350) | Todos os planos |
| 8 Perfil público | App → Definições; página `/p/<nome>` | `app_public_profile_enabled` |
| 9 Comparador | `/tools/payout-compare` + app Dinheiro → Formas de receber | Wise ao vivo (endpoint de preços); Payoneer/PayPal com valores publicados lidos a 18/11 |
| 10 Pro+ | App → Plano | `app_plus_enabled` + pagamentos + `STRIPE_PRICE_PLUS_MONTH`; capacidade mensal no admin |
| 11 Pacotes | App → Plano; créditos usados no simulador, revisões IA do CV, Market Match extra e revisão humana | `app_packs_enabled` + pagamentos + `STRIPE_PRICE_PACK_INTERVIEW5`, `_CV5`, `_MATCH1`, `_HUMAN1` |
| 12 Kit | `/tools/platform-kit` (+ PDF); link no email de boas-vindas de quem se inscreve pelo kit | Sempre ligado; EN/PT/ES (outras línguas mostram EN) |
| 13 Previsão | Finanças (meta) e Hoje (cartão de ganhos) | — |
| 14 Selo humano | Admin → editar vaga → "I checked it today"; página da vaga | Só quando o Pedro carrega |
| 15 Ferramentas | `/tools` + 4 ferramentas + rodapé "Ferramentas grátis" | Sempre ligado |

Revisão humana: pedidos em admin → Human reviews (responder, marcar em curso, cancelar devolve o crédito).

## Decisões pendentes do Pedro
- Preços do Pro+ e dos 4 pacotes (criar no Stripe e pôr os ids no ambiente).
- Bot do Telegram (nome, token).
- Ligar o simulador só com a rotina de IA agendada.
- Afiliados no comparador: campo `affiliateUrl` em `src/lib/tools/payout.ts` (vazio; com valor aparece o aviso).
