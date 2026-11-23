# Auditoria de cibersegurança — SOJI App (hiring.sojistudio.com/pt/app)

Data: 2026-11-11 · Papel: Segurança (1 de 3 sessões: QA, UX, Segurança) · Autorizada pelo dono do sistema.

**Método.** Análise estática do código em `soji-studio/src` (≈ 60 server actions, ≈ 45 route handlers, auth, gate de planos, webhook Stripe, crons, admin, agentes), `npm audit --omit=dev`, inspeção dos zips de deploy (`unzip -l`, sem extrair) e verificações **passivas** em produção (`curl -I` a páginas públicas, TLS, `robots.txt`, 2 pedidos GET sem credenciais a `/api/cron/migrate` e `/.env`).
**Não feito (por regra):** nenhum fuzzing, brute force, exploração ou acesso a dados reais; **não corri a app localmente** nem testes ativos de autorização/injeção/rate limit. Tudo o que depende de comportamento em runtime está marcado como "a confirmar". Segredos não são reproduzidos (nem valores nem comprimentos além do indicado).
**Nota importante:** em produção `/pt/app/*` devolve **404** (app desligada via `app_enabled`), por isso a superfície real exposta hoje é o site público, o admin, as APIs e as server actions do CV Review/Academy/apply.

---

## 1. Resumo executivo

**Risco global: ALTO (hoje) → MÉDIO (depois de corrigir os 5 itens "antes de tudo").**

O código novo da app (`lib/app/*`, entitlements, ownership nas actions, cifra das notas financeiras, tokens com hash, sessões revogáveis, CSV seguro, escape de SQL) está **claramente acima da média** e não encontrei IDOR nem bypass de plano na análise estática. Os problemas graves estão à volta:

| # | Achado | Sev. |
|---|---|---|
| S1 | **Next.js 16.2.11 com vulnerabilidades críticas conhecidas (RCE no otimizador de imagens/`next/og`/`use cache`, DoS em Server Actions, SSRF)** — o site usa `next/image` e rotas `/og/*` | **CRÍTICO** |
| S2 | **Token da API Hostinger (literal) dentro de `.mcp.json`, enviado em `hiring-deploy-2026-11-09.zip` e `-10.zip`** | **ALTO** |
| S3 | Login de admin (NextAuth Credentials) **sem rate limit, sem lockout, sem 2FA** | **ALTO** |
| S4 | Rate limits por IP dependem do **primeiro valor de `X-Forwarded-For`** (falsificável) + limiter em memória | **ALTO** (a confirmar) |
| S5 | `submitApplication` (candidatura pública) **sem rate limit/honeypot**, grava PDFs de 5 MB na BD e dispara emails para qualquer endereço | **MÉDIO-ALTO** |
| S6 | Sem cabeçalhos de segurança (HSTS, X-Frame-Options, nosniff, Referrer-Policy, CSP real) | **MÉDIO** |
| S7 | Em produção sem provider transacional o email de verificação/reset **não é enviado** (`provider "none"`) → recuperação de conta e verificação quebradas | **MÉDIO** (funcional + segurança) |
| S8 | Trial sem exigir email verificado; enumeração de emails no registo; bloqueio de conta como DoS | **MÉDIO/BAIXO** |
| S9 | Dependências com CVE (nodemailer, zod, postcss, sharp, prisma/deepmerge…) | **MÉDIO** |

Sem achados de: SQL injection, XSS armazenado, path traversal, SSRF controlado pelo utilizador, open redirect, IDOR nas actions da app, bypass de plano.

---

## 2. Achados

### S1 — Next.js desatualizado com falhas críticas — CRÍTICO (CVSS ~9.8)
- **Evidência:** `package.json` → `"next": "16.2.11"` (instalado 16.2.11). `npm audit` lista para `next >=16.0.0 <=16.4.0`:
  - GHSA-2464-fhr4-w9xw — RCE não autenticado no Image Optimization API (SVG) — `<=16.4.0`
  - GHSA-2xp9-vwfh-vxw4 — RCE no Image Optimization (AVIF) — `<16.3.3`
  - GHSA-vcvr-r3jv-pc5j — RCE em `next/og` `ImageResponse` — `<16.3.6`
  - GHSA-673q-mjm6-r5xr — RCE em `use cache` com typed arrays — `<=16.4.0`
  - GHSA-cjq9-62q9-8jv4 — SSRF no Image Optimization; GHSA-p3m5-59mp-jv5r — DoS em Server Actions; GHSA-mcj8-r9mp-w47p / 4jqv-mc3x-m676 — cache poisoning SSG/ISR; GHSA-f87g-xv8r-7p7x — info disclosure em metadata image routes.
