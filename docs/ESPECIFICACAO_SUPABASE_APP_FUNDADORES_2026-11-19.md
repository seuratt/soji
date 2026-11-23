# SOJI App na Supabase + automação dos grupos de fundadores (especificação, 19/11/2026)

> **Para quem continua este trabalho (pessoa ou LLM).** Lê primeiro as secções 0 a 3. Cada tarefa tem um ID (`A1`, `B4`, `D7`…); as decisões têm `DEC-n`. Marca `[x]` **só depois de feita e testada** e escreve na mesma linha a data, a prova (teste, commit, comando) e quem a fez. Exemplo: `- [x] A3 … — 2026-11-20, vitest waves.test.ts verde, commit abc123 (Claude)`. Se mudares uma decisão, regista-a na secção 2 com data e origem; não apagues a antiga, marca-a como substituída. O registo de estado está na secção 12.

Autorização do Pedro (19/11/2026): "Autorizo os 4 pontos": (A) automação dos grupos e do período grátis, (B) login Google/Apple, (C) ficheiros de CV fora da base de dados, (D) SOJI App + Academy completas na Supabase. O site continua no MySQL.

---

## 0. Regras que não mudam (valem para todas as tarefas)

1. **Sem "sim" do Pedro, nunca:**
   - publicar (deploy) no site;
   - enviar e-mails a pessoas reais;
   - fazer cobranças reais no Stripe;
   - publicar textos legais (a política de privacidade muda com a Supabase, ver D40);
   - ligar `app_enabled` ou `app_billing_enabled` (continua OFF);
   - apagar tabelas ou dados no MySQL de produção.
2. **Segredos.**
   - Nunca no repositório, nunca em zips, nunca impressos no chat (CRON_SECRET, chaves Supabase, palavras-passe).
   - As palavras-passe de teste vivem só em `docs/LOCAL_TEST_ACCOUNT.md`.
3. **Zips de deploy excluem:**
   - qualquer `.env*`, `.mcp.json`, `.mail-outbox`;
   - as pastas `src/generated/` (o cliente Prisma da Supabase é gerado no servidor pelo `postinstall`), `soji-app-agent/`, `soji-cv-ai/`, `soji-cv-agent/`, `soji-scout/`, `soji-interview-agent/`, `docs/`, `.claude/`, `.impeccable/`, `graphify-out/`, `img/`, `supabase/.temp/`;
   - `tsconfig.tsbuildinfo` e `scripts/.*`.

   **Fazer o zip sempre com `sh scripts/make-deploy-zip.sh ../hiring-deploy-AAAA-MM-DD-nome.zip`.** O script recusa o zip (sai com erro) se tiver qualquer `.env*`, `.mcp.json`, `docs/`, `src/generated/`, `scripts/.*` ou outro caminho privado, ou se **algum valor secreto** do `.env`/`.env.production` aparecer dentro de algum ficheiro. Testado no sentido negativo a 19/11. Em produção, `/.env`, `/.env.production`, `/.env.local` e `/.mcp.json` respondem 403 (verificado a 19/11).
4. **Pré-visualização local de produção.**
   - Apagar `.next/standalone/.env.production` depois de cada build.
   - Usar a configuração `soji-prod-3101`.
   - Matar só os servidores que tu próprio arrancaste (pelo PID).
5. **Antes de cada deploy, testar com curl** as páginas principais: `/`, `/pt`, `/pt/jobs`, `/pt/pro`, `/pt/academy`, `/pt/app`, `/pt/app/login`, `/pt/cv-review`, uma página `/p/<slug>` e uma `/verify/<code>`.
6. **Cada migração nova:**
   - MySQL: pasta em `prisma/migrations/` **e** passo espelhado em `APP_STEPS` (`src/lib/app/migration-sql.ts`), com teste de espelho como `migration-launch.test.ts`.
   - Supabase: ver DEC-22.
7. **Tabelas novas com `accountId`** entram na exportação e na eliminação da conta (`ACCOUNT_TABLES`). Há um teste que obriga.
8. **Língua.**
   - Texto da app: EN/PT/ES.
   - Páginas públicas do site: 7 línguas.
   - E-mails da app: EN/PT/ES, com fallback para EN.
9. **Nada inventado.**
   - Preços, prazos e factos de fornecedores (Supabase, Apple, Google) vêm com fonte e data.
   - Verificar os preços da Supabase no dia da contratação.
10. **Inserções pelo CLI do mysql:** `--default-character-set=utf8mb4`.

---

## 1. Contexto (estado a 19/11/2026)

### 1.1 Produto
- **hiring.sojistudio.com:** site de vagas remotas (7 línguas), blog, newsletter, CV Review pago (uma análise por compra, sem conta), página `/pro` com a lista de fundadores, ferramentas grátis em `/tools`.
- **SOJI App** (`/[locale]/app`):
  - subscrição Pro 19/24/29 € por mês e Pro+;
  - perfil, CV e versões, candidaturas, Market Match semanal, trabalho e dinheiro (finanças, cofre de impostos, relatório anual), agenda, simulador de entrevista, perfil público `/p/<slug>`.
  - O pagamento existe mas está desligado (`app_billing_enabled` OFF).
- **SOJI Academy** (`/[locale]/academy`): módulos (alguns grátis e indexados no Google), exame e certificado verificável em `/verify/<code>`.
- A conta da Academy **é** a conta da app: tabela `AcademyLearner`, nome histórico.

### 1.2 Stack
- Next.js 16 (App Router, server actions), Prisma, next-intl.
- MySQL na Hostinger (mesmo servidor que o Node, ligação por 127.0.0.1).
- Deploy por zip pelo Hostinger MCP: `hosting_deploy`, Node 22, utilizador `u226701972`.
- Migrações MySQL: `runMigrations` (`src/lib/migrate.ts`) corre `APP_STEPS` ao arrancar, só a acrescentar.
- Admin: NextAuth + bcrypt na tabela `User` (MySQL), sessão JWT de 8 h.
- Stripe: um webhook, `src/app/api/webhooks/stripe/route.ts`.
  - Trata o CV Review, a Academy e a app: `handleAppCheckout` e `syncSubscription` em `src/lib/app/billing-sync.ts`.
  - Também os pacotes (metadata `pack` → `ProCredit`).
  - Os eventos repetidos são ignorados pela tabela `StripeEvent`.
- Cron:
  - `/api/cron/application-emails` de 10 em 10 min (também alertas Telegram);
  - `academy-reminders`, `app-alerts`, `app-reminders`, `app-weekly`, `market-snapshot`, `migrate`.
- Filas de runners de IA (claim/result com `APP_AGENT_API_KEY`): Market Match, CV IA, simulador de entrevista.
- Análise completa da base de dados: `docs/ANALISE_BASE_DE_DADOS_SOJI_APP_2026-11-19.md`. Ler antes da parte D.

### 1.3 Contas e sessões hoje
- `AcademyLearner.passwordHash`: scrypt `sal:hash`.
- Cookie `acad_s`: só o SHA-256 fica em `AcademySession`; dura 90 dias; no máximo 2 sessões; bloqueio de 15 min após 5 falhas.
- Ficheiros: `src/lib/academy/session.ts`, `src/lib/academy/crypto.ts`, `src/app/actions/app-auth.ts`, `src/app/actions/academy-auth.ts`.
- Plano lido a cada pedido: `currentAccess()` → `effectivePlan()` (`src/lib/app/entitlements.ts`).
  - `WEBHOOK_GRACE_MS` = 2 dias depois de `trialEndsAt` ou de `currentPeriodEnd`.

### 1.4 Grupos de fundadores hoje (`src/lib/pro/waves.ts`, `src/lib/pro/waitlist.ts`, `src/lib/pro/account-price.ts`)
- `PRO_WAVES`: 50 lugares a 19 €/190 € e 50 lugares a 24 €/240 €. Depois, `PRO_NORMAL` 29 €/290 €.
- **Confirmar o e-mail da lista dá o lugar** (`confirmToken`, com `GET_LOCK`).
  - `seatsGiven` usa o lugar mais alto já dado.
  - Uma linha confirmada com `wave` null conta como "grupos cheios".
- No checkout, `priceForAccount` procura o e-mail da conta em `ProWaitlist` (`priceForEmail`) e aplica a metade regional quando se aplica.
- Período grátis: `startTrial` (`src/app/actions/app-billing.ts`) dá 7 dias sem cartão.
  - Depois de `trialEndsAt` + 2 dias, `effectivePlan` devolve FREE: os dados ficam, só para leitura.
- **Não existe hoje:**
  - e-mails antes ou depois do fim do período grátis;
  - prazo de 3 dias;
  - perda do lugar;
  - convite a quem entra na app sem estar na lista;
  - aviso quando o e-mail da app é diferente do da lista.

---

## 2. Decisões

