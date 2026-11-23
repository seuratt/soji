# SOJI Pro: Lembretes e Calendário

Spec curta, 2026-11-12. Decisões do poll do Pedro. Exclusivo do Pro pago: o TRIAL vê uma pré-visualização bloqueada, tal como acontece com a revisão IA do CV.

## Decisões

| Tema | Decisão |
|---|---|
| Aviso | Notificação na app e email. O email pode ser desligado em cada lembrete. |
| Antecedência | Escolhida por lembrete: no dia, 1, 3 ou 7 dias antes. |
| Hora | Opcional. Por omissão é "dia todo". Se tiver hora, o aviso sai a essa hora no fuso da conta. |
| Repetição | Único, diário, semanal, quinzenal (de 2 em 2 semanas), mensal, bimestral, trimestral, semestral, anual ou personalizado (a cada N dias, semanas ou meses). Pode ter meses específicos (por exemplo jan/abr/jul/out) e "último dia do mês". |
| Fim da série | Nunca, numa data, ou ao fim de N ocorrências. |
| Ações | Marcar como feito (fica no histórico). Adiar 1 dia, 3 dias ou 1 semana. Saltar esta ocorrência. Editar só esta ou toda a série. |
| Categorias | Base sugerida e editável: Impostos, Segurança Social, Faturas, Plataformas, Pessoal. A pessoa pode criar, renomear e apagar. Paleta de 8 cores. |
| Templates | Genéricos, mais PT, ES, BR e US. Cada template fiscal traz datas editáveis, o link da fonte oficial e o aviso "Confirma na fonte oficial ou com o teu contabilista". |
| Calendário | Lembretes, entrevistas e testes, follow-ups das candidaturas, pagamentos pendentes, fim dos trabalhos e Market Match à segunda. |
| Vistas | Mês em grelha (por omissão), Semana, Ano e Lista. Navegação com setas, seletor de mês e ano e botão "Hoje". Filtros por categoria e por tipo. |
| Exportação | Link .ics por conta (subscrição em Google, Apple ou Outlook), revogável. |
| Página inicial | O mini-calendário atual passa a mostrar também os lembretes. |
| /pro | Linha "Lembretes e calendário" na tabela Grátis vs Pro. |

## Dados

- `ProReminderCategory`: `id, accountId, name, color, sort`.
- `ProReminder` (série):
  - `id, accountId, categoryId?, title, notes?, startDate (DATE), time? ("HH:MM"), unit (NONE|DAY|WEEK|MONTH|YEAR), interval (≥1), byMonths? (JSON [1..12]), monthDay? (1..31 | -1 = último dia), endDate?, count?, leadDays (0|1|3|7), email (bool), templateKey?, sourceUrl?, archivedAt?, createdAt, updatedAt`.
- `ProReminderOccurrence` (estado e exceções de uma ocorrência):
  - `id, reminderId, date (DATE original), status (DONE|SKIPPED|null), doneAt?, snoozeUntil?, moveTo? (DATE), timeOverride?, titleOverride?, leadSentAt?, dueSentAt?`;
  - chave única `(reminderId, date)`.
- `AcademyLearner.calendarToken` (VARCHAR 64, para o link .ics).

## Motor (puro e testado)

- `occurrences(series, from, to, overrides)` gera as datas no intervalo.
  - Os meses curtos ficam limitados ao último dia (31 → 30/28).
  - Aplica `byMonths`, `count`, `endDate`, `moveTo` e `SKIPPED`.
- `dueNotifications(series, now, tz)` devolve o que avisar agora: o aviso antecipado e o aviso do próprio dia ou hora.
- Fuso: `AcademyLearner.timezone` (já existe).

## Envio

- O cron de 10 minutos (`application-emails`) chama `runReminderNotifications()`. Abrange as contas pagas (não TRIAL), com um limite por execução.
- Para cada ocorrência que chega ao momento do aviso:
  - grava `leadSentAt` ou `dueSentAt` antes de enviar (envio no máximo uma vez);
  - cria a notificação REMINDER na app;
  - envia email, se o lembrete o tiver ligado.

## Interface

- **Nova página `/app/calendar`, "Calendário":**
  - no menu, no grupo Dinheiro ou num grupo próprio;
  - vistas Mês, Semana, Ano e Lista;
  - painel lateral com o detalhe e as ações;
  - botão "Novo lembrete" (diálogo: título, categoria, data, hora, repetição, antecedência, email, notas);
  - galeria de templates, filtrada pelo país do perfil, com separador "Todos".
- **Categorias:** gerir num diálogo (nome e cor).
- **Ver no calendário:** cada candidatura, pagamento ou trabalho tem um link para a página correspondente.
- **Plano gratuito e TRIAL:** pré-visualização bloqueada com CTA para o Pro.

## Templates iniciais (datas sugeridas, editáveis)

- **Genéricos:**
  - emitir as faturas do mês (último dia, mensal);
  - verificar os pagamentos das plataformas (semanal, sexta-feira);
  - rever os ganhos e a meta do mês (dia 1, mensal);
  - atualizar o CV e o perfil (trimestral);
  - renovar um documento ou seguro (anual).
- **PT:**
  - declaração trimestral à Segurança Social (último dia de jan/abr/jul/out; seg-social.pt);
  - pagamento das contribuições à Segurança Social (dia 20, mensal; seg-social.pt);
  - IVA trimestral, declaração periódica (dia 20 de fev/mai/ago/nov; portaldasfinancas.gov.pt);
  - IRS anual (30 de junho; portaldasfinancas.gov.pt).
- **ES:**
  - modelos 130 e 303 (20 de abr/jul/out e 30 de jan; sede.agenciatributaria.gob.es);
  - declaração da Renta (30 de junho).
- **BR:**
  - carnê-leão (último dia do mês, mensal; gov.br/receitafederal);
  - DAS MEI (dia 20, mensal);
  - DASN-SIMEI (31 de maio);
  - IRPF (31 de maio).
- **US:**
  - Form 1040-ES (15 de abr/jun/set e 15 de jan; irs.gov);
  - Form 1040 (15 de abril).

## Também neste deploy

- **Tabela Grátis vs Pro:**
  - "Todas as vagas SOJI" (grátis: 3 dias depois; Pro: logo, ordenadas pelo match);
  - Market Match com 10 vagas, com CV e mensagem;
  - Gestão financeira;
  - Gestão detalhada de projetos e trabalhos.
- **Market Match:** `ITEMS = 10` (CV e mensagem para cada uma; o TRIAL continua com 1).