- **Exposição real aqui:** `src/app/og/job/[slug]/route.tsx` e `src/app/og/page/route.tsx` usam `ImageResponse` (públicos); `next/image` usado em `site-header`, `site-footer`, `partner-box`; `next.config.ts` não define `images` (otimizador ligado por omissão); Server Actions são o coração da app e do CV Review.
- **Impacto:** execução remota de código no processo Node em Hostinger → leitura de `DATABASE_URL`, `AUTH_SECRET`, SMTP, CRON_SECRET, todos os CVs/emails na BD.
- **Correção:** atualizar para a versão corrigida mais recente (o audit indica `next@16.4.6`; confirmar a última 16.x estável), `npm i next@latest-16`, reconstruir, smoke-test (já há a regra de testar páginas-chave em local antes de deploy). Mitigação enquanto não se atualiza: em `next.config.ts` `images: { unoptimized: true }` (ou `dangerouslyAllowSVG:false`, `formats:["image/webp"]`) e desativar/guardar as rotas `/og` com cache estático.
- **Estado:** corrigir **antes de qualquer outra coisa** — mesmo com a app desligada, o site público já está exposto.

### S2 — Token Hostinger literal em `.mcp.json` nos zips de deploy — ALTO (CVSS ~8)
- **Evidência:** `.mcp.json` (gitignored, mas existe no disco) tem `HOSTINGER_API_TOKEN` como valor **literal** (48 caracteres) para 6 servidores MCP; `unzip -l` mostra `.mcp.json` dentro de `hiring-deploy-2026-11-09.zip` e `hiring-deploy-2026-11-10.zip` (e o literal confirma-se ao ler o ficheiro em ambos). Os zips `hiring-deploy.zip` e `…-11-11.zip` **não** o contêm. `.env`/`.env.production` **não** aparecem em nenhum zip (bom, cumpre a regra).
- **Impacto:** quem tiver o zip (ou se foi extraído no servidor/partilhado/enviado a algum lado) controla a conta Hostinger: ficheiros, BD, DNS, domínios, VPS.
- **Correção:** (1) **rodar/revogar o token no hPanel já**; (2) trocar `.mcp.json` para referência a variável de ambiente (`"HOSTINGER_API_TOKEN": "${HOSTINGER_API_TOKEN}"`) ou guardar o token no cofre/keychain; (3) apagar os 2 zips afetados e verificar se foram extraídos no servidor (procurar `.mcp.json` na raiz da app/`public_html`); (4) script de build do zip com lista de exclusão explícita (`.env*`, `.mcp.json`, `.claude`, `.mail-outbox`, `docs`, `*.zip`) e `unzip -l | grep` como passo obrigatório (já é regra para `.env`, alargar).
- Também: `.tmp-plan.ts` e `.mail-outbox/` existem na pasta do projeto — confirmar que ficam fora dos zips (o de 11-11 está limpo).

### S3 — Admin sem proteção contra brute force nem 2FA — ALTO (CVSS ~7.5)
- **Evidência:** `src/auth.ts` (Credentials, bcrypt, `findUnique` por email, sem contador de falhas, sem limite); handler público em `src/app/api/auth/[...nextauth]/route.ts` e login em `src/app/admin/login/page.tsx`; `src/proxy.ts` exclui `/admin` e `/api` do middleware, portanto nada limita. JWT com `maxAge` por omissão (30 dias) e sem revogação. `isAdminSession()` = qualquer sessão NextAuth válida.
- **Impacto:** o admin vê CVs, candidaturas, emails de subscritores e pode `grantTestPlan`/dar créditos/apagar. Uma password fraca ou reutilizada cai por tentativa automática; as sessões roubadas valem 30 dias.
- **Correção:**
  ```ts
  // auth.ts — dentro de authorize()
  const lim = adminLoginLimit.check(`${email}|${ip}`); // createRateLimiter({limit:5, windowMs:15*60_000})
  if (!lim.ok) return null;
  // + delay constante: corre bcrypt.compare mesmo sem utilizador (hash dummy)
  ```
  e `session: { strategy: "jwt", maxAge: 8 * 3600 }`; password ≥ 16 caracteres aleatória; idealmente 2FA TOTP ou limitar `/admin` por IP/Basic-auth no hPanel (Protected Directories) e mover o admin para um path menos óbvio. Registar tentativas falhadas.