| ID | Decisão | Origem |
|---|---|---|
| DEC-1 | O site (vagas, blog, newsletter, CV Review do site, `/tools`, admin) **fica no MySQL**. | Pedro, 19/11 |
| DEC-2 | A **SOJI App inteira** e a **Academy inteira** (conteúdo, progresso, exames, certificados) passam para a Supabase. | Pedro, 19/11 (poll "Tudo passa") |
| DEC-3 | O **CV Review do site** continua no MySQL (`CvReview`, `CvPack`, `CvEvent`, `CvVoucher`). As funcionalidades de CV **da app** (`ProCvFile`, `CvVersion`, `AiCvRequest`, `HumanReview`) vão para a Supabase. | Pedro, 19/11 |
| DEC-4 | A **lista de fundadores (`ProWaitlist`) passa para a Supabase**. O `/pro` do site escreve lá. | Pedro, 19/11 (poll) |
| DEC-5 | Login pela **Supabase Auth** (e-mail + palavra-passe, Google e Apple). As contas existentes são copiadas sem palavra-passe; cada pessoa define uma nova por e-mail, ou entra com Google ou Apple. Mesmo e-mail verificado = mesma conta. | Pedro, 19/11 (poll) |
| DEC-6 | **(Confirmada pelo Pedro, 19/11.)** **Não fazemos espelho total nos dois sentidos** MySQL ↔ Supabase (ver secção 3). Cada tabela tem **um dono**. A única cópia é a das **vagas: MySQL → Supabase, num sentido, só para leitura**. Este é o primeiro passo do plano do Pedro de "passar a usar maioritariamente a Supabase". | Proposta do Pedro (espelho) + recomendação, 19/11. **Pedro pode rever.** |
| DEC-7 | Durante a transição, o MySQL **guarda uma cópia congelada** das tabelas da app durante 30 dias, como plano de recuo. Não é uma base de dados ativa em paralelo. | Recomendação, 19/11 |
| DEC-8 | A 3.ª lista é o preço normal de 29 €. | Pedro, 19/11 |
| DEC-9 | Quem entra na app sem estar na lista paga o preço do grupo aberto **só se se inscrever na lista**. A app convida-o a reservar lugar pela lista. Sem lista, paga 29 €. | Pedro, 19/11 ("Não, só quem está na lista") |
| DEC-10 | Um lugar perdido **não passa para ninguém**. A pessoa, se voltar, paga o preço do grupo aberto nesse momento. | Pedro, 19/11 ("Lugar perde-se") |
| DEC-11 | Objetivo da Supabase: **as duas coisas**, login social e aliviar a Hostinger. | Pedro, 19/11 |
| DEC-12 | Prazo para manter o preço de fundador: **3 dias depois do fim dos 7 dias grátis**, com um e-mail por dia (dia 7, dia 8, dia 9) e um e-mail no dia 10 a dizer que o lugar foi libertado. | Pedro, 19/11 |
| DEC-13 | Nos 3 dias do prazo a app fica **só de leitura** (dados visíveis, nada se altera). O preço de fundador fica reservado até ao fim do dia 3. `WEBHOOK_GRACE_MS` deixa de se aplicar ao fim do período grátis, porque o período grátis não depende de webhook; continua a aplicar-se a ACTIVE, PAST_DUE e CANCELED_UNTIL_END. | Recomendação, 19/11; **confirmada pelo Pedro, 19/11** |
| DEC-14 | E-mails do período grátis e do prazo são **e-mails de serviço** (faturação): enviados mesmo com a newsletter desligada, mas sem conteúdo de marketing. Têm sempre um link para a página do plano. | Recomendação |
| DEC-15 | Uma linha de lista pode ser ligada a uma conta com e-mail diferente, através de um link de confirmação enviado para o e-mail da lista (`ProWaitlist.accountId`). | Recomendação |
| DEC-16 | A parte A é construída **primeiro e no MySQL**: é independente da migração e pode ir para produção antes. A migração D leva as colunas novas consigo. | Recomendação |
| DEC-17 | Os ficheiros de CV da app vão para **Supabase Storage**: bucket privado `cv-files`. São cifrados pela app antes do envio (AES-256-GCM, `secret-box.ts`, chave `APP_DATA_KEY`) e descarregados só pelo servidor. | Recomendação |
| DEC-18 | O acesso aos dados da app é **sempre pelo servidor** (Prisma, ligação Postgres), nunca pelo browser com `supabase-js`. A RLS fica ligada e sem políticas para `anon`/`authenticated`: tudo negado pela API pública. O browser usa a Supabase só para o login. | Recomendação (segurança: igual ao modelo atual, filtro por `accountId` no servidor) |
| DEC-19 | Segundo cliente Prisma: `prisma/supabase/schema.prisma` → `@prisma/client-supabase` (provider `postgresql`). O cliente MySQL atual não muda de nome. | Recomendação |
| DEC-20 | Os ids atuais (`cuid`) **mantêm-se** na Supabase. A tabela continua a chamar-se `AcademyLearner` (atualizado 19/11: mudar o nome obrigava a mexer em todo o código; com os mesmos nomes, o mesmo código corre nas duas bases). Coluna nova `authUserId` (uuid da Supabase Auth). Nenhum `accountId` muda. | Recomendação; nome mantido na implementação de D1 |
| DEC-21 | O admin continua no MySQL/NextAuth e lê a Supabase pelo servidor (Prisma Supabase). | Recomendação |
| DEC-22 | Migrações Supabase: `prisma migrate` em `prisma/supabase/migrations/`, aplicadas **à mão antes do deploy**, com o comando `prisma migrate deploy --schema prisma/supabase/schema.prisma` ou pelo Supabase MCP. **Não** correm ao arrancar o servidor. O arranque verifica a versão e regista um aviso se estiver atrasada. | Recomendação |
| DEC-23 | Região do projeto Supabase: UE, a mais perto do servidor da Hostinger (medir a latência em B2). Plano pago (Pro) para produção, porque o grátis pausa projetos parados e tem limites baixos. Confirmar o preço no dia. | Recomendação; **o Pedro cria e paga a conta** |
| DEC-24 | Os interruptores da app (`AppSetting`) ficam no MySQL (o admin muda-os lá). A app lê-os com cache de 60 s. | Recomendação |
| DEC-25 | O Telegram (`TelegramLink`) fica no MySQL (é dos alertas do site e da newsletter). `accountId` fica como texto sem ligação. | Recomendação |
| DEC-26 | Os eventos do Stripe são guardados **na base de dados dona do efeito**, na mesma transação. Pagamentos do CV Review → `StripeEvent` no MySQL. Academy, app e pacotes → `stripe_events` na Supabase. O webhook decide pela `metadata.kind` ou pelo preço. | Recomendação |
| DEC-27 | O limite de 2 sessões ativas por conta mantém-se. É aplicado pela app depois do login. Regista o identificador validado da sessão e revoga as mais antigas em `auth.sessions` dentro da transação do PostgreSQL. O bloqueio de 5 falhas passa para os limites da Supabase Auth mais um contador por IP na app. | Recomendação |
| DEC-29 | O interruptor `app_trial_emails_enabled` liga os e-mails **e** o prazo de 3 dias. Desligado, os fundadores mantêm o preço depois da semana grátis (ninguém perde o lugar sem aviso). Uma perda já registada mantém-se. | Implementação A9, 19/11 |
| DEC-30 | Regra anterior de adesão tardia sem prazo, substituída pela decisão de 19/11 no §17. | Implementação A3, 19/11 |
| DEC-31 | A app liga-se ao **pooler em modo sessão (porta 5432)**, não ao de transação (6543): é um processo Node sempre ligado, com 5 ligações. Medido a 19/11: 68 ms contra 360 ms por consulta. `supabaseDbUrl()` só acrescenta `pgbouncer=true` se a porta for 6543. A ligação direta `db.<ref>.supabase.co` não responde a partir daqui (só IPv6). | Medição B2, 19/11 |
| DEC-28 | Apple: só com conta Apple Developer do Pedro (paga). Sem ela, lança-se com e-mail + Google e o botão Apple fica escondido por interruptor (`AUTH_APPLE_ENABLED` no piloto local). | Recomendação |

---

## 3. Resposta ao "espelho" (porque não duas bases de dados iguais)

O Pedro propôs: "nesta fase inicial, tudo o que seria feito no website e no app soji seria refletido tanto no MySQL como no Supabase".

**A ideia de fundo está certa:** passar aos poucos, com rede de segurança. Mas escrever tudo nas duas, nos dois sentidos, traz estes problemas:

1. **Não há transação entre as duas bases.**
   - Se a escrita no MySQL corre bem e a da Supabase falha (rede, timeout, Supabase em manutenção), as duas ficam diferentes.
   - Exemplo: um pagamento marca a conta como ACTIVE só num dos lados.
   - Corrigir isto obriga a filas de repetição e a um processo de reconciliação.
2. **Quem manda?** Com duas cópias editáveis, quando divergem não há regra simples para saber qual está certa. Duas pessoas (ou o webhook e a pessoa) a mudar a mesma linha em lados diferentes criam conflitos.
3. **Tudo fica mais lento e mais frágil.** Cada clique na app espera por duas bases. Se a Supabase está lenta, o site também fica. Hoje o site não depende de nada externo.
4. **Trabalho a dobrar.**
   - Cada migração passa a existir duas vezes, em MySQL e em Postgres, com tipos diferentes (JSON, datas, LongBlob).
   - Cada funcionalidade nova escreve em dois sítios, e um teste tem de garantir que nada escapa.
5. **Privacidade (RGPD).** Dados pessoais e CVs em dois fornecedores. Apagar uma conta tem de apagar nos dois. A política de privacidade tem de listar os dois.
6. **Ficheiros.** CVs em LongBlob no MySQL e no Storage ao mesmo tempo dobram o espaço, e o objetivo era libertar a Hostinger.
7. **Logins não espelham.** As palavras-passe scrypt não entram na Supabase Auth. Duas formas de login ativas ao mesmo tempo para a mesma conta é a maior fonte de erros.

**O que fazemos em vez disso (DEC-6 e DEC-7):**
- **Cada tabela tem um dono.** App + Academy + lista de fundadores → Supabase. Site → MySQL (tabela na secção 4).
- **Vagas: espelho num só sentido.** O MySQL continua a ser a verdade (o admin, o `/api/publish/jobs` e o import escrevem lá). Uma sincronização copia as vagas para `job_mirror` na Supabase: no publicar/editar, e por cron de 10 em 10 min para apanhar falhas. A app lê as vagas da Supabase.

  É o passo que permite, mais tarde, inverter o dono das vagas sem mexer na app. Se a cópia falhar, a app continua a funcionar com vagas atrasadas no máximo 10 min.
- **Rede de segurança:**
  - antes da mudança, uma cópia congelada das tabelas da app fica no MySQL durante 30 dias;
  - um interruptor `APP_DB=mysql|supabase` permite voltar atrás nesse período;
  - depois, com "sim" do Pedro, apagam-se as tabelas antigas.

**Mais tarde (fora deste trabalho):** passar o resto do site para a Supabase é uma decisão separada, tabela a tabela, com o mesmo modelo: um dono de cada vez, nunca dois.

---

## 4. Quem é dono de cada tabela (alvo)

### 4.1 Passam para a Supabase (Postgres)
| Grupo | Tabelas (Prisma) |
|---|---|
| Conta e login | `AcademyLearner` → `Account` (mesmos campos, menos `passwordHash`, `failedLogins` e `lockedUntil`; mais `authUserId`). `AcademySession` e `AcademyAuthToken` **não passam**: a Supabase Auth substitui-as. |
| Academy, conteúdo | `AcademyModule`, `AcademyModuleTranslation`, `AcademyStep`, `AcademyStepTranslation`, `AcademyQuestion`, `AcademyQuestionTranslation` |
| Academy, pessoas | `AcademyStepProgress`, `AcademyProgress`, `AcademyAttempt`, `AcademyCertificate` |
| Perfil e CV da app | `ProProfile`, `ProCvFile` (metadados; ficheiro no Storage), `ProExperience`, `ProEducation`, `ProSkill`, `ProCertificate`, `CvVersion`, `AiCvRequest`, `HumanReview` |
| Candidaturas | `ProApplication`, `ProApplicationEvent`, `JobAlertPref`, `JobReport` |
| Market Match | `WeeklyMatch`, `WeeklyMatchItem` |
| Trabalho e dinheiro | `ProWork`, `ProPlatform`, `ProSession`, `FinEntry`, `FinGoal`, `CalcSim`, `TaxProfile`, `PlatformPulse` |
| Agenda | `ProReminderCategory`, `ProReminder`, `ProReminderOccurrence` |
| Outros da app | `InterviewSim`, `ProCredit`, `AppNotification`, `SubEvent`, `CancelReason` |
| Fundadores | `ProWaitlist` (+ colunas novas da parte A) |
| Novas | `TrialNotice` (parte A), `JobMirror` + `JobTranslationMirror` (espelho das vagas), `StripeEventApp` |

