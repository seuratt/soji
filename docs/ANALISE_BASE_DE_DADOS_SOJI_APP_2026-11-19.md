# Análise da base de dados da SOJI App (19/11/2026)

Base: `prisma/schema.prisma` (MySQL, Prisma), código de autenticação (`src/lib/academy/session.ts`, `crypto.ts`, `src/app/actions/app-auth.ts`, `src/auth.ts`) e regras de dados (`src/lib/app/account-data.ts`, `secret-box.ts`, `src/lib/cv/purge.ts`). 69 modelos/enums, 67 tabelas.

## 1. Quem existe na base de dados (identidades)

Há **cinco tipos de "pessoa"**, cada um na sua tabela, ligados só pelo e-mail (não há chave que os una):

| Identidade | Tabela | Como entra | Para quê |
|---|---|---|---|
| **Conta SOJI** (Academy + App) | `AcademyLearner` | E-mail + palavra-passe | A conta única: Academy, SOJI App, subscrição, perfil público |
| **Administrador** | `User` | E-mail + palavra-passe (NextAuth) | Só o `/admin` |
| Subscritor da newsletter | `NewsletterSubscriber` | Só e-mail (sem palavra-passe); entra pelo link com `token` | Digest, alertas, Telegram, vagas guardadas (`SavedJob`) |
| Cliente do CV Review | `CvReview` | E-mail + link com `token` | Cada análise de CV é uma linha; sem conta |
| Lista de fundadores | `ProWaitlist` | E-mail confirmado por link | Lugar de fundador do SOJI Pro |

A mesma pessoa pode estar nas cinco tabelas ao mesmo tempo com o mesmo e-mail, sem ligação entre elas.

**Nota de nome:** a conta da app chama-se `AcademyLearner` por razões históricas (nasceu com a Academy). Comentário no esquema: "The learner row is the single SOJI account". Todas as tabelas da app referem-se a ela por `accountId`.

## 2. A conta (`AcademyLearner`): o que guarda

| Grupo | Campos |
|---|---|
| Identidade | `id` (cuid), `email` (único), `name`, `locale`, `timezone` |
| Login | `passwordHash` (scrypt, "sal:hash"), `emailVerifiedAt`, `failedLogins`, `lockedUntil` |
| Academy | `paidAt`, `stripeSessionId`, `amountCents`, `refundedAt`, `showFullName`, `reminderSentAt` |
| Subscrição da app | `plan` (FREE/TRIAL/ACTIVE/PAST_DUE/CANCELED_UNTIL_END), `tier` (PRO/PRO_PLUS), `stripeCustomerId`, `stripeSubId`, `currentPeriodEnd`, `trialEndsAt`, `trialUsedAt`, `creditMonths`, `waitlistAt` |
| Limites | `cvChecksMonth` + `cvChecksUsed` (CV checks grátis por mês) |
| Preferências | `emailPrefs` (JSON), `financeCurrency`, `newsletterOptIn`, `onboardingStep`, `cvAiConsentAt` |
| Partilha | `calendarToken` (link .ics revogável), `publicSlug`/`publicOn`/`publicIndex`/`publicName` (perfil público) |
| Ciclo de vida | `createdAt`, `deletedAt` (eliminação = anonimização, ver §6), `src` (origem do registo) |

O **plano** (FREE, TRIAL, etc.) só é escrito pelo webhook do Stripe e pelo período grátis; o código lê-o sempre da base de dados a cada pedido (`currentAccess()`), nunca da sessão.

## 3. Logins e sessões

### Contas SOJI (app e Academy)
- **Palavra-passe:** scrypt com sal aleatório de 16 bytes; guardado como `sal:hash`. A palavra-passe nunca é guardada nem registada. Mínimo 10 caracteres, máximo 200, pelo menos 4 caracteres diferentes.
- **Tempo constante:** a verificação faz o mesmo trabalho para um e-mail que não existe, para não revelar que contas existem.
- **Bloqueio:** 5 falhas seguidas → conta bloqueada 15 min (`failedLogins`, `lockedUntil`). Mais um limite por IP (em memória).
- **Sessão:** cookie `acad_s` (httpOnly, secure, sameSite=lax) com um segredo aleatório de 32 bytes. Na base de dados só fica o **hash SHA-256** desse segredo (`AcademySession.tokenHash`). Quem lesse a base de dados não conseguia usar as sessões.
  - Dura 90 dias; `lastSeenAt` atualiza no máximo a cada 10 min.
  - **No máximo 2 sessões ativas** por conta: a terceira revoga a mais antiga.
  - Guarda o país e um hash do IP (não o IP).
  - Terminar sessão, mudar a palavra-passe ou apagar a conta revoga as sessões (`revokedAt`).