### S4 — Rate limiting assente em `X-Forwarded-For` e em memória — ALTO (a confirmar)
- **Evidência:** `senderIp()` em `lib/academy/session.ts:10`, `cv-review.ts:22`, `api/hit`, `api/applied`, `lib/rate-limit.ts clientKey()` e `lib/cv/agent-auth.ts` (allow-list de IPs dos agentes!) usam `x-forwarded-for.split(",")[0]`. O primeiro valor é o que o cliente enviar se o proxy (hcdn) **acrescentar** em vez de substituir. O limiter (`createRateLimiter`) é em memória por processo (perde-se em restart; Passenger pode ter vários processos).
- **Impacto (se falsificável):** o atacante roda um IP falso por pedido → contorna `signupLimit` (5/h), `loginLimit` (20/15 min), `forgotLimit` (5/h), limites de CV Review (por `ipHash` na BD), `/api/hit`, MCP (60/min) e **a allow-list de IP dos agentes** (mas esses ainda precisam da chave Bearer). Ao contrário, o `globalLimit` (300 signups/h, 300 forgots/h) continua a travar o volume, mas permite **esgotar** a quota e bloquear registos legítimos.
- **Como confirmar sem atacar:** ver nos logs/`EmailLog` ou com um teste local atrás de proxy qual dos valores fica à direita; ou no hPanel/Hostinger CDN documentação sobre `X-Real-IP`/`CF-Connecting-IP`.
- **Correção:** ler o IP do cabeçalho que **só o proxy** define (ex. `x-real-ip` / último elemento de XFF controlado pela hcdn) numa função única `trustedClientIp(headers)`; trocar os 5 pontos de uso. Para os limites que contam, persistir na BD (tabela `RateHit(key,windowStart,count)`) em vez de memória.

### S5 — Candidatura pública sem proteção de abuso — MÉDIO-ALTO (CVSS ~6.5)
- **Evidência:** `src/app/actions/apply.ts`: sem rate limit, sem honeypot, valida `resume.type` (declarado pelo cliente, sem verificar magic bytes `%PDF-`), sem limite de tamanho dos campos de texto, grava `resumeData` (≤5 MB) na tabela `JobApplication` e define `autoEmail: true` (confirmação e lembretes enviados para o `email` indicado, sem confirmação de posse). `serverActions.bodySizeLimit: "6mb"` em `next.config.ts` aplica-se a todas as actions.
- **Impacto:** (a) encher a BD/disco (1000 pedidos = 5 GB); (b) usar o SMTP do SOJI para enviar emails/lembretes a terceiros (spam/assédio, reputação do domínio, bloqueio Hostinger); (c) polui o admin; ficheiros não-PDF guardados e servidos ao admin (`/admin/.../resume`).
- **Correção:** reutilizar `createRateLimiter` por IP (5/h) + por email (3/dia) + `globalLimit`; honeypot como no CV Review; checar `buffer.subarray(0,5).toString()==="%PDF-"`; limites `.slice()` e regex de email igual ao `EMAIL_RE`; fazer **double opt-in** (só enviar lembretes depois de a pessoa clicar num link) ou não enviar nada para emails não verificados; purgar `resumeData` após N dias (RGPD).