### 4.2 Ficam no MySQL
`User`, `Job`, `JobTranslation`, `JobApplication`, `ApplyFeedback`, `EmailLog`, `AppSetting`, `Article`, `ArticleTranslation`, `NewsletterSubscriber`, `Newsletter`, `NewsletterSend`, `SavedJob`, `PageHit`, `CvReview`, `CvEvent`, `CvPack`, `CvVoucher`, `StripeEvent`, `AdminAccessLog`, `TelegramLink`.

### 4.3 Ligações entre as duas bases (sem chave estrangeira; o código verifica)
| Ligação | Como fica |
|---|---|
| `ProApplication.jobId`, `WeeklyMatch*` → vaga | Id da vaga como texto; lê-se em `JobMirror`. Vaga apagada → mostrar "vaga já não existe". |
| `CvVoucher.learnerId` (MySQL) → conta | Texto. O código do CV Review pergunta à Supabase se a conta existe ao criar o voucher. |
| `TelegramLink.accountId` (MySQL) → conta | Texto (DEC-25). |
| `AdminAccessLog.accountId` (MySQL) → conta | Texto. |
| `saved-import.ts` (`SavedJob` no MySQL → candidaturas na app) | Lê do MySQL e escreve na Supabase. Repetir a importação não duplica nada (chave `accountId + jobId`). |
| `AppSetting` (interruptores) | App lê do MySQL com cache de 60 s (DEC-24). |
| Stripe | DEC-26. |

---

## 5. Parte A · Automação dos grupos de fundadores e do período grátis (MySQL primeiro)

### 5.1 Comportamento final
1. **Quem tem lugar de fundador:** conta com `ProWaitlist` confirmada, `wave` não null e `forfeitedAt` null. A ligação faz-se pelo e-mail igual **ou** por `ProWaitlist.accountId` (DEC-15).
2. **Calendário** (contado a partir de `trialEndsAt`; dia 7 = o fim):

   | Momento | Para quem | E-mail (`kind`) | Conteúdo |
   |---|---|---|---|
   | `trialEndsAt − 48 h` | Todos em TRIAL | `trial_ends_soon` | "O teu período grátis acaba em 2 dias." Fundadores: o preço do grupo dele (19 € ou 24 €) fica guardado se ativar até ao fim do prazo. |
   | `trialEndsAt` | Fundadores | `window_day1` | "Os 7 dias acabaram. Tens 3 dias para adicionar o pagamento e manter X €/mês para sempre." A app fica só de leitura. |
   | `trialEndsAt` | Não fundadores | `trial_ended` | "Os 7 dias acabaram; os teus dados continuam aqui; ativa o Pro (29 €) quando quiseres." Mais o convite para a lista se houver grupo aberto (DEC-9). |
   | `trialEndsAt + 24 h` | Fundadores sem pagamento | `window_day2` | "Faltam 2 dias para manter X €." |
   | `trialEndsAt + 48 h` | Fundadores sem pagamento | `window_day3` | "Último dia para manter X €." |
   | `trialEndsAt + 72 h` | Fundadores sem pagamento | `window_forfeit` | "O teu lugar de fundador foi libertado. Se voltares, o preço é o do grupo aberto hoje (Y €)." Marca `forfeitedAt`. |

3. **Quem paga durante o prazo** (checkout concluído → webhook põe ACTIVE) deixa de receber os e-mails seguintes e mantém o preço do grupo.
4. **Perda do lugar (DEC-10):**
   - `ProWaitlist.forfeitedAt = agora`; `wave` e `seat` **mantêm-se**, para que `seatsGiven` continue a contar o lugar como dado (ninguém o herda);
   - `priceForEmail` ignora linhas com `forfeitedAt` e devolve o preço do grupo aberto (`openWave(...).price`) ou 29 €.
5. **Preço reservado durante o prazo:** o checkout aceita o preço do grupo até `trialEndsAt + 72 h`. Depois, preço do grupo aberto.
6. **Quem entra na app sem estar na lista (DEC-9):**
   - no registo e na página do plano aparece "Reserva o teu lugar a X € na lista de fundadores" enquanto houver grupo aberto;
   - um botão inscreve o e-mail da conta na lista: o mesmo fluxo de confirmação do `/pro`, com `source = "app"`;
   - sem grupo aberto, não aparece nada.
7. **E-mail diferente (DEC-15):**
   - na página do plano: "Inscreveste-te na lista com outro e-mail?" + campo;
   - envia um link de confirmação para esse e-mail;
   - ao confirmar, `ProWaitlist.accountId = conta`.

   Nunca dizer se o e-mail existe na lista (a mesma resposta para os dois casos).
8. **Envio:**
   - no cron existente `/api/cron/application-emails` (10 min);
   - cada `(accountId, kind)` só uma vez: tabela `TrialNotice` com chave única;
   - limite por execução, por causa do limite de envio do SMTP (ver memória de erros de 08/11): no máximo 40 e-mails por execução, os atrasados vão na seguinte;
   - um e-mail atrasado mais de 24 h em relação ao momento previsto **não** é enviado (marca `skipped`), exceto `window_forfeit`, que é sempre marcado (o e-mail é opcional, a perda não).

### 5.2 Modelo de dados (MySQL agora; vai para a Supabase na parte D)
- `ProWaitlist`:
  - `forfeitedAt DateTime?`;
  - `accountId String? @unique @db.VarChar(30)`;
  - `linkTokenHash String? @unique @db.VarChar(64)` + `linkTokenAt DateTime?` (para DEC-15).
- `TrialNotice`: `id cuid`, `accountId varchar(30)`, `kind varchar(24)`, `dueAt DateTime`, `sentAt DateTime?`, `skippedAt DateTime?`, `error varchar(300)?`, `createdAt`. `@@unique([accountId, kind])`, `@@index([dueAt])`. Entra em `ACCOUNT_TABLES`.

### 5.3 Tarefas
- [x] **A1** Ler e confirmar o estado atual: `waves.ts`, `waitlist.ts`, `account-price.ts`, `app-billing.ts`, `entitlements.ts`, `billing-sync.ts`, cron `application-emails`. Registar aqui qualquer diferença em relação à secção 1.4. — 2026-11-19: estado confirmado; diferença: a página do plano é `/app/billing` (não `/app/plan`) (Claude)
- [x] **A2** Migração `prisma/migrations/2026112XXXXXXX_founder_window/` com as colunas e a tabela de 5.2, mais os passos em `APP_STEPS` e o teste de espelho (cópia de `migration-launch.test.ts`). — 2026-11-19: `20261119120000_founder_window` (8 instruções) + APP_STEPS + `migration-founder-window.test.ts`; aplicada na BD local (Claude)
- [x] **A3** Funções puras em `src/lib/pro/window.ts`, com testes vitest para cada fronteira (±1 min de cada momento, conta sem `trialEndsAt`, conta já ACTIVE): — 2026-11-19: `src/lib/pro/window.ts` + `window.test.ts` (13 testes). Regra extra: o prazo só se aplica a lugares confirmados antes do fim do prazo (quem entra depois não perde nada) (Claude)
  - `windowState(account, waitlistRow, now)` → `none | trial | window(dayN) | forfeited | paid`;
  - `noticesDue(account, waitlistRow, now)` → lista de `kind` com `dueAt`.
- [x] **A4** `isFounder(account)` e `founderRowFor(account)` em `waitlist.ts`: e-mail **ou** `accountId`, ignora `forfeitedAt`. Testes. — 2026-11-19: `founderRowFor` em `waitlist.ts` (ligação por accountId vence o e-mail) (Claude)
- [x] **A5** `priceForEmail` e `priceForAccount`: — 2026-11-19: `groupPriceFor` + `priceForAccount(account)`; `waitlist-price.test.ts` (8 testes) (Claude)
  - ignoram linhas perdidas;
  - aceitam o preço do grupo até `trialEndsAt + 72 h`;
  - depois, `openWave(seatsGiven()).price`;
  - a metade regional continua a aplicar-se.

  Testes com os 4 casos (fundador no prazo, fundador fora do prazo, perdido, não fundador).
- [x] **A6** Confirmar com um teste que `seatsGiven` continua a contar lugares perdidos (lugar não reaproveitado) e que `confirmToken` dá o lugar seguinte e não o perdido. — 2026-11-19: testado em `waitlist-price.test.ts` e no teste ponta a ponta (lugar perdido continua contado) (Claude)
- [x] **A7** Textos dos 6 e-mails em EN/PT/ES: — 2026-11-19: `src/lib/app/copy-trial-emails.ts` EN/PT/ES; **textos aprovados pelo Pedro a 19/11** (pré-visualização em `docs/previews/trial-emails-2026-11-19.html`) (Claude)
  - ficheiro `src/lib/app/copy-trial-emails.ts`;
  - texto simples + HTML no estilo dos e-mails atuais da app;
  - preço formatado com `eur()` do `pro-promo.tsx` (já protegido contra locale vazio);
  - passar pelo `slopmonster` (sem frases de vendas agressivas e sem "garantido");
  - **o Pedro aprova os textos antes de A12.**
- [x] **A8** Função de envio `sendTrialNotices(now, limit=40)` em `src/lib/app/trial-notices.ts`: — 2026-11-19: `src/lib/app/trial-notices.ts` + `trial-notices.test.ts`; envio falhado liberta a linha para nova tentativa (Claude)
  - cria a linha `TrialNotice` antes de enviar (evita duplicados com duas execuções em paralelo: `create` com chave única, apanhar o erro P2002);
  - envia, depois marca `sentAt` ou `error`;
  - aplica a regra das 24 h;
  - marca `forfeitedAt` no dia 10.

  Testes com o envio de e-mail simulado (`.mail-outbox` local).
- [x] **A9** Ligar `sendTrialNotices` ao cron `application-emails`, atrás do interruptor `app_trial_emails_enabled` (AppSetting, OFF por defeito, visível em admin → SOJI App). — 2026-11-19: no cron `application-emails`, interruptor `app_trial_emails_enabled` no admin → SOJI App. **O mesmo interruptor liga o prazo**: OFF = sem e-mails e ninguém perde o lugar (Claude)
- [x] **A10** (Depois de o Pedro confirmar DEC-13.) `effectivePlan`: — 2026-11-19: confirmado pelo Pedro ("sim"); `effectivePlan` + testes; visto no browser local (Claude)
  - TRIAL com `trialEndsAt` passado → FREE só de leitura, sem os 2 dias de margem;
  - ACTIVE, PAST_DUE e CANCELED_UNTIL_END mantêm `WEBHOOK_GRACE_MS`;
  - atualizar os testes de `entitlements`.