- **Links por e-mail** (verificar e-mail, repor palavra-passe): `AcademyAuthToken` com `purpose`, só o hash do segredo, `expiresAt` e `usedAt` (uso único).
- A mesma sessão serve a Academy e a app (é a mesma conta).

### Administrador
- Tabela `User` separada; NextAuth com palavra-passe em **bcrypt**; sessão JWT de 8 horas.
- Limites: 5 tentativas por e-mail e 20 por IP em 15 min (em memória); bcrypt corre sempre, mesmo para e-mails que não existem.
- O que o admin vê ou muda numa conta fica em `AdminAccessLog` (VIEW, EDIT, CREDIT, REFUND, DOWNGRADE).

### Outros acessos sem palavra-passe
- Newsletter, CV Review e lista de fundadores entram por **links com token** no e-mail (o token da newsletter está guardado em claro; os da lista de fundadores e da Academy guardam só o hash).

## 4. Dados por utilizador (SOJI App)

Todas estas tabelas têm `accountId` = `AcademyLearner.id`. Cada consulta do código filtra por `accountId` da sessão (por exemplo `where: { id, accountId }`), por isso ninguém lê dados de outra conta pela app.

| Área | Tabelas | Notas |
|---|---|---|
| Perfil | `ProProfile` (1 por conta; JSON: autorização de trabalho, línguas, formas de pagamento, funções alvo), `ProExperience`, `ProEducation`, `ProSkill`, `ProCertificate` | |
| CV | `ProCvFile` (1 por conta; **o ficheiro inteiro em `LongBlob`**), `CvVersion` (versões em JSON), `AiCvRequest` (fila da revisão IA) | |
| Candidaturas | `ProApplication`, `ProApplicationEvent` (histórico de estados), `JobAlertPref`, `JobReport` | |
| Market Match | `WeeklyMatch` (1 por conta e semana; candidatos, ranking e lacunas em JSON), `WeeklyMatchItem` (CV e mensagem por vaga) | |
| Trabalho e dinheiro | `ProWork`, `ProPlatform`, `ProSession` (horas), `FinEntry` (movimentos; **notas cifradas** `noteEnc`), `FinGoal`, `CalcSim`, `TaxProfile` | |
| Agenda | `ProReminder`, `ProReminderCategory`, `ProReminderOccurrence` | |
| Novidades 18/11 | `PlatformPulse`, `InterviewSim`, `ProCredit` (créditos dos pacotes), `HumanReview` | |
| Conta | `AppNotification`, `SubEvent` (histórico de faturação), `CancelReason` | |

**Exportar e apagar:** `ACCOUNT_TABLES` em `account-data.ts` lista todas estas tabelas; um teste falha se uma tabela nova com `accountId` ficar de fora. Exportação = um JSON com tudo (incluindo o CV em base64 e as notas decifradas).

## 5. Como a informação fica guardada