### S6 — Cabeçalhos de segurança em falta — MÉDIO (CVSS ~5)
- **Evidência (produção, `curl -I`):** respostas só trazem `content-security-policy: upgrade-insecure-requests` (injetado pela hcdn). **Não há** `Strict-Transport-Security`, `X-Frame-Options`/`frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`. `next.config.ts` só define `X-Robots-Tag` e `Cache-Control`. TLS é 1.3 com certificado válido (OK).
- **Impacto:** clickjacking no login (app e admin), MIME sniffing em downloads, fuga de URLs com tokens de CV (`/cv-review/r/<token>`) via Referer a terceiros, sem defesa em profundidade contra XSS.
- **Correção** (em `headers()` de `next.config.ts`):
  ```ts
  { source: "/:path*", headers: [
    { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ]}
  ```
  e, para `/admin`, `/[locale]/app` e `/cv-review/r|pack|delete|verify`, `Referrer-Policy: no-referrer`. CSP: começar em `Content-Security-Policy-Report-Only` (scripts inline de JSON-LD/Clarity exigem nonce ou hashes) e só depois impor. Antes de HSTS `preload`, confirmar que todos os subdomínios têm HTTPS.

### S7 — Email transacional indisponível em produção — MÉDIO (funcional/segurança)
- **Evidência:** `lib/mail/transactional.ts` → `providerFromEnv` devolve `"none"` em `NODE_ENV=production` sem `TRANSACTIONAL_PROVIDER`+chave; `deliver()` devolve `ok:false` e `appSignup`/`appForgot` **ignoram** o resultado (não se vê erro ao utilizador). `.env.example` tem as variáveis comentadas.
- **Impacto:** utilizadores nunca recebem o link de verificação nem de reset (conta bloqueada sem recuperação); abre pressão para ligar à pressa. Também `sendTransactional` regista `to` completo no `EmailLog`.
- **Correção:** configurar Brevo/Resend com SPF/DKIM/DMARC antes do lançamento; falhar de forma visível (log + alerta) se o envio falhar; teste de ponta a ponta em staging.

### S8 — Contas, trial e enumeração — MÉDIO/BAIXO
1. **Trial sem email verificado** (`app-billing.ts startTrial` só usa `currentAccess`): emails descartáveis ilimitados × 7 dias de funcionalidades pagas + custo do runner de IA do Market Match (`queueTrialFirstMatch` corre logo). *Correção:* exigir `emailVerifiedAt`, 1 trial por impressão de pagamento quando houver Stripe, limite de contas por IP/dispositivo, `seatCap` já ajuda.
2. **Enumeração de emails** em `appSignup` (`error: "exists"`) — contrasta com `appForgot`, que responde igual. Risco baixo (padrão comum); aceitável se houver rate limit real (S4). Alternativa: resposta neutra "se for novo, enviámos um email".
3. **Bloqueio de conta como DoS:** 5 falhas bloqueiam a vítima 15 min (`MAX_FAILS/LOCK_MS`), qualquer pessoa pode fazê-lo a qualquer email. Mitigar com limite por IP+email e bloqueio progressivo só para o par.
4. **`startTrial`/`joinWaitlist` e outras actions não chamam `appVisible()`**: com a app "desligada" uma conta existente ainda as pode invocar diretamente. Baixo; centralizar `requireApp()` num wrapper de todas as actions.
5. **Sessão de 90 dias** (`SESSION_DAYS`) sem expiração por inatividade nem re-autenticação para ações sensíveis (apagar conta pede o email, não a password). *Correção:* pedir password em `deleteMyAccount`, e na troca/export de dados; expirar sessões inativas (30 dias).
6. Cookie `acad_s`: `httpOnly`, `secure` (prod), `sameSite=lax` — bom; não usa prefixo `__Host-` (melhoria opcional).

### S9 — Dependências — MÉDIO
`npm audit --omit=dev`: 13 vulnerabilidades (1 crítica = Next, 11 altas, 1 moderada). Relevantes para este código:
- **nodemailer ≤10.1.3** (direto, instalado 8.0.11): bypass de allow-list IDN/Punycode e `resolveContent` com acesso a ficheiros/URLs — a app envia emails com destinatários vindos do utilizador (`apply`, `followup`, `cv-review`). Atualizar.
- **zod <4.6.6** (direto): esgotamento de memória em coleções grandes — usado em validadores públicos (`app-profile`, `publish`, `cvDocSchema`). Atualizar + limitar `.max()` em arrays.
- **next-auth (beta) → @auth/core → nodemailer**; **prisma → @prisma/config → deepmerge-ts**; **postcss, source-map-js, sharp, nanoid**: sobretudo build/transitivos; sharp relevante para o otimizador de imagens (S1).
- **Correção:** `npm audit fix` (zod, source-map-js, nanoid, fast-uri), `npm i next@… nodemailer@latest`; rever next-auth beta (fixar versão e acompanhar). Adicionar `npm audit --omit=dev --audit-level=high` à checklist de deploy.