- [x] **A11** Página do plano (`/app/plan`), três avisos: — 2026-11-19: cartão "Lugar de fundador" em `/app/billing` (prazo, lugar libertado, lugar ativo, convite); visto no browser local (Claude)
  - no prazo: contagem "faltam N dias para manter X €" + botão de pagamento;
  - perdido: "o teu lugar foi libertado; preço atual Y €";
  - não fundador com grupo aberto: convite para a lista (A13).
- [x] **A12** Pré-visualização local dos 6 e-mails (página de admin ou script que escreve para `.mail-outbox`) com uma conta de teste em cada estado. Capturas para o Pedro aprovar. — 2026-11-19: 7 e-mails gerados no outbox local, juntos em `docs/previews/trial-emails-2026-11-19.html` (Claude)
- [x] **A13** Convite para a lista dentro da app (5.1 ponto 6): — 2026-11-19: `joinWaitlistFromApp` (`src/app/actions/app-founder.ts`), `source "app"`, botão no cartão (Claude)
  - ação `joinWaitlistFromApp()`, que reutiliza `joinWaitlist` com o e-mail da conta e `source "app"` (acrescentar `"app"` a `SOURCES`);
  - mostrado no registo concluído e na página do plano.
- [x] **A14** Ligação por e-mail diferente (5.1 ponto 7): — 2026-11-19: `startLink`/`viewLink`/`confirmLink`, página `/[locale]/pro/link/[token]` (EN/PT/ES; outras línguas mostram EN; noindex). Fluxo completo testado no browser local (Claude)
  - ação `linkWaitlistEmail(email)`, com limite de 3 por hora por conta;
  - link de 72 h; rota `/[locale]/pro/link/[token]`;
  - resposta igual quer o e-mail exista quer não.

  Testes.
- [x] **A15** Admin → lista de fundadores: colunas "conta ligada", "perdido em", "e-mails enviados" (lidos de `TrialNotice`). — 2026-11-19: colunas conta / e-mails / lugar libertado + botão Restore (`restoreFounderSeat`, regista em AdminAccessLog) (Claude)
- [x] **A16** Exportação e eliminação da conta incluem `TrialNotice`. Apagar a conta desliga `ProWaitlist.accountId` (fica null) sem apagar a linha da lista. — 2026-11-19: `trialNotice` em ACCOUNT_TABLES (exportar/apagar); apagar a conta limpa `ProWaitlist.accountId` (Claude)
- [x] **A17** `tsc`, `lint`, todos os testes verdes. Teste ponta a ponta local: — 2026-11-19: tsc limpo, 851 testes verdes, lint limpo nos ficheiros novos; `scripts/.e2e-founder-window.ts` correu na BD local: 7 e-mails, lugar perdido no dia 10, sem repetidos (Claude)
  1. conta de teste inscrita na lista;
  2. período grátis com `trialEndsAt` movido para o passado na base local;
  3. correr o cron 5 vezes avançando o relógio (variável `SOJI_FAKE_NOW` só em dev);
  4. ver os 5 e-mails no outbox e o lugar perdido.
- [ ] **A18** Deploy só com "sim" do Pedro. Depois do deploy: interruptor `app_trial_emails_enabled` continua OFF até haver contas reais em período grátis.

---

## 6. Parte B · Supabase: projeto, ligação e login (Google, Apple, e-mail)

### 6.1 O que o Pedro tem de fazer (bloqueia B2 em diante)
- [x] **B0a** — 2026-11-19: projeto "Soji Website and APP" (`wecmvpibpwvdrvgmythb`, eu-west-1, Postgres 17). As 5 variáveis estão no `.env` local, validadas sem as mostrar. O pooler certo é `aws-0-eu-west-1.pooler.supabase.com` (não `aws-1`). `SUPABASE_DB_URL` usa o modo sessão (porta 5432, DEC-31). **Na Hostinger: só no dia da mudança (D19).** Testado: ligação OK, Auth admin OK, bucket privado OK, chave pública → HTTP 401 na API REST (Pedro + Claude)
  - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`;
  - `SUPABASE_DB_URL` (pooler, transação, porta 6543, `?pgbouncer=true`);
  - `SUPABASE_DB_DIRECT_URL` (porta 5432, para migrações).
- [ ] **B0b** Google Cloud: ecrã de consentimento OAuth + cliente "Web". Redirect `https://<projeto>.supabase.co/auth/v1/callback`. Pôr o client id e o secret no painel da Supabase (Auth → Providers → Google).
- [ ] **B0c** (Opcional, DEC-28) Apple Developer: Services ID + chave. Senão o Apple fica OFF.
- [ ] **B0d** SMTP próprio para os e-mails da Supabase Auth (repor palavra-passe, confirmar e-mail): usar o SMTP atual do site no painel da Supabase. O SMTP de origem da Supabase tem limites muito baixos e não serve para produção.
- [ ] **B0e** Criar também um **projeto de desenvolvimento** separado (grátis) para testes, ou autorizar `supabase start` local com Docker.

### 6.2 Tarefas técnicas
- [ ] **B1** Pesquisa com fonte e data (escrever as conclusões aqui): — 2026-11-19 (parcial): `@supabase/supabase-js` 2.119.0 (4/11) e `@supabase/ssr` 0.12.7 (8/9) instalados com versão fixa (as mais recentes com ≥2 semanas). Projeto: eu-west-1 (Irlanda), Postgres 17. Falta: limites de `auth.sessions` e preços (Claude)
  - versão atual de `@supabase/ssr` e de `@supabase/supabase-js`;
  - Prisma com o pooler Supavisor (modo transação, `directUrl`);
  - limites de sessões em `auth.sessions`;
  - preços.
- [ ] **B2** Medir a latência Hostinger → Supabase (script em `scripts/` que faz 20 `select 1` pelo pooler a partir do servidor; correr por um cron temporário ou pelo terminal da Hostinger). Aceitável: mediana < 30 ms. Se for pior, registar e decidir com o Pedro (outra região). — 2026-11-19 (parcial): a partir de Lisboa (Mac do Pedro, ida e volta de cerca de 90 ms), `SELECT 1` dá 68 ms em modo sessão contra 360 ms em modo transação → DEC-31. **Falta medir a partir do servidor da Hostinger.**
- [x] **B3** Segundo cliente Prisma (DEC-19): — 2026-11-19: `scripts/gen-supabase-schema.py` gera `prisma/supabase/schema.prisma` a partir do esquema MySQL (correr `npm run db:supabase:schema` sempre que um modelo da 4.1 mudar); cliente em `src/generated/prisma-supabase` (dentro de `node_modules` o npm apagava-o); `src/lib/supabase-db.ts` (`sdb()`, `appDbTarget()`) + testes; `postinstall` gera os dois clientes; `next build` local OK (Claude)
  - `prisma/supabase/schema.prisma` com `generator client { output = "../../node_modules/@prisma/client-supabase" }`, `datasource db { provider = "postgresql"; url = env("SUPABASE_DB_URL"); directUrl = env("SUPABASE_DB_DIRECT_URL") }`;
  - `src/lib/supabase-db.ts` exporta `sdb` (singleton como `src/lib/prisma.ts`);
  - script `postinstall`/`build` gera os dois clientes;
  - confirmar que o build da Hostinger gera os dois.
- [x] **B4** `src/lib/supabase/server.ts` (cliente SSR com cookies, para a Auth) e `src/lib/supabase/admin.ts` (chave de serviço, só no servidor). Um teste garante que nenhum ficheiro `"use client"` importa `admin.ts`. — 2026-11-19: `src/lib/supabase/{env,server,admin}.ts` + `boundaries.test.ts` (nenhum ficheiro "use client" importa admin/DB/chave secreta). Variáveis: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (públicas, já no `.env` local), `SUPABASE_SECRET_KEY` (substitui SERVICE_ROLE_KEY), `SUPABASE_DB_URL`, `SUPABASE_DB_DIRECT_URL` (Claude)
- [x] **B5** Tabela `Account` na Supabase (DEC-20) com os campos de `AcademyLearner` (secção 2 da análise), menos os campos de palavra-passe e bloqueio, mais `authUserId uuid unique`. O modelo Prisma chama-se `AcademyLearner`. Está nas migrações `20261119140000_init` e `20261119160000_account_data_contract`.
- [ ] **B6** RLS (DEC-18): — 2026-11-19: migração `20261119140100_rls_storage` aplicada pelo MCP: RLS nas 44 tabelas, 0 privilégios para anon/authenticated (verificado em `information_schema`), privilégios por defeito revogados. `get_advisors`: segurança só INFO `rls_enabled_no_policy` (é o pretendido); desempenho: 3 chaves sem índice → corrigido em `20261119140200_fk_indexes`; "unused index" normal com a base vazia. Falta o teste com a chave anon pela API REST (Claude)
  - SQL que liga `enable row level security` em todas as tabelas `public.*` sem políticas;
  - um teste de integração confirma que a chave `anon` pela API REST não lê nada.

  Correr `get_advisors` (Supabase MCP) e registar o resultado.
- [x] **B7** Fluxo de login novo em desenvolvimento local (APP-052) (`/[locale]/app/login`, `/[locale]/academy/login`, `/[locale]/app/register`):
  - e-mail + palavra-passe (Supabase `signInWithPassword` / `signUp`), com pelo menos 10 caracteres e 4 diferentes. O Supabase Auth limita a 72 bytes UTF-8, limite confirmado com o serviço local. O modo MySQL mantém o máximo de 200 caracteres;
  - botão Google (`signInWithOAuth`), redirect para `/auth/callback`;
  - botão Apple atrás de `AUTH_APPLE_ENABLED`; Google atrás de `AUTH_GOOGLE_ENABLED` no piloto;
  - rota `/auth/callback` (troca o código pela sessão; cookies pela `@supabase/ssr`);
  - **sem `next` aberto:** só caminhos internos começados por `/` e sem `//`.
- [x] **B8** Ligação Auth → conta:
  - depois de cada login, `resolveAccount(authUser)`;
  - se existe `Account.authUserId` → essa conta;
  - senão, se o e-mail **verificado** coincide com `Account.email` sem `authUserId` → ligar;
  - senão → criar conta nova;
  - e-mail não verificado nunca liga a uma conta existente.

  Testes para os 3 casos e para o caso do e-mail não verificado.