- **IDs:** strings `cuid()`, não números sequenciais (não dá para adivinhar ids).
- **Relações sem chave estrangeira:** as tabelas da app ligam-se à conta por `accountId`, mas **sem foreign key** na base de dados. Só a Academy (sessões, tokens, progresso, certificados) e algumas tabelas de conteúdo têm FK com `onDelete: Cascade`. A integridade da app depende do código (ver riscos).
- **JSON:** muita informação estruturada está em colunas JSON (perfil, versões do CV, Market Match, preferências, perfis de impostos). Flexível, mas não validado pela base de dados, só pelo código (zod).
- **Cifra em repouso:** só as notas das finanças (`FinEntry.noteEnc`) usam AES-256-GCM com a chave `APP_DATA_KEY`. Sem chave em produção, a nota não é guardada (nunca em claro). **Tudo o resto está em claro na base de dados:** CV (ficheiro e texto), perfil, candidaturas, ganhos.
- **Ficheiros dentro da base de dados:** os CV da app (`ProCvFile.fileData`) e do CV Review (`CvReview.fileData`) são guardados como `LongBlob`, não em armazenamento de ficheiros.
- **Dinheiro:** sempre em cêntimos inteiros (`amountCents`, `rateCents`), com a moeda ao lado; o valor na moeda da conta fica congelado com o câmbio do dia (`amountBaseCents`, `fxRate`).
- **Migrações:** `prisma/migrations/` + os mesmos passos em `APP_STEPS` (`src/lib/app/migration-sql.ts`), que correm sozinhos ao arrancar o servidor, só a acrescentar (nunca alteram nem apagam colunas).

## 6. Retenção e eliminação

- **Apagar conta da app** (`deleteAccountData`): apaga todas as linhas das tabelas da app; anonimiza a conta (e-mail `deleted-<id>@deleted.invalid`, nome vazio, sem palavra-passe, plano FREE, `deletedAt`); os certificados continuam válidos sem nome; `SubEvent` (faturação) fica, por obrigação legal, ligado só ao id anónimo.
- **CV Review:** o ficheiro e o texto do CV apagam-se **7 dias depois da entrega** (pagos) ou **30 dias** (nunca pagos).
- **Newsletter:** cancelar marca `unsubscribedAt` (a linha fica, para não reenviar).
- **Estatísticas de páginas** (`PageHit`): agregadas por dia, sem dados pessoais; as antigas são apagadas.

## 7. Observações e riscos (por ordem de importância)

1. **CVs e perfis em claro na base de dados.** Se alguém tiver acesso à base de dados (ou a um backup), lê CVs completos, perfis e ganhos. A cifra existe (`secret-box`) mas só se aplica às notas das finanças. *Melhoria possível:* cifrar `ProCvFile.fileData` e o texto dos CV com a mesma chave, ou guardar ficheiros fora da base de dados com cifra.
2. **Sem chaves estrangeiras nas tabelas da app.** Uma linha pode ficar "órfã" se alguém apagar uma conta diretamente na base de dados (fora do código). O código e o teste de `ACCOUNT_TABLES` cobrem a eliminação normal. *Melhoria possível:* FKs com `onDelete: Cascade` nas tabelas da app (exige uma migração cuidadosa em produção).
3. **Cinco identidades sem ligação.** Um pedido RGPD ("apaguem tudo sobre mim") tem de ser feito em cinco sítios: conta, newsletter, CV Review, lista de fundadores e, se aplicável, Telegram. Hoje a eliminação da conta não toca na newsletter nem no CV Review. *Melhoria possível:* uma rotina de admin "apagar por e-mail" que percorra as cinco tabelas.
4. **Ficheiros em `LongBlob`.** A base de dados e os backups crescem com cada CV (até alguns MB cada). Funciona com poucos utilizadores; com milhares, passa a pesar.
5. **Limites de tentativas em memória.** Reiniciar o servidor zera os contadores de IP; o bloqueio por conta (`lockedUntil`) está na base de dados e mantém-se.
6. **Token da newsletter em claro.** Quem lesse a base de dados podia gerir as preferências de qualquer subscritor (só preferências e cancelamento; nada financeiro). As sessões e os tokens da Academy já guardam só o hash.
7. **Nome histórico `AcademyLearner`.** Confunde quem lê o esquema; renomear a tabela é arriscado. Basta documentar (feito aqui).

## 8. Resumo em uma frase
Uma conta única (`AcademyLearner`) com login por palavra-passe forte (scrypt), sessões guardadas só como hash, no máximo 2 por conta, e todos os dados da app pendurados nela por `accountId`, filtrados no código. O admin é separado. Os pontos fracos são a falta de cifra nos CVs e perfis, a ausência de chaves estrangeiras e as cinco identidades por e-mail sem ligação entre si.