### S10 — Outros pontos (baixos / informativos)
| Id | Achado | Evidência | Correção |
|---|---|---|---|
| S10.1 | Comparação de `CRON_SECRET` com `!==` (não constant-time) e aceite em header de pedido GET/POST | `api/cron/*` (`req.headers.get("x-cron-secret") !== secret`) | Usar `timingSafeEqual` (já existe `publish-auth.ts`); segredo ≥ 32 aleatórios; rodar periodicamente |
| S10.2 | `PUBLISH_API_KEY` única dá controlo total de vagas/artigos/candidaturas; `referralUrl` aceita qualquer esquema (`z.string().url()` aceita `javascript:`/`data:`) e `/go/[token]` redireciona para ele | `api/publish/jobs/route.ts:25`, `go/[token]/route.ts:22` | `z.url({protocol:/^https?$/})`; chaves separadas por função; allow-list de hosts de parceiros |
| S10.3 | `/api/cv/*` e `/api/app/agent/*` com Bearer + allow-list por IP (S4) e 404 a quem não tem chave — bom desenho; allow-list depende de XFF | `lib/cv/agent-auth.ts` | corrigir S4; chaves ≥ 32 chars |
| S10.4 | Conteúdo de utilizador entra no runner de IA (perfil → agente Market Match); está redigido (`redactForAgent`), e o resultado é validado por schema (`runnerResultSchema`, `max()` em tudo) — risco de *prompt injection* via descrição de vaga ou perfil: o agente só pode devolver CVs/mensagens, mas **mensagens/CVs gerados são mostrados e exportados ao utilizador** | `lib/app/weekly/service.ts`, `core.ts` | tratar saída como não confiável (renderizar sempre como texto; nunca HTML), validar URLs, instruções do agente a ignorar texto da vaga |
| S10.5 | Logs: `console.error` de erros com `e.message` (ok); `EmailLog.to` guarda email completo; `AdminAccessLog` regista acessos (bom) | `transactional.ts` | política de retenção (90 dias) |
| S10.6 | Páginas de token público (`/cv-review/r/<token>`, `done/<token>`, `stop/<token>`): tokens de 24 bytes aleatórios (bom), `X-Robots-Tag: noindex`, mas sem `Referrer-Policy: no-referrer` | `next.config.ts` | S6 |
| S10.7 | Migrações automáticas ao arrancar (`instrumentation.ts`): são aditivas e idempotentes; falha não derruba a app (bom) mas corre SQL de DDL com o utilizador da app | `lib/migrate.ts` | usar utilizador com menos privilégios em runtime (sem `DROP`); manter `MIGRATE_ON_START=off` quando não é necessário |
| S10.8 | `/api/cron/migrate` responde 404 sem segredo (confirmado passivamente); `/.env` → 403 (confirmado) | `curl` | OK |
| S10.9 | `go/[token]` regista clique com GET (idempotente) e filtra HEAD — bom | `go/[token]/route.ts` | — |
| S10.10 | Rotas públicas `POST /api/jobs/by-slugs` (100 slugs/pedido, sem limite) e `GET /api/experiments` | `api/jobs/by-slugs/route.ts` | rate limit leve (DoS barato de BD; já houve exaustão do pool em 2026-11-07) |

---

## 3. O que está bem feito