- [x] **B9** A App e a Academy leem a sessão validada com `getUser()`, verificam o identificador da sessão registado e carregam a conta via PostgreSQL. O piloto ativa-se com `APP_DB=supabase` e `APP_SUPABASE_AUTH=1`. A ponte legada fica disponível para a validação isolada da camada de dados com Auth desligado.
- [x] **B10** Limite de duas sessões normais (DEC-27). A transação da App remove a sessão mais antiga para a mesma identidade também em `auth.sessions`. Uma sessão de reposição só dá acesso ao formulário de nova palavra-passe.
- [x] **B11** Limite por IP nos pedidos de login e de reposição (em memória como hoje + o limite da Supabase). Mensagens de erro iguais para "e-mail não existe" e "palavra-passe errada".
- [x] **B12** Terminar sessão, mudar palavra-passe, apagar conta: revogam as sessões na Supabase Auth (`signOut({ scope: "global" })` / `auth.admin.deleteUser`). A eliminação continua a anonimizar `Account` (secção 6 da análise) e apaga o utilizador da Auth.
- [ ] **B13** Modelos EN/PT/ES da confirmação e recuperação preparados em [supabase-auth-emails.md](supabase-auth-emails.md). Falta a aplicação dos modelos e do SMTP no ambiente autorizado. A App não pede links mágicos.
- [ ] **B14** Reposição individual disponível por `/[locale]/app/forgot` e `/[locale]/app/reset/auth`. Falta o e-mail "Mudámos o login: define uma nova palavra-passe ou entra com Google", só para contas migradas. **Envio só com "sim" do Pedro** (tarefa D21). O texto vai para aprovação.
- [ ] **B15** Testes de ligação de identidade e de destinos seguros em Vitest. O ensaio Chromium de e-mail e palavra-passe usa Auth local. A passagem por Google/Apple depende de credenciais e configuração dos prestadores.

---

## 7. Parte C · Ficheiros de CV da app no Supabase Storage

- [x] **C1** Bucket `cv-files` privado (sem acesso público, sem políticas para `anon`/`authenticated`); tamanho máximo igual ao limite atual da app; tipos PDF/DOCX como hoje. — 2026-11-19: bucket `cv-files` privado, 6 MB, só `application/octet-stream` (o ficheiro vai cifrado), sem políticas (Claude)
- [x] **C2** `src/lib/app/cv-storage.ts` (ficheiros na forma cifrada AES-256-GCM `secret-box`, com a chave `APP_DATA_KEY`; se a chave faltar em produção, falha e não envia em claro):
  - `putCv(accountId, bytes, fileType, fileName)` cifra e envia para `{accountId}/{uuid}.bin`;
  - `getCv(accountId, fileId)` → descarrega e decifra;
  - `deleteCv`.
- [ ] **C3** PostgreSQL guarda `storagePath`, `fileSize`, `fileType`, `sha256` e `encVersion`. Uma restrição impede novas gravações de `fileData`. A coluna opcional fica até converter e verificar os registos anteriores ao piloto.
- [x] **C4** Os consumidores diretos do ficheiro base usam `getCv` (CV Check e exportação). Market Match, CV IA e revisão humana usam dados estruturados e versões de CV, sem leitura direta do ficheiro base.
- [x] **C5** A eliminação agenda de forma durável a remoção do ficheiro ativo. Substituições e envios interrompidos também têm remoção registada. O cron repete a eliminação em caso de falha.
- [x] **C6** Script local `scripts/migrate-cvs-to-supabase.ts` cifra blobs MySQL, confirma a mesma conta nas duas bases e compara o SHA-256 após descarregar e decifrar. A migração global D15 ainda precisa de o chamar.
- [x] **C7** O CV Review do site **não muda** (DEC-3). Um teste garante que `src/lib/cv/*` do CV Review não importa `cv-storage.ts`.

---

## 8. Parte D · SOJI App + Academy na Supabase

### 8.1 Esquema e código
- [x] **D1** Copiar para `prisma/supabase/schema.prisma` todos os modelos da secção 4.1, adaptados a Postgres: — 2026-11-19: 44 modelos de base gerados com os **mesmos nomes de modelo e de campo** do MySQL (o `appDb()` da D4 serve as duas bases com o mesmo código; `AcademyLearner` não muda de nome, ver DEC-20), sem `AcademySession`/`AcademyAuthToken`/`CvVoucher`; e-mails em `citext` (o MySQL compara sem maiúsculas); `ProCvFile.fileData` opcional + `storagePath`/`sha256`/`encVersion`; `DateTime` → `timestamptz(3)`. A migração local `20261119160000_account_data_contract` acrescenta 30 relações de conta. A lista de fundadores mantém o registo autónomo e desliga a conta na eliminação.
  - `@db.LongText` → `String` (`text`); `Json` → `Json` (`jsonb`); `@db.VarChar(n)` mantém-se;
  - `DateTime` → `@db.Timestamptz(3)`;
  - enums iguais.

  Acrescentar as FKs `accountId → Account.id` com `onDelete: Cascade` nas tabelas da app (resolve o risco 2 da análise), **exceto** `SubEvent` (fica, por obrigação legal; sem FK).
- [x] **D2** Modelos novos (19/11, APP-051, migrados e testados localmente): `JobMirror`, `JobTranslationMirror` (só os campos que a app lê; ver `src/lib/app/weekly/service.ts`, `matches/page.tsx`, `cv/page.tsx`, `app-applications.ts`, `app-interview.ts`, `saved-import.ts`, `src/lib/pro/early.ts`) e `StripeEventApp`.
- [x] **D3** Migração inicial Supabase `0002_app_academy` (DEC-22). Aplicar no projeto de desenvolvimento. Correr `get_advisors`. — 2026-11-19: aplicada no projeto `wecmvpibpwvdrvgmythb` pelo MCP (`init_tables`, `init_indexes`, `rls_storage`, `fk_indexes`); confirmado: 44 tabelas, 446 colunas, 114 índices, 11 FKs. Ficheiros em `prisma/supabase/migrations/`. **Quando houver `SUPABASE_DB_DIRECT_URL`:** `npx prisma migrate resolve --applied <pasta>` para as 3 pastas, para o histórico do Prisma bater certo (Claude)
- [x] **D4** Camada de acesso em desenvolvimento local (19/11, APP-051):
  - `src/lib/app/db.ts` exporta `appDb()`, que devolve `sdb` ou `prisma` conforme `APP_DB`;
  - todo o código da app e da Academy (cerca de 54 ficheiros com `prisma.academy*` e os ficheiros `prisma.pro*`, `prisma.finEntry`, etc.) passa a usar `appDb()`;
  - o site continua com `prisma`;
  - um teste estático falha se um ficheiro em `src/lib/app/**`, `src/app/(app)/**` ou `src/lib/academy/**` usar `prisma.` diretamente para tabelas da secção 4.1.
- [x] **D5** Em desenvolvimento local, as vagas na app leem `JobMirror` quando `APP_DB=supabase`. Vaga em falta → estado "vaga já não existe" (já existe nalguns ecrãs; confirmar em todos).
- [x] **D6** Espelho automático em desenvolvimento local (DEC-6, APP-052). Publicação e importação pela API, verificação diária e ações do painel sincronizam assim que a escrita MySQL termina. O cron existente de 10 minutos também reconcilia. `/api/cron/jobs-mirror` permite execução isolada com `x-cron-secret`. A reconciliação compara um retrato completo e só reescreve diferenças, para detetar exclusões e verificações que não alteram `updatedAt`. Fechos conservam o registo inativo até que a vaga seja apagada do MySQL.
- [x] **D7** `ProWaitlist` em PostgreSQL local (19/11, APP-051): `/pro` (`joinWaitlist`, `confirmToken`, `leaveWaitlist`, `waitlistState`) usa `appDb()`. O `GET_LOCK` do MySQL é substituído por `pg_advisory_xact_lock` numa transação (`$transaction` + `SELECT pg_advisory_xact_lock(hashtext('pro_waitlist'))`). Teste de corrida: 20 confirmações em paralelo dão lugares únicos e seguidos.
- [ ] **D8** Webhook do Stripe (DEC-26). Roteamento e transações validados com eventos assinados simulados em APP-051; aguarda sessão real no sandbox: separar por destino. CV Review → código atual (MySQL). Academy, app e pacotes → Supabase, com `StripeEventApp` na mesma transação que o efeito. Testes com os eventos de exemplo atuais (fixtures do Stripe).
- [ ] **D9** Páginas do site que leem dados da app: `/verify/[code]`, `/p/[slug]`, `/[locale]/academy/**` (módulos grátis indexados), o botão "← SOJI App" e a sitemap da Academy passam a ler pela `appDb()`. Cache: `revalidate` de 1 h nas páginas públicas de conteúdo; `/verify` sem cache.
- [ ] **D10** Admin (DEC-21): páginas de subscritores, revisões humanas, lista de fundadores, Academy e analytics leem pela `appDb()`. `AdminAccessLog` continua no MySQL.
- [ ] **D11** Ligações cruzadas da secção 4.3: `CvVoucher`, `TelegramLink`, `saved-import`, `AppSetting` com cache de 60 s. Cada uma com um teste.
- [ ] **D12** Os três executores usam `appDb()`. A recuperação de tarefas com prazo vencido compara o prazo e a tentativa original para proteger uma reserva nova. A corrida com dois pedidos foi testada na entrevista em PostgreSQL. Faltam os percursos completos de resultado de Market Match e CV IA, incluindo resposta tardia de um executor cujo prazo venceu.
- [ ] **D13** Exportação e eliminação da App testadas localmente com PostgreSQL, Storage e Auth. `ACCOUNT_TABLES` cobre ambos os esquemas. A eliminação anonimiza a conta e grava a fila de remoção de CV e identidade no mesmo commit. Falta o ensaio da eliminação transversal, com faturação e registos externos (D41).
- [ ] **D14** `tsc`, Prisma e Vitest passaram no desenvolvimento local. O ESLint passa nos ficheiros alterados e continua a assinalar erros preexistentes noutros ficheiros. O ensaio num ambiente autorizado fica para a fase de migração.

### 8.2 Migração dos dados
- [x] **D15** Cópia local com `scripts/migrate-to-supabase.ts`. A ferramenta transfere as tabelas da App e Academy e os dois espelhos de vagas por ordem de dependência. Preserva chaves, datas e dados de produto. Cria e liga as identidades no Auth local, preserva o estado de confirmação do e-mail e exclui as credenciais legadas. A repetição retoma registos em falta e recusa divergências sem substituir dados. O CV é cifrado antes do envio.
- [x] **D16** `scripts/verify-supabase-copy.ts` compara por chave o conteúdo normalizado e valida as contagens e os hashes. Verifica também os vínculos de Auth e o conteúdo do CV descarregado e decifrado. O código de saída é diferente de zero se faltar, sobrar ou divergir conteúdo.
- [ ] **D17** Ensaio verificado com uma cópia da base de desenvolvimento local e um conjunto sintético que cobre as 46 tabelas. Falta repetir com uma cópia atual da base de produção restaurada em ambiente local, com tempo total e volume real. **Os dados reais não saem para o projeto de desenvolvimento sem "sim" do Pedro.**
- [ ] **D18** Modo manutenção: interruptor `app_maintenance` (AppSetting). Com ele ligado:
  - as ações de escrita da app e da Academy respondem "Estamos a mudar de servidor, volta dentro de 30 minutos";
  - as páginas leem normalmente;
  - o webhook do Stripe responde 503 às compras da app e da Academy, para o Stripe repetir mais tarde.