- **Autorização das actions da app:** todas passam por `requireFeature()`/`currentAccess()` e **filtram por `accountId`** (`own()`, `findFirst({ id, accountId })`, `deleteMany({ id, accountId })`) — verificado em `app-applications`, `app-cv`, `app-cv-check`, exports (`cv/[id]/export`, `applications/export`, `finance/export`, `settings/export`). Plano **lido da BD em cada pedido** (`entitlements-server.ts`), nunca do cliente; plano desconhecido → FREE (`asPlan`); margem de 2 dias para webhooks.
- **Sessões:** valor aleatório de 32 bytes, só o **hash** guardado, httpOnly+Secure+SameSite=Lax, máximo 2 sessões, revogação em logout/reset/apagar conta, `revokeAllSessions` após reset de password. Sem fixação (novo token em cada login).
- **Passwords:** scrypt com salt, normalização NFKC, tempo constante e trabalho feito mesmo para utilizador inexistente; limite de tamanho; bloqueio por conta.
- **Tokens de email/reset:** 32 bytes, hash na BD, uso único, expiração (1 h reset, 24 h verificação), invalidação dos anteriores, reset limpa o bloqueio e **verifica** o email (anula pré-registo malicioso).
- **Open redirect:** `safeNext()` só aceita caminhos `/app…`.
- **Dados:** notas financeiras cifradas AES-256-GCM (`secret-box.ts`; sem chave em produção não grava); export CSV com neutralização de fórmulas; export "os meus dados" e **apagar conta** (cancela Stripe antes de apagar dados).
- **Stripe:** webhook com assinatura sobre o corpo cru (`constructEvent`), **idempotência** por `StripeEvent.id` (com rollback se falhar), valor sempre calculado no servidor (`academyPrice`), `client_reference_id` do servidor, `confirmAcademyCheckout` confirma na API Stripe e verifica que a sessão pertence ao utilizador, `updateMany(... paidAt:null)` para transição atómica.
- **Injeção:** Prisma tipado; todos os `*Unsafe` raw usam parâmetros `?` (colunas/limites são constantes internas); JSON-LD escapa `<`; markdown via `react-markdown`/`marked` sem `rehype-raw`; sem `eval`/`child_process`; SSRF: `fetch` só para hosts fixos.
- **Uploads CV:** tamanho 5 MB, deteção de tipo por conteúdo (`extractFile`), PDF com timeout e máx. 6 páginas, DOCX com proteção contra zip bomb e macros (`vbaProject.bin`), ficheiros guardados na BD e servidos ao admin só como `attachment` com `nosniff`.
- **Anti-abuso CV Review:** limites por IP-hash/email/dia na BD, tope diário global, honeypot, consentimento explícito, IP só em HMAC diário.
- **Segredos:** `.env*` no `.gitignore`; nenhum `.env` nos 4 zips de deploy; `.env.production` mínimo; endpoints de agentes/cron respondem 404 sem chave; chave de publicação com `timingSafeEqual`.
- **Admin:** todas as server actions chamam `requireAdmin()` próprio (não dependem só do layout); `AdminAccessLog` para ações sobre subscritores.
- **Produção:** TLS 1.3, `X-Powered-By` removido, `/app` e `/admin` em `robots.txt`, app fechada até ligar.

---

## 4. Checklists

### 4.1 Antes de ligar o Stripe (subscrição 19 €/mês)
- [ ] **S1** Next atualizado; `npm audit --omit=dev --audit-level=high` limpo.
- [ ] Usar **chaves restritas** (`rk_live_…`) com permissões mínimas; chaves live só em env do servidor; separar modo teste/live (já há `stripeTestMode()`).
- [ ] Endpoint do webhook separado para a app (`/api/webhooks/stripe` já trata CV/Academy): handlers para `checkout.session.completed` (subscription), `customer.subscription.created/updated/deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`. **Hoje não há nenhum handler de subscrição** nem preenchimento de `stripeSubId`/`currentPeriodEnd`/`plan`.
- [ ] Plano mapeado **só a partir de dados Stripe** (`subscription.status`, `current_period_end`, `price.id` conferido contra uma lista fixa de Price IDs no servidor) — nunca de `metadata` enviada pelo browser nem de parâmetros do URL de retorno. Ao criar a Checkout Session usar `client_reference_id = account.id` e `customer` já associado; ignorar eventos cujo customer não corresponda a uma conta.
- [ ] Ordem/idempotência: manter `StripeEvent` (já existe); tratar eventos fora de ordem comparando `event.created`/estado atual obtido com `subscriptions.retrieve`; transições com `updateMany` condicional.
- [ ] Impedir **trial repetido** e dupla subscrição (verificar `stripeSubId` antes de criar Checkout); Customer Portal para cancelar (não construir cancelamento próprio).
- [ ] Rever janela `WEBHOOK_GRACE_MS` (2 dias) e o que acontece se o webhook falhar: alerta se `StripeEvent` falhar 500 repetido.
- [ ] Reembolso/disputa: degradar acesso e invalidar sessões de premium (não só flag).
- [ ] Segredo do webhook rodado e guardado fora do código; teste com Stripe CLI (`stripe trigger`) em staging; testar assinatura inválida → 400.
- [ ] Verificação de email obrigatória antes de pagar (já exigido na Academy; replicar na app).
- [ ] Páginas legais (termos, privacidade, política de reembolso, direito de retratação 14 dias para digital) aprovadas.