- [ ] **D19** Dia da mudança (só com "sim" do Pedro, numa hora calma):
  1. backup completo do MySQL (Hostinger);
  2. `app_maintenance` ON;
  3. D15;
  4. D16 verde;
  5. deploy com `APP_DB=supabase`;
  6. testes curl (regra 5) + login de teste + ver uma candidatura e um CV;
  7. `app_maintenance` OFF;
  8. confirmar que o Stripe repetiu os eventos pendentes.
- [ ] **D20** Recuo (DEC-7): se D19 falhar antes do passo 7, `APP_DB=mysql`, redeploy, `app_maintenance` OFF. Nada se perdeu, porque o MySQL não foi tocado. Depois do passo 7 o recuo perde as escritas feitas na Supabase entretanto: só com decisão do Pedro.
- [ ] **D21** E-mail "Mudámos o login" (B14) a todas as contas migradas, com "sim" do Pedro e o texto aprovado.
- [ ] **D22** 30 dias depois, com "sim" do Pedro:
  - apagar no MySQL as tabelas da 4.1 (incluindo os LongBlob de `ProCvFile`) e `AcademySession`/`AcademyAuthToken`;
  - retirar o código `APP_DB=mysql`.

### 8.3 Privacidade e legal
- [ ] **D40** Atualizar a política de privacidade (7 línguas):
  - Supabase como subcontratante, região UE;
  - Google e Apple como fornecedores de login;
  - aceitar o DPA da Supabase (o Pedro, na conta).

  **Publicar só com "sim" do Pedro.**
- [ ] **D41** Registar no admin (ou num documento) onde vive cada dado pessoal depois da mudança, para pedidos RGPD. Rotina "apagar por e-mail" que percorre MySQL + Supabase + Storage + Auth (resolve o risco 3 da análise).

---

## 9. Ordem de trabalho

1. **A1–A17** (MySQL; pode ir para produção sozinha → A18).
2. **B0a–B0e** (o Pedro) em paralelo com A. Sem B0a, nada da B, C ou D começa no projeto real. B1, B3 e B4 podem avançar com `supabase start` local, se o Pedro autorizar o Docker.
3. **B1–B6 → D1–D4 → C1–C5 → D5–D13 → B7–B13 → D14.**
4. **D15–D18** (ensaio).
5. **D19 → D21 → D40** (com "sim" do Pedro em cada um).
6. **D22** (30 dias depois).

## 10. O que depende do Pedro

| O quê | Bloqueia |
|---|---|
| Confirmar DEC-13 (só leitura durante os 3 dias; sem margem de 2 dias no período grátis) | A10 |
| Aprovar os textos dos 6 e-mails | A12, A18 |
| "Sim" para o deploy da parte A | A18 |
| Conta e projeto Supabase + chaves no ambiente (B0a, B0e), SMTP no painel (B0d) | B, C, D |
| Google OAuth (B0b); Apple Developer (B0c, opcional) | B7 |
| Aceitar o DPA da Supabase; aprovar a política de privacidade | D40 |
| "Sim" para o ensaio com dados reais, a mudança, o e-mail de login e a limpeza final | D17, D19, D21, D22 |

## 11. Riscos e como os tratamos

| Risco | Tratamento |
|---|---|
| Latência Hostinger → Supabase torna a app lenta | B2 mede antes; páginas pesadas juntam consultas (`Promise.all`, um `include`), cache nas páginas públicas. |
| Pooler da Supabase e Prisma (prepared statements) | Modo sessão (5432) para a app (DEC-31); `pgbouncer=true` só se alguém usar o 6543; `directUrl` para migrações. |
| Pessoas não conseguem entrar depois da mudança | E-mail com link de reposição + Google; mensagem clara no ecrã de login para contas migradas ("define uma nova palavra-passe"). |
| Contas ligadas por engano | Só e-mails verificados ligam contas (B8). |
| Supabase em baixo | Site (MySQL) continua de pé; a app mostra a página de erro amigável. Registar no `error.tsx` da app. |
| Duas fontes de interruptores | Os interruptores ficam só no MySQL (DEC-24). |
| Espelho das vagas atrasado | Cron de 10 min + sincronização no publicar; a app mostra a data da última verificação da vaga, como hoje. |
| Webhook com eventos a meio da mudança | 503 durante a manutenção → o Stripe repete (D18). |
| Lugar de fundador perdido por erro | `forfeitedAt` reversível no admin (botão "restaurar lugar", regista em `AdminAccessLog`). Acrescentar a A15. |

## 12. Registo de estado

| Data | Tarefa(s) | O que foi feito / prova | Quem |
|---|---|---|---|
| 2026-11-19 | — | Especificação escrita depois dos polls do Pedro (decisões DEC-1–DEC-28). Nada implementado. | Claude |
| 2026-11-19 | A7/A12 | O Pedro aprovou os textos dos e-mails. Trabalho parado a pedido do Pedro; continua noutro LLM (ver §14). | Claude |
| 2026-11-19 | B0a, B2 (parcial) | `.env` validado; servidor do pooler corrigido (`aws-0`); modo sessão (DEC-31); histórico Prisma marcado (`migrate resolve`), sem diferenças entre a base e o esquema (`migrate diff` = 0); `_prisma_migrations` com RLS; `scripts/make-deploy-zip.sh` criado e testado; build: 0 segredos nos 303 ficheiros do browser. | Claude |
| 2026-11-19 | B1, B3, B4, B6, C1, D1, D3 | Projeto Supabase acessível pelo MCP. Esquema das 44 tabelas criado, RLS fechado, bucket `cv-files`, cliente Prisma e clientes de login prontos; build OK. **Bloqueado em:** `SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL`, `SUPABASE_DB_DIRECT_URL` (o Pedro põe no `.env` e na Hostinger). | Claude |
| 2026-11-19 | A1–A17 | Parte A feita e testada localmente (ver cada tarefa). Falta: aprovar os textos dos e-mails (A7/A12) e o "sim" para o deploy (A18). Ficheiros novos: `src/lib/pro/window.ts`, `src/lib/app/trial-notices.ts`, `copy-trial-emails.ts`, `copy-founder.ts`, `src/app/actions/app-founder.ts`, `src/components/app/founder-actions.tsx`, `src/components/pro/founder-link-confirm.tsx`, `src/app/(site)/[locale]/pro/link/[token]/page.tsx`, migração `20261119120000_founder_window`. | Claude |

## 13. Ficheiros de referência
- Grupos e lista: `src/lib/pro/waves.ts`, `src/lib/pro/waitlist.ts`, `src/lib/pro/account-price.ts`, `src/app/(site)/[locale]/pro/**`, `src/app/api/admin/pro-waitlist/route.ts`, `src/app/admin/(protected)/app/pro-list/page.tsx`.
- Plano e pagamentos: `src/app/actions/app-billing.ts`, `src/lib/app/entitlements.ts`, `src/lib/app/billing-sync.ts`, `src/app/api/webhooks/stripe/route.ts`.
- Login: `src/lib/academy/session.ts`, `src/lib/academy/crypto.ts`, `src/app/actions/app-auth.ts`, `src/app/actions/academy-auth.ts`, `src/auth.ts` (admin, não muda).
- Dados da conta: `src/lib/app/account-data.ts`, `src/lib/app/secret-box.ts`.
- Migrações: `prisma/schema.prisma`, `prisma/migrations/`, `src/lib/app/migration-sql.ts`, `src/lib/migrate.ts`, `src/lib/app/migration-launch.test.ts`.
- Vagas lidas pela app: `src/lib/app/weekly/service.ts`, `src/app/(app)/[locale]/app/(shell)/matches/page.tsx`, `.../cv/page.tsx`, `src/app/actions/app-applications.ts`, `src/app/actions/app-interview.ts`, `src/lib/app/saved-import.ts`, `src/lib/pro/early.ts`.
- Cron: `src/app/api/cron/*`.
- Análise da base de dados: `docs/ANALISE_BASE_DE_DADOS_SOJI_APP_2026-11-19.md`.

## 14. Passagem para o próximo LLM (19/11/2026)

**Estado:**
- **Parte A:** feita e testada localmente, com os textos aprovados. **Não está em produção.**
  - A18 (deploy) precisa de um "sim" explícito do Pedro.
  - Depois do deploy, o interruptor `app_trial_emails_enabled` fica OFF.
- **Supabase (B/C/D):**
  - já feito: esquema das 44 tabelas, RLS, bucket, clientes e `.env` validado;
  - a app continua **toda no MySQL** (`APP_DB` por definir = mysql);
  - próxima tarefa: **D4** (`appDb()`), só quando o Pedro disser para continuar.

**Antes de mexer em código:**
1. Ler as secções 0 a 3, 12 e 13 deste ficheiro.
2. Ler `docs/ANALISE_BASE_DE_DADOS_SOJI_APP_2026-11-19.md`.
3. Confirmar o estado local:
   - `npx tsc --noEmit -p .` limpo;
   - `npx vitest run` com 857 ou mais testes verdes;
   - `node --env-file=.env --import tsx scripts/.supabase-check.ts` deve dizer: db ligada, auth ok, bucket privado e REST 401.

**Atenções (aprendidas a 19/11):**
- **Esquema da Supabase:**
  - `prisma/supabase/schema.prisma` é **gerado**: correr `python3 scripts/gen-supabase-schema.py` e não o editar à mão.
  - Cada migração Supabase nova vai para `prisma/supabase/migrations/`.
  - Aplicar com `npx prisma migrate deploy --schema prisma/supabase/schema.prisma`, ou pelo MCP seguido de `migrate resolve --applied`.
  - **Cada tabela nova tem de ligar a RLS** na própria migração.
- **Cliente gerado:** fica em `src/generated/prisma-supabase` (o npm apaga o que estiver em `node_modules`). `postinstall` gera os dois clientes.
- **Pooler:** `aws-0-eu-west-1`, modo sessão na porta 5432 (DEC-31). A ligação `db.<ref>.supabase.co` não responde a partir daqui.
- **Zips de deploy:** só com `sh scripts/make-deploy-zip.sh <saída.zip>`.
- **Depois de cada `next build`:** apagar `.next/standalone/.env*`.
- **Scripts locais:** em `scripts/.*` (fora dos zips). `.run-migrations.ts` aplica as `APP_STEPS` na base MySQL local; o histórico do `prisma migrate` local tem uma migração falhada antiga, por isso não o usar. `.e2e-founder-window.ts` faz o teste ponta a ponta da parte A.
- **Segredos:**
  - nunca mostrar valores do `.env`;
  - testar só com contagens e "ok";
  - palavras-passe de teste só em `docs/LOCAL_TEST_ACCOUNT.md`.

## 15. Revisão da Parte A após a análise de 19/11 · APP-047

O Pedro autorizou capacidade, conversão Stripe e prazo de aviso no MySQL local. A publicação e a Supabase ficam fora deste lote. Esta secção atualiza o comportamento de §5 para os pontos abaixo.

- A capacidade é independente da lista comercial. Conta acesso efetivo, checkouts em curso e a reserva de conversão dos fundadores elegíveis. Um fundador usa a sua própria vaga para converter. A admissão e a reserva de checkout são serializadas no MySQL. Um primeiro aviso por enviar mantém a reserva, pelo que uma falha prolongada de e-mail pode adiar novas entradas.
- O primeiro aviso aceite define um prazo persistido de 72 horas. As contas com trials antigos ainda elegíveis recebem uma janela completa quando o aviso sai. A semana grátis acaba à hora original. Os lembretes são agendados às 24 e 48 horas, com repetição em caso de falha e sem avisos de último dia após o prazo. A aceitação pelo fornecedor não confirma entrega na caixa de entrada.
- O texto indica que é preciso ativar a subscrição. Só a confirmação do Checkout pago (ou sem valor a cobrar, se a promoção for integral) ativa a subscrição gerida por este fluxo. Antes de declarar a perda, a rotina verifica o estado no Stripe. Um pagamento pendente segura a vaga até confirmação ou falha. Um checkout aberto é fechado pelo Stripe ou pela rotina ao verificar o prazo. Como o Checkout exige pelo menos 30 minutos de validade, uma sessão iniciada perto do fim ainda pode ser aceite se concluir antes de a rotina a fechar. Durante uma falha do Stripe, a reserva fica em espera.
- O estado de envio é recuperável após interrupção. Os lembretes e as alterações da reserva podem ser repetidos sem descarregar o mesmo preço ou retirar duas vezes o lugar. Uma falha depois de o fornecedor aceitar o envio e antes da gravação local ainda pode produzir um e-mail repetido.
- Migração MySQL aditiva: `20261119150000_founder_launch_reliability` e espelho APP_STEPS. A suíte padrão e a integração em MySQL isolado são reunidas ao executar `SOJI_FOUNDER_MYSQL_TEST=1` com DATABASE_URL a apontar para `soji_founder_047_test` na máquina local. A integração usa Stripe e correio simulados, incluindo assinatura real de um evento fictício.
- O ensaio HTTP local autenticado passou em PT e ES. O URL inglês devolveu um 308 para si próprio, tal como / e /pro. A reescrita de idioma aponta para /en/... e o redirecionamento global leva de volta ao URL original. Investigar em separado antes de uma validação geral de publicação.

### Seguimento da validação local · 19/11, 09:51

A rota inglesa foi corrigida. A canonicalização de /en/... passou para o proxy, antes do encaminhamento interno do idioma. Em localhost verificou-se um único 308, com parâmetros preservados, e 200 autenticado na página Plano inglesa. O teste anterior que devolvia um ciclo usava um servidor ligado a 127.0.0.1. Em Next local usar o hostname localhost para que o encaminhamento interno e o servidor tenham a mesma origem.

Uma caixa SMTP local aceitou cinco avisos da conta sintética, incluindo o fecho, sem duplicados. O teste verificou HTML, texto e destino dos links. Sem entrega externa. Suite com 861 testes passou. O pagamento no sandbox SOJI continua pendente de uma chave exclusivamente de teste em .env.local. Sem publicação ou alterações na Supabase.

## 16. Titularidade, restauro e exportação no MySQL · APP-048 e APP-132

A associação explícita ao identificador da conta tem prioridade sobre uma coincidência de e-mail. O link é consumido uma vez e não substitui uma reserva válida da conta recetora. Um checkout ou aviso em processamento impede a troca de titular até estabilizar. Os números dos grupos continuam a ser contados e não são reciclados.

Um admin pode recuperar um lugar libertado por erro. A operação pede motivo, preserva o número e anula a janela e os avisos anteriores numa transação auditada. A conta recupera o preço imediatamente. Para um trial elegível, só o novo aviso aceite inicia outro prazo de 72 horas. Testado em MySQL isolado com restauros concorrentes e falha de envio.

A exportação JSON inclui motivos de cancelamento, denúncias, itens de Market Match e dados de aprendizagem da Academy. O teste de duas contas confirma o isolamento. A migração de Auth/Storage, o apagamento entre serviços e a política de retenção mantêm planeamento próprio.

Dependências abertas: Stripe sandbox pede chave de teste em .env.local. O preço no regresso após cancelamento e a janela para adesões tardias aguardam confirmação do Pedro antes de alterar o comportamento. A integração Supabase começa com esquema e camada de acesso entre bases, seguida de Auth, Storage e ensaio de migração em desenvolvimento. Publicação e mudança de dados têm autorização própria.


## 17. Decisões aprovadas e início da integração local · APP-049

- Pedro aprovou aplicar o preço em vigor quando uma subscrição termina definitivamente. Cancelamento agendado ou pagamento em recuperação mantém a oferta vigente. O evento definitivo do Stripe verifica a subscrição e a reserva que deram origem à oferta, atualiza a conta e regista a perda numa transação. O número do lugar permanece contado.
- Pedro aprovou 72 horas a partir do primeiro aviso aceite para quem confirma a lista após o trial. Uma adesão que ficou fora da reserva operacional anterior continua sujeita ao limite de admissão. O preço fica protegido enquanto o primeiro aviso estiver por enviar.
- Pedro autorizou desenvolvimento local da integração. O gerador passou a omitir credenciais MySQL da conta Postgres e a gerar 30 relações de conta. Nas tabelas da app aplicam-se cascatas, em ProWaitlist a associação é limpa sem perder o número, e SubEvent mantém os registos. O SQL em 20261119160000 foi ensaiado em PostgreSQL local. A migração interrompe-se se encontrar hashes antigos preenchidos.
- D4 começou pelo catálogo da Academy, textos de etapas e leitura de questões. O piloto só seleciona Postgres em desenvolvimento com APP_DB=supabase e URL de loopback; Auth, pagamentos e escritas continuam no fluxo atual. Foram testadas a leitura real pelo Prisma, a recusa de host remoto e a seleção MySQL em produção.
- D1/B5 verificados no esquema local, D4 parcial. Próximos passos: D2, ampliar a camada de acesso e integrar Auth e Storage. O projeto remoto e a produção ficam fora deste ensaio. A validação Stripe sandbox continua dependente da chave de teste.


## 18. Espelho de vagas, eventos Stripe e camada de dados · APP-051

O esquema acrescenta JobMirror, JobTranslationMirror e StripeEventApp (`stripe_events`). As três tabelas têm RLS ativa e sem permissões para anon/authenticated. A app consulta o espelho quando APP_DB=supabase. O site público continua a ler e a gerir as vagas no MySQL. A sincronização manual local copia a versão atual e remove vagas que já não existem na origem. A automatização D6 foi acrescentada no APP-052, ver §19.

As consultas e escritas da app e da Academy usam `appDb()`, com locks adaptados à base escolhida. Contas sintéticas para o PostgreSQL em desenvolvimento têm de coincidir pelo id e e-mail com a identidade legada no MySQL. O cliente Postgres não pode ser ativado em produção e ambas as ligações devem ser locais durante o piloto. Supabase Auth, registo Postgres autónomo, Storage e apagamento entre fornecedores ficam fora desta etapa.

O webhook da app e da Academy grava o ID do evento na mesma transação PostgreSQL que a alteração dos dados principais. O webhook de CV Review continua no MySQL. O voucher Academy continua na base MySQL. O identificador estável por Checkout permite repetir a segunda etapa caso ela falhe, sem voltar a aplicar o pagamento. Enquanto a relação legada do voucher existir, o ambiente de ensaio deve ter a conta equivalente no MySQL.

### Repetir o ensaio local

Usar uma base MySQL descartável chamada `soji_founder_047_test` com o esquema MySQL aplicado. Instalar as dependências de teste fora do projeto e iniciar o fixture de PostgreSQL:

```sh
fixture_tools="$(mktemp -d)"
npm install --prefix "$fixture_tools" @electric-sql/pglite @electric-sql/pglite-socket
PG_FIXTURE_TOOLS="$fixture_tools" node scripts/.postgres-fixture.mjs
```

Noutro terminal, executar a suíte com as duas bases locais. Reiniciar o fixture Postgres se for necessário correr a suíte de novo.

```sh
APP_DB=mysql SOJI_FOUNDER_MYSQL_TEST=1 SOJI_LOCAL_POSTGRES_TEST=1 \
  DATABASE_URL='mysql://root@localhost:3306/soji_founder_047_test' \
  SUPABASE_DB_URL='postgresql://fixture:fixture@127.0.0.1:55479/postgres?sslmode=disable&connection_limit=1&pgbouncer=true' \
  npx vitest run
```

Validação desta sessão: 873 testes em 101 ficheiros, nas duas bases locais. Vagas criadas, alteradas, fechadas e retiradas; exportação e integridade da conta; atribuição concorrente de lugares; falha e repetição do voucher; deduplicação e rollback de eventos. Verificação HTTP autenticada em /app/settings e /app/settings/export com dados Postgres. A identidade local com e-mail divergente obteve 401. Sem projeto remoto ou deploy. O Stripe foi simulado com eventos assinados; o sandbox externo continua por validar.

## 19. Espelho automático, Auth e CV cifrado · APP-052

### Implementado no piloto local

- **D6 · Vagas.** MySQL é a origem. A criação e a edição pela API, a verificação diária e as operações individuais e em lote do painel atualizam o espelho PostgreSQL. Em caso de falha, a reconciliação do cron de 10 minutos reaplica as diferenças. A comparação inclui traduções, exclusões e mudanças de verificação que não alteram `updatedAt`.
- **B7–B12 · Auth.** A App e a Academy partilham registo, login e recuperação. O callback valida a sessão e aceita apenas destinos internos. Uma conta existente só é ligada por e-mail verificado e conserva o ID. O terceiro login revoga a sessão normal mais antiga no Auth e na App. Existe uma sessão limitada para escolher uma nova palavra-passe. Terminar sessão e mudar a palavra-passe revogam as restantes sessões. As ligações ao PostgreSQL, Auth e Storage deste piloto são locais.
- **C2–C7 e D13 · CVs.** O servidor cifra até 5 MiB de PDF/DOCX com AES-256-GCM, uma chave derivada de `APP_DATA_KEY`, nonce aleatório e caminho autenticado. PostgreSQL guarda os metadados e o SHA-256. O bucket é privado. A importação, o CV Check e a exportação usam a mesma camada. PostgreSQL regista a limpeza para repetir remoções de CV e de identidade quando o serviço falha. A ação de apagar a conta também exige um cliente Stripe quando existe uma subscrição de faturação associada. O CV Review público continua independente.
- **D12 · Reservas dos executores.** A reposição de uma reserva expirada compara o estado, o prazo e a tentativa anteriores. Foram testados dois pedidos simultâneos da entrevista com uma única atribuição e uma única tentativa.