### 4.2 Antes do lançamento público
- [ ] **S1, S2, S3, S4, S5, S6, S7** resolvidos; token Hostinger rodado.
- [ ] Email transacional real com SPF/DKIM/DMARC (S7) e teste de verificação/reset/convite.
- [ ] Teste local **ativo** (que não fiz): matriz de autorização com 2 contas × (FREE, TRIAL, ACTIVE, PAST_DUE, CANCELED_UNTIL_END, read-only) × cada action/rota; IDs de outro utilizador; reenvio de formulários; uploads maliciosos (PDF com JS, DOCX com macros, 5 MB+1, MIME falso); rate limit com e sem `X-Forwarded-For` forjado.
- [ ] `APP_DATA_KEY` definida em produção (≥ 32 caracteres aleatórios), guardada em cofre; plano de rotação (a cifra atual `v1` não tem identificador de chave — acrescentar `kid` antes de ter dados).
- [ ] `CRON_SECRET`, `AUTH_SECRET`, `CV_AGENT_API_KEY`, `APP_AGENT_API_KEY`, `PUBLISH_API_KEY` ≥ 32 chars aleatórios, distintos, rodados na data de lançamento.
- [ ] Utilizador MySQL da app sem privilégios DDL em runtime; backups cifrados e testados; BD não acessível remotamente (sem "Remote MySQL").
- [ ] Política de retenção/RGPD: apagar `resumeData` de candidaturas após N dias, `ProCvFile` ao apagar conta (já), `EmailLog` 90 dias, DPA com Brevo/Resend/Stripe/Hostinger, registo de tratamentos, aviso de que CVs são enviados a um agente de IA (já redigidos).
- [ ] Monitorização: alertas para 5xx, picos de signups/forgots, falhas de webhook, falhas de email; logs sem PII.
- [ ] Cookies: manter só os essenciais sem consentimento; banner para analytics (Clarity/GA).
- [ ] Higiene do deploy: lista de exclusão do zip + `unzip -l` automático; apagar zips antigos; nada de `.mcp.json`, `.env*`, `docs/`, `.claude/` no servidor; permissões de ficheiros 600 para env; `git`/`.git` fora do servidor.
- [ ] Pen-test leve de repetição depois das correções (esta auditoria foi sobretudo estática).

---

## 5. Lista priorizada de correções

| Prioridade | Ação | Esforço | Ref. |
|---|---|---|---|
| **P0 — hoje** | Rodar/revogar o token Hostinger; apagar zips `…-11-09` e `…-11-10`; tirar o literal de `.mcp.json`; confirmar que `.mcp.json` não está no servidor | 20 min | S2 |
| **P0 — hoje** | Atualizar Next.js para a versão corrigida, rebuild, smoke-test, deploy; mitigação temporária das imagens/OG | 1–2 h | S1 |
| **P1 — esta semana** | Rate limit + lockout + sessão curta no admin (e 2FA/IP allow-list) | 2 h | S3 |
| **P1** | Função única `trustedClientIp()` e confirmar comportamento da hcdn; passar limites críticos para BD | 3 h | S4 |
| **P1** | Proteger `submitApplication` (rate limit, honeypot, `%PDF-`, limites, double opt-in) | 2 h | S5 |
| **P1** | Cabeçalhos de segurança (HSTS, nosniff, frame, referrer, permissions) + CSP em report-only | 1 h | S6 |
| **P1 — antes de abrir a app** | Email transacional configurado e testado; tratar falha de envio | 2–3 h | S7 |
| **P2** | `npm audit fix`, nodemailer/zod atualizados; auditoria na checklist de deploy | 1 h | S9 |
| **P2** | Trial exige email verificado; resposta neutra no registo; lockout por par IP+email; `requireApp()` em todas as actions; password para apagar conta | 3 h | S8 |
| **P2** | `timingSafeEqual` nos crons; `referralUrl` só `https`; chaves separadas por função | 1 h | S10.1–.2 |
| **P3** | Rate limit em `/api/jobs/by-slugs`; saída do agente tratada como texto; retenção de logs/CVs; DDL fora do utilizador de runtime; `kid` na cifra | 4–6 h | S10 |
| **Antes do Stripe** | Checklist 4.1 (handlers de subscrição, Price IDs fixos, portal, testes com Stripe CLI) | 1–2 dias | 4.1 |

---

## 6. Limitações desta auditoria
- Não testei dinamicamente (sem app local/BD de teste) — a ausência de IDOR/bypass vem de leitura de código; recomendo a matriz de testes da secção 4.2.
- Não li exaustivamente `academy-*` (exame, certificado, vouchers), `cv-rebuild/cv-flow`, templates de email e todas as páginas `app/(site)`; não encontrei sinais de risco nos pontos amostrados (token público do certificado, vouchers com código aleatório).
- Não verifiquei configuração do hPanel (PHP/Passenger, permissões de ficheiros, acesso remoto MySQL, SSH, backups) nem DNS (SPF/DKIM/DMARC).
- Comportamento de `X-Forwarded-For` atrás da hcdn por confirmar (S4).

---

## 7. Correções aplicadas (2026-11-11, local; deploy no zip `hiring-deploy-2026-11-11-sec.zip`)

| Ref | Estado | O que mudou |
|---|---|---|
| S1 | Feito | `next` 16.4.6 (+ `eslint-config-next`), `next-intl` 4.15. `engines.node >=22`. |
| S2 | Parcial | Zips 11-09 e 11-10 movidos para o Lixo; zips novos excluem `.mcp.json`. **Falta (Pedro):** rodar o token no hPanel, depois `.mcp.json` com `${HOSTINGER_API_TOKEN}`, esvaziar o Lixo. A pasta da app Node no servidor não é listável pela API (o `public_html` só tem `.htaccess`). |
| S3 | Feito (sem 2FA) | `src/auth.ts`: 5 tentativas/15 min por email, 20 por IP, 100 globais; bcrypt corre mesmo sem utilizador; sessão de 8 h; falhas registadas sem password. 2FA/IP allow-list por fazer. |
| S4 | Feito, inativo até configurar | `src/lib/client-ip.ts` `trustedClientIp()` em todos os pontos (rate limits, CV Review, Academy, agentes, MCP). Sem `TRUSTED_PROXY_HOPS`/`CLIENT_IP_HEADER` mantém o comportamento antigo (primeiro valor), para não pôr todos os visitantes atrás do IP do proxy. Diagnóstico admin: `/api/admin/ip-check`. Limites persistidos na BD: por fazer. |
| S5 | Feito (sem double opt-in) | `submitApplication`: honeypot, 5/h por IP (200/h global), 3/dia por email, regex de email, limites de tamanho, verificação `%PDF-`. |
| S6 | Feito (sem CSP) | HSTS (sem includeSubDomains), nosniff, X-Frame-Options SAMEORIGIN, Referrer-Policy, Permissions-Policy; `no-referrer` em admin, app e páginas com token. |
| S7 | Pendente (Pedro, APP-002) | Falhas de envio já são registadas (`[app mail] failed`). |
| S8.1/8.4 | Feito | `startTrial` exige email verificado quando há fornecedor de email e `appVisible()`; `joinWaitlist` idem. |
| S9 | Parcial | nodemailer 10.5, zod 4.6.7, `npm audit fix`. `.npmrc` `legacy-peer-deps=true` (next-auth beta declara nodemailer ≤8 como peer opcional; não o usa). Restam 3 altas em `prisma`→`@prisma/config`→`deepmerge-ts` (CLI de build, não runtime; corrigir = Prisma 7). |
| S10.1 | Feito | `cronSecretOk()` (timingSafeEqual) nos 7 crons. |
| S10.2 | Feito | `referralUrl` só http(s). |