### Validação local

- Chromium e SMTP de teste com Supabase Auth v2.198.0. Registo e confirmação, login partilhado, três sessões com revogação real da mais antiga, renovação do cookie, reposição da palavra-passe na Academy e saída global. A eliminação anonimiza a conta da App e retira o utilizador da Auth.
- O início do fluxo Google foi validado localmente com PKCE e destino seguro. A autenticação Google/Apple fica pendente.
- Supabase Storage v1.98.0 com disco local. Importação de PDF no navegador, CV Check do ficheiro guardado, exportação binária exata, recusa de leitura anónima, substituição e eliminação. A integração simulou uma falha na remoção e confirmou a retoma pelo cron. O script de CVs legados correu duas vezes e manteve um único objeto cifrado com o SHA-256 esperado.
- 883 testes em 103 ficheiros em cada uma das duas execuções locais (configurações MySQL e PostgreSQL). TypeScript, os dois esquemas Prisma e o ESLint nos ficheiros alterados passaram. O ESLint global ainda assinala 22 erros em ficheiros fora deste lote. Foram usadas contas e CVs sintéticos. O Stripe foi exercitado por eventos de teste simulados no código. A chave de teste do Stripe, a configuração dos prestadores OAuth e a aplicação dos modelos de e-mail a um ambiente autorizado continuam pendentes.

### Trabalho para fechar

1. **Migração e reconciliação dos dados (D15–D18).** Consolidar a cópia ordenada das tabelas e das identidades Auth, integrar o script cifrado dos CVs e comparar conteúdo normalizado, IDs, vínculos e hashes. Depois ensaiar a repetição e o modo de manutenção com uma cópia apenas local. Validar a remoção da coluna de ficheiros antiga depois da conversão.
2. **Fronteiras entre serviços (D9–D13 e D41).** As leituras públicas de certificados, a Academy e vários ecrãs administrativos já usam `appDb()`. Faltam a revisão de cache e os ensaios de ponta a ponta. O voucher da Academy ainda depende de uma conta legada com o mesmo ID no MySQL, o que não acontece para uma conta criada só no Auth. Completar esse vínculo, os restantes testes dos executores e a eliminação transversal de faturação e registos externos.
3. **Serviços e lançamento.** Validar Google e Apple quando configurados, Stripe em modo de teste e os modelos SMTP EN/PT/ES. Verificar o bloqueio da Data API via REST e a latência a partir do alojamento no ambiente autorizado. O e-mail de transição, a mudança de backend remoto e a publicação continuam sujeitos a autorização.

[Configuração local e modelos de e-mail](supabase-auth-emails.md)

## 20. Ensaio local da migração e reconciliação · APP-053

### Revalidação

O lote APP-052 voltou a passar no Chromium com Auth e Storage locais. Foram repetidos o registo, a confirmação SMTP de teste, o login partilhado, a renovação de cookie, o limite de sessões, a recuperação, a exportação de CV, a privacidade do bucket e a eliminação. O início do fluxo Google foi testado até ao pedido PKCE. A autenticação no prestador continua pendente.

O ensaio identificou uma lacuna para identidades migradas por confirmar. Quando o Auth confirma posteriormente o mesmo endereço, a App grava a confirmação na conta de origem. Se o endereço do Auth for diferente, a confirmação não é aplicada ao endereço guardado na App. Esta regra tem teste de integração.

### Repetir o ensaio

1. Restaurar a origem numa base MySQL local separada, como `soji_migration_source` ou `soji_migration_source_teste`. Usar um utilizador com acesso só de leitura para a cópia e para a verificação. Manter o restauro estável durante a execução.
2. Aplicar as migrações ao PostgreSQL local separado `soji_migration_target` ou `soji_migration_target_teste`. O serviço Auth local tem de usar essa mesma base. Configurar o bucket privado `cv-files`, a chave de Storage e `APP_DATA_KEY`.
3. Definir `APP_DB=supabase`, `DATABASE_URL`, `SUPABASE_DB_URL` e `NEXT_PUBLIC_SUPABASE_URL` para os três serviços locais. As ferramentas recusam nomes de bases não destinados ao ensaio e endereços externos.
4. Para dados sintéticos, correr `npx tsx scripts/.seed-migration-rehearsal.ts` na nova origem com uma conta capaz de criar os dados de teste. Correr `npx tsx scripts/migrate-to-supabase.ts` e depois `npx tsx scripts/verify-supabase-copy.ts` com a conta só de leitura.

A cópia usa lotes de 500 registos, ou dez CVs, e mantém os IDs usados pelas relações existentes. Se um serviço falhar, repetir a cópia completa para preencher o que falta. Se houver uma diferença de conteúdo ou um registo excedente, a ferramenta sinaliza-o e preserva o registo existente no destino. Rever a divergência na cópia isolada e repetir a verificação. Os relatórios contêm nomes de tabelas, contagens, igualdade da soma de verificação e duração.

A reconciliação compara todo o conteúdo transferido pelas chaves e normaliza datas, números e ordem das chaves JSON. O Prisma representa da mesma forma os nulos SQL e JSON em campos JSON opcionais. A igualdade reportada para esses campos corresponde ao valor lido pela App. O verificador também confirma o estado de e-mail, o vínculo à identidade de origem e a ausência de identidades não ligadas. A criação da identidade não fornece uma palavra-passe ao Auth. A versão local do serviço gera internamente uma palavra-passe aleatória; a pessoa define a sua pelo fluxo de recuperação. [Implementação do Supabase Auth](https://github.com/supabase/auth/blob/master/internal/api/admin.go)

### Resultados

- **Base de desenvolvimento local:** 734 registos verificados em 46 tabelas, com 37 tabelas preenchidas, três identidades ligadas e um CV verificado. A retoma e a repetição terminaram com zero diferenças. A repetição inseriu zero registos, e a verificação independente demorou cerca de 0,19 s.
- **Dados sintéticos:** 549 registos em 46 tabelas. A interrupção deliberada do Auth deixou as três contas copiadas e as ligações por estabelecer. A retoma completou a cópia com duas identidades, sem criar uma identidade para a conta apagada. Uma nova execução não inseriu duplicados. O verificador detetou conteúdo alterado, uma linha em falta, uma linha excedente e um hash de CV incorreto. Um ensaio separado assinalou uma identidade Auth sem conta. Depois de repor manualmente os dados em conflito, a cópia repôs a linha em falta e a verificação voltou a zero diferenças.
- **Navegador:** uma conta sintética importada definiu a sua palavra-passe via SMTP local. Entrou na App e na Academy com o ID, o plano e a identidade preservados. A candidatura antiga e o CV apareceram na exportação, com o SHA-256 esperado.
- **Regressão:** 887 testes em 104 ficheiros em cada configuração local, MySQL e PostgreSQL. TypeScript e ESLint dos ficheiros alterados passaram. Mantém-se o estado de lint global descrito no §19.

### Por fechar

O próximo ensaio exige uma cópia atual da base de produção restaurada localmente e o modo de manutenção D18. A cópia de desenvolvimento dá evidência de compatibilidade com os dados locais já existentes. As cópias históricas encontradas antecedem a App e a Academy e não cobrem o volume de produção. Continuam pendentes o voucher da Academy para contas criadas exclusivamente no Auth, o ensaio Stripe em modo de teste, a decisão sobre a deduplicação de eventos Stripe históricos antes da mudança e a autenticação real com Google e Apple. O piloto manteve o projeto remoto e a publicação fora de âmbito.

## 21. Revisão do trabalho do Codex · 20/11/2026 (Claude)

Revisão local dos 230 ficheiros alterados entre 19/11 e 20/11 (APP-243–250, APP-047–053). TypeScript limpo, 875 testes verdes (25 integrações opcionais por omissão), ESLint limpo nos ficheiros alterados, `next build` OK. Smoke test no build de produção local: páginas públicas 200, `/en/...` com um único 308 que preserva a query.

Corrigido nesta revisão:
- `src/proxy.ts` importava `supabase-auth` (e com ele o Prisma) em todos os pedidos de página: o bundle do proxy passou de 1,0 MB para 320 KB com uma pré-verificação de ambiente e import dinâmico só no piloto local.
- `scripts/make-deploy-zip.sh` passa a excluir `.agents/` (documento interno de marketing criado pelo Codex).
- `src/lib/app/migration-monthly-value.test.ts`: confirma que as 9 colunas e 2 tabelas de `20261120090000_monthly_value` estão em `APP_STEPS`.

Por decidir/fazer (não alterado):
- Página pública da vaga: o botão "Preparar esta candidatura na SOJI" tem texto escrito no código em 3 línguas (FR/DE/IT/HI mostram inglês) e aparece junto do "Ver SOJI Pro" existente. Passar para as mensagens i18n nas 7 línguas e decidir qual dos dois CTA fica.
- Páginas novas `/app/prepare`, `/app/matches/feedback`, `/app/finance/statement` e o componente de colagem de folha: funcionais e testados, mas sem os componentes do design system (CardShell, Button, PageHeader) e com texto em ternários de língua em vez de ficheiros `copy-*`. Precisam de passagem de UI/copy antes de abrir a utilizadores.
- Traduções FR/DE/IT/HI da promessa "até 10 vagas" na página Pro geradas automaticamente (APP-243 em REVIEW): revisão humana.
- `usingAppPostgres()` devolve sempre `false` em produção: a mudança para a Supabase em produção exige uma alteração de código explícita, além das variáveis.
- Nada disto está em produção. O último deploy é 01a1efd3 (18/11); o próximo deploy leva todo o trabalho do Codex e deve seguir o smoke test acima mais um ensaio do login/plano com a app ligada.

### 21.1 Seguimento · 23/11/2026
- Página de vaga: removido o botão do Codex "Preparar esta candidatura na SOJI". Fica só o cartão SOJI Pro ("Ver o SOJI Pro") com copy novo em 7 línguas (`cta.job` em `src/lib/pro/i18n/*.json`): quadro, lembrete de follow-up aos 7 dias, até 10 vagas às segundas, 7 dias grátis sem cartão.
- Design system nas páginas novas: `prepare`, `matches/feedback`, `finance/statement` e `statement-paste` passam a usar CardShell, Button, Pill, Label/Input/Textarea. O copy saiu dos ternários inline para `copy-preparation.ts` (intro, requirements, materials, next, viewEligible, fb.*) e para o novo `copy-statement.ts`. Os links soltos em Início, Matches (painel de preferências), Finanças, Registo, Onboarding e Weekly Match também.
- Verificado: tsc limpo, 875 testes, dev server (claro/escuro, 375/desktop) sem erros. Nada deployado.
