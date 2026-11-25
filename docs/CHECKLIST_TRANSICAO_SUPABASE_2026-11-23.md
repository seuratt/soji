# Checklist · Transição da SOJI App para o Supabase (produção)

Criado a 23/11/2026. Spec base: `ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19.md` (§21).

**Regra fixa:** o site público (vagas, candidaturas, CV Review, blog, admin) fica sempre no MySQL da Hostinger. Só a SOJI App e a Academy mudam de base de dados.

**Nada avança sem o "sim" do Pedro:** cada fase marcada com 🔒 precisa de um "sim" explícito antes de começar.

---

## 0. Estado atual (verificado a 23/11)

| Item | Estado |
|---|---|
| Projeto Supabase `wecmvpibpwvdrvgmythb` (eu-west-1, Postgres 17) | ✅ existe, acessível pelo MCP |
| Variáveis no `.env` local: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_DB_URL`, `SUPABASE_DB_DIRECT_URL` | ✅ preenchidas |
| Tabelas no Supabase remoto (antes de 23/11) | ⚠️ 44 de 51. Faltam 7 tabelas novas do Codex: `AppAuthSession`, `AppDataCleanup`, `FinStatement`, `JobMirror`, `JobTranslationMirror`, `MatchFeedback`, `stripe_events`. Também podem faltar colunas novas, como `founderWindowEndsAt`, `entryJobSlug` e `trialCoverage`. |
| RLS | ✅ ligado nas 45 tabelas que existem |
| Bucket `cv-files` (privado) | ✅ existe |
| `APP_DATA_KEY` (chave de cifra dos CVs) | ❌ não está no `.env` |
| `APP_DB` | ❌ não definido (por omissão = `mysql`) |
| Código pode falar com o Supabase remoto? | ❌ **Ainda não.** `usingAppPostgres()` só aceita Postgres **local** (localhost) e recusa sempre em produção. O Codex testou tudo contra um Postgres local, nunca contra o remoto. |
| Cron `jobs-mirror` em produção | ❌ devolveria 404, porque depende de `usingAppPostgres()` |
| Variáveis do Supabase na Hostinger | ❌ ainda não existem |

---

## Fase A · Deploy de tudo com `APP_DB=mysql` ✅ DEPLOYED 23/11 10:42 UTC (build 01a207fb, zip `hiring-deploy-2026-11-23-supabase-a.zip`)

Verificado em produção: páginas 200 (/pt/academy 404 = Academy desligada, esperado), /en → 308, cron mirror 404 sem segredo, CTA novo na página de vaga, migrações MySQL do arranque aplicadas (24 passos), 0 erros/avisos nos logs.


O objetivo é pôr em produção todo o código feito desde 18/11 (último deploy `01a1efd3`) **sem mudar o comportamento**.

### A1. Preparação (local)
- [ ] `npx tsc --noEmit` sem erros
- [ ] `npx vitest run`: 875+ testes passam
- [ ] `npm run build` OK; apagar `.next/standalone/.env*` depois do build
- [ ] Teste local ao build de produção (porta 3100), sem `.env.production` no standalone:
  - páginas `/`, `/pt`, `/jobs/<slug>`, `/pt/jobs/<slug>`, `/pt/pro`, `/pt/cv-review`, `/pt/academy`, `/blog`
  - `/app/login`, `/pt/app/register`, `/pt/app` (conta de teste), `/pt/app/prepare`, `/pt/app/finance/statement`, `/pt/app/matches`
  - `/en/...` → 308 para a versão sem prefixo, a manter a query
  - aplicar e candidatar numa vaga (fluxo do site) → 200
- [ ] Confirmar que as migrações MySQL novas estão todas em `APP_STEPS` (teste `migration-monthly-value.test.ts` + os existentes)
- [ ] Confirmar `app_enabled` e `app_billing_enabled` = OFF na BD de produção (não mudar)

### A2. Zip
- [ ] `sh scripts/make-deploy-zip.sh ../hiring-deploy-2026-11-XX-supabase-a.zip`
- [ ] `unzip -l` → zero `.env*`, `.mcp.json`, `docs/`, `.agents/`, `.claude/`, `src/generated/`, `scripts/.*`
- [ ] O script não encontra segredos dentro dos ficheiros

### A3. Variáveis na Hostinger
- [ ] **Não** acrescentar ainda nenhuma variável do Supabase. `APP_DB` fica ausente (= mysql).
- [ ] Atenção: a API da Hostinger **substitui todas** as variáveis de uma vez. Ler a lista atual antes de mexer.

### A4. Deploy e verificação
- [ ] Deploy à hora de menos tráfego
- [ ] Ver os logs do build até `completed`
- [ ] No arranque, as migrações `APP_STEPS` correm sem erro (ver logs)
- [ ] Testar em produção as mesmas páginas de A1, com `curl -I` e no browser
- [ ] Fazer uma candidatura de teste a uma vaga → aparece no admin
- [ ] Publicar ou editar uma vaga pela API de publicação → OK (o hook do espelho é ignorado em produção, sem erro)
- [ ] Ver `/admin` → páginas de erros e de envios sem novidades durante 24 h
- [ ] Vigiar 7 dias: erros 500, tempo de resposta, candidaturas/dia em linha com a semana anterior (GA4)

---

## Fase B · Espelho de vagas para o Supabase 🔒

> **Nota importante:** o cron que existe copia **só as vagas** (`Job` + traduções) do MySQL para o Supabase. Não copia contas, CVs, finanças nem candidaturas da app. Esses dados mudam **uma única vez**, no corte (fase E), com o script de migração. Não recomendo uma cópia contínua de dados pessoais. Ficaríamos com duas cópias vivas de CVs e dados financeiros, sem nenhuma vantagem, e com mais risco RGPD.

### B1. Código ✅ feito a 23/11
- [x] Separar o espelho do `usingAppPostgres()`: interruptor próprio `JOBS_MIRROR=1`, que permite ligar ao Supabase **remoto** só para o espelho de vagas
- [x] O espelho continua a **só ler** do MySQL e a **só escrever** em `JobMirror` / `JobTranslationMirror`
- [x] Se o Supabase falhar, a publicação de vagas no site **não pode falhar**: try/catch + desiste ao fim de 5 s; o cron repara depois.
- [x] Cópia por lotes de 100 (cada lote relê o MySQL dentro do lock). Medido de Lisboa: 47 vagas em 1,3 s (antes 10,2 s); 2.ª corrida 0 cópias em 0,4 s. Estimativa para ~2000 vagas: ~15 s.
- [x] Cron `/api/cron/jobs-mirror`: 404 se desligado, 503 se o Supabase falhar (sem detalhes)
- [x] Testes: `src/lib/jobs-mirror.test.ts` (7) + teste real contra o Supabase remoto (cópia total, incremental, apagar). 882 testes, build OK.

### B2. Schema remoto ✅ feito a 23/11
- [x] Aplicar ao Supabase remoto as migrações em falta (7 tabelas + colunas novas), com RLS ligado em cada tabela nova
- [x] `prisma migrate deploy` aplicou as 4 migrações em falta (o remoto estava vazio, 0 contas). `get_advisors`: só INFO esperados (RLS sem políticas = acesso só pelo servidor; índices por usar = BD vazia)
- [x] `prisma migrate diff` remoto vs schema: vazio (51 modelos iguais)
- Nota: o espelho remoto tem agora as 47 vagas da BD **local** (teste). O 1.º cron em produção substitui-as pelas reais.

### B3. Variáveis na Hostinger ✅ (Pedro, 23/11: SUPABASE_DB_URL, SUPABASE_DB_DIRECT_URL, SUPABASE_SECRET_KEY, JOBS_MIRROR, APP_DATA_KEY; sem APP_DB)
- [ ] Acrescentar só: `SUPABASE_DB_URL` (session pooler, porta 5432), `SUPABASE_DB_DIRECT_URL`, `JOBS_MIRROR=1`
- [ ] Ainda **sem** `APP_DB=supabase`
- [ ] Novo build (o Next lê variáveis no build)

### B4. Cron e verificação
- [x] Corrida manual em produção 23/11: 1312 vagas (635 ativas) + 8628 traduções em 6,2 s; 47 vagas de teste removidas; 2.ª corrida 0 cópias em 1,4 s
- [x] Cron criado 23/11 (uid LmlvF9g3NG): `7,22,37,52 * * * *` → /api/cron/jobs-mirror
- [ ] Cron na Hostinger: `POST /api/cron/jobs-mirror` com `x-cron-secret`, de 15 em 15 min
- [ ] Primeira corrida: contagem de vagas no Supabase = contagem no MySQL
- [ ] Publicar uma vaga de teste → aparece no espelho em ≤ 15 min; apagá-la → desaparece
- [ ] 7 dias sem erros no cron

---

## Fase C · Ensaio com cópia de produção (só local) 🔒

- [x] Exportar um dump da BD de produção para local (nunca para o repo; apagar no fim). Feito a 25/11 a partir do backup Hostinger de 24/11 20:58 (`u226701972_soji_hiring`, 809 MB comprimido). Apagado no fim.
- [x] Postgres local limpo com o schema do Supabase
- [x] `scripts/migrate-to-supabase.ts` → copia as tabelas da app/Academy
- [x] `scripts/verify-supabase-copy.ts` → contagens + amostras iguais em 100%
- [ ] Os CVs ficam cifrados (AES-256-GCM) no bucket de teste; abrir 3 CVs pela app → OK
- [ ] Testar a app local contra a cópia: login, candidaturas, finanças, Market Match, Academy, certificados, lugar de fundador
- [x] Medir quanto tempo demora a cópia: 4 s de cópia, 2 s de verificação e menos de 1 s para os CVs.
- [x] Repetir até passar 2 vezes seguidas sem diferenças (2/2, 0 diferenças)
- [ ] Gerar `APP_DATA_KEY` (32 bytes aleatórios), guardar no gestor de passwords **e** na Hostinger. Sem ela não há CVs. Nunca no repo nem no chat.

---

## Fase D · Interruptor de produção (código) 🔒

- [x] Substituir o bloqueio `NODE_ENV === "production"` em `usingAppPostgres()` por um interruptor explícito, `APP_DB_PROD_ALLOWED=1`
- [x] Permitir o host remoto do Supabase (pooler) apenas quando esse interruptor estiver ligado
- [x] Manter: o site público usa **sempre** o MySQL, qualquer que seja o `APP_DB`
- [x] Webhook do Stripe: os eventos da app vão para o Postgres e os do site continuam no MySQL (`stripe_events` na mesma transação que o efeito)
- [x] Modo de manutenção só para a app e a Academy (D18): páginas da app mostram "Voltamos em X min", as escritas devolvem 503, e o site não é tocado
- [ ] Testes de tudo isto + deploy com os interruptores **desligados** (igual à fase A)

---

## Fase E · Corte 🔒

### Antes
- [ ] Hora de menos tráfego escolhida pelo GA4 (por hora e por dia da semana)
- [ ] Backup completo do MySQL de produção (Hostinger) + dump local cifrado
- [ ] Stripe em modo de teste OK (checkout, webhook, reconciliação)
- [ ] Google OAuth real configurado para o domínio (se for usado no lançamento)
- [x] Mensagem de manutenção pronta em EN/PT/ES (no código, 25/11)
- [x] ⚠️ **OBRIGATÓRIO** (Pedro confirmou a 25/11 que já está feito). No Supabase de produção (`wecmvpibpwvdrvgmythb`), em Authentication › URL Configuration:
  - Site URL = `https://hiring.sojistudio.com`;
  - em Redirect URLs, juntar `https://hiring.sojistudio.com/auth/callback**`.
  Sem isto, o link de confirmação do email vai para o localhost. Confirmar com um registo de teste logo a seguir ao corte.

### Durante (alvo: 15 a 30 min)
1. [ ] Ligar o modo de manutenção da app/Academy
2. [ ] Cópia final: `migrate-to-supabase.ts`
3. [ ] `verify-supabase-copy.ts` → 100%. **Se falhar: parar e desligar a manutenção, sem mudar nada.**
4. [ ] Variáveis na Hostinger: `APP_DB=supabase`, `APP_DB_PROD_ALLOWED=1`, `APP_DATA_KEY`, `SUPABASE_SECRET_KEY` + build
5. [ ] Testes: login, ver candidaturas, abrir um CV, criar uma entrada de finanças, Academy, certificado público
6. [ ] Desligar o modo de manutenção

### Durante todo o corte
- [ ] O site, as vagas e as candidaturas continuam a funcionar. Testar uma candidatura **durante** a manutenção.

---

## Fase F · Rede de segurança (30 dias)

- [ ] Tabelas da app no MySQL ficam **congeladas** (nenhuma escrita) durante 30 dias
- [ ] Rollback documentado: `APP_DB=mysql` + build → cerca de 1 min. O que foi escrito no Supabase depois do corte volta com `scripts/rollback-to-mysql.ts` (APP-137, ensaiado localmente):
  1. Fechar escritas: `app_enabled` OFF (ou manutenção) para a cópia não correr com a App a escrever.
  2. `npx tsx scripts/rollback-to-mysql.ts` (simulação: conta o que muda) e depois `--apply`.
  3. Ordem: copia primeiro os recibos de auditoria pendentes (outbox), depois cria/atualiza por id em ordem de dependências, e no fim apaga do MySQL o que foi eliminado no Supabase (filhos antes de pais). Contas nunca são apagadas (anonimizadas dos dois lados). Espelhos de vagas ficam de fora (o MySQL é a fonte).
  4. Passwords: o hash MySQL fica só para quem ainda tem `LegacyCredential` (nunca entrou no Supabase). Quem entrou ou se registou no Supabase fica sem hash no MySQL e usa "Esqueci a password".
  5. Correr a cópia duas vezes: a segunda tem de dar 0 criadas, 0 alteradas, 0 apagadas.
  6. Só então `APP_DB=mysql` + build. Hoje o guarda do script só aceita as bases locais de ensaio; correr em produção exige o "sim" do Pedro e uma alteração revista do guarda.
- [ ] Vigiar diariamente na 1.ª semana: erros, logins, webhooks do Stripe, avisos do Supabase (`get_advisors`)
- [ ] Ao dia 30, com o "sim" do Pedro: backup final das tabelas da app no MySQL e depois apagá-las

---

## ⚠️ Descoberta 23/11 · E e G não se podem separar

A migração do Supabase remove as passwords (`passwordHash`) e o script de cópia cria cada conta no **Supabase Auth sem password**. Ou seja, depois do corte (E), o login antigo deixa de existir para a app: as contas existentes têm de **definir uma password nova** (e-mail de reposição ou link mágico) logo no corte. Opções a decidir antes de E:
1. Juntar E e G: no corte, enviar a todas as contas o e-mail "Define a tua password" (texto aprovado + "sim" para enviar).
2. Importar os hashes atuais para o Supabase Auth (só se o formato scrypt for aceite; a verificar). Evita o e-mail, mas exige código novo.
Enquanto houver poucas contas reais (app ainda OFF), a opção 1 é a mais simples.

## Fase G · Supabase Auth 🔒

- [ ] Ligar `APP_SUPABASE_AUTH=1` só depois de F estar estável
- [ ] Contas existentes: e-mail a pedir para definir uma nova password (texto aprovado pelo Pedro; envio só com "sim")
- [ ] Voucher da Academy para contas só com Auth
- [ ] Login antigo continua a funcionar em paralelo durante um período de transição
- [ ] Testar o fluxo de reposição da password, o login social e a sessão em vários dispositivos

---

## O que falta para começar a fase A
Nada de código. Só o "sim" do Pedro para o deploy.

## O que falta para a fase B
1. ~~Código do interruptor `JOBS_MIRROR` (B1)~~ ✅
2. ~~Schema remoto (B2)~~ ✅
3. Deploy (fase A já inclui o código B1) + variáveis na Hostinger (B3) + cron (B4)

## Atualização 23/11 (noite) · decisões e ensaio local

- **E+G desbloqueado:** Pedro escolheu a opção B (importar passwords). A migração copia o hash scrypt para `LegacyCredential` e `adoptLegacyPassword` passa-o para o Supabase Auth no primeiro login. Testado no ensaio local.
- **Supabase local:** `supabase start` (portas 554xx, `supabase/config.toml`) e `scripts/test-integration.sh` correm todas as suites mais o ensaio do corte. A fase C pode ser feita com uma cópia da produção.
- **Migrações Supabase novas, por aplicar na produção:** `20261123200000_invites_external_audit_outbox`, `20261123210000_legacy_credential`, `20261123220000_cleanup_audit_kinds`. A última corrige um bug: eliminar uma conta com pedidos de suporte falhava em Postgres.
- **Antes do deploy:** `APP_ADMIN_BOOTSTRAP_EMAILS` na Hostinger e um cron `POST /api/cron/app-support` (envios, cópia da auditoria e limpezas).

## Atualização 24/11 · backoffice completo (APP-135 a 147)

Todos os tickets do plano de backoffice estão em REVIEW no ramo `feat/backoffice-support-accounts`. Antes do deploy, além do que já está acima:

- [ ] Aplicar no Supabase de produção, por ordem, as migrações pendentes: `20261123200000_invites_external_audit_outbox`, `20261123210000_legacy_credential`, `20261123220000_cleanup_audit_kinds`, `20261124090000_pro_grant`, `20261124120000_billing_state`, `20261124140000_service_message`, `20261124160000_support_incidents`, `20261124180000_subscription_change`. No MySQL as tabelas e colunas novas entram sozinhas pelos `APP_STEPS` no arranque.
- [x] Não é preciso `APP_ADMIN_BOOTSTRAP_EMAILS`: sem ela, o bootstrap usa `ADMIN_EMAIL` (`15cf622`).
- [x] Cron `POST /api/cron/app-support` (25/11, a cada 5 min, uid `looK7c5E6b`) (copia recibos de auditoria e trata limpezas pendentes).
- [ ] Stripe live: confirmar que existem os preços mensal e anual de cada grupo (19/190, 24/240, 29/290 e regionais) no produto `prod_VcBFPioSlqq5eR`, porque a mudança de cadência procura o par do mesmo grupo. Sem o par, a ficha diz "Não existe o preço equivalente".
- [ ] Webhook Stripe live com os eventos `customer.subscription.*`, `invoice.paid`, `invoice.payment_failed`, `checkout.session.*`.
- [x] Contas com o antigo "plano de teste" (`plan = ACTIVE` sem `stripeSubId`) em produção: decidir se passam a PRO oferecido (origem TEST) ou a FREE.
- [ ] Sandbox: `SOJI_STRIPE_SANDBOX=1 sh scripts/test-integration.sh` com `.env.stripe-test` (chave de teste, fora do git) volta a validar APP-138/139/147 contra o Stripe de teste.
- [x] APP-140 em REVIEW (25/11), ver `soji-app/QA_F1.md`.


## Atualização 25/11 · Código da transição (fase D) e QA da F1

O código da fase D está feito no commit `bf81724` e as correções da QA no `ca073ee`, com testes. Falta o deploy com os interruptores **desligados**. Antes e durante o corte:

### Variáveis (a API da Hostinger substitui a lista toda)
- [x] Deploy da fase D **sem** `APP_DB_PROD_ALLOWED` e com `APP_DB=mysql`. Assim nada muda. ✅ 25/11, builds `01a21216` e `01a2121e`.
- [ ] No corte (fase E/G): `APP_DB=supabase`, `APP_DB_PROD_ALLOWED=1` e `APP_SUPABASE_AUTH=1`. Não é preciso `APP_AUTH_ORIGIN`: desde o `58a5cb6`, a produção usa o próprio site. Se a variável for definida, tem de ser exatamente `https://hiring.sojistudio.com`.
- [ ] No Supabase de produção, em Auth › URL Configuration, juntar `https://hiring.sojistudio.com/auth/callback**` aos redirect URLs. Sem isto, o link de confirmação vai para o localhost.

### Manutenção (no corte e na reversão)
- [ ] Em `/admin/app#maintenance`, ligar com a hora prevista de regresso (5 a 720 min). O browser de quem liga recebe o cookie de bypass `soji_mx`.
- [ ] Verificar:
  - `/pt/app` responde 503 numa janela anónima;
  - `/pt/vagas` responde 200;
  - o cron `app-support` responde 503;
  - o webhook Stripe responde 503 só a eventos da App. O Stripe volta a tentar mais tarde.
- [ ] No fim, desligar no mesmo cartão. As mudanças ficam no registo como `APP_MAINTENANCE_ON` e `APP_MAINTENANCE_OFF`.

### Depois do deploy
- [ ] Em `/admin/app#legacy-test-plans`, converter as contas do antigo plano de teste em PRO oferecido (origem TEST, mesma data de fim). A conversão pode repetir-se sem efeitos duplicados.

### Reversão em produção (só se for preciso)
- [ ] Ligar a manutenção.
- [ ] Ensaio sem escrita: `APP_DB=supabase APP_DB_PROD_ALLOWED=1 SOJI_ROLLBACK_PROD=copy-supabase-back-to-mysql npx tsx scripts/rollback-to-mysql.ts`.
- [ ] Repetir com `--apply`.
- [ ] Mudar as variáveis para `APP_DB=mysql` e tirar `APP_DB_PROD_ALLOWED`.
- [ ] Desligar a manutenção.

### Exceções da QA à espera do Pedro (ver `soji-app/QA_F1.md` §7)
- [x] A meta de 95 % do MM só se mede em produção (aceite).
- [x] Cancelamento pelo portal Stripe: opção A aceite. Os 6 portais live estão em `at_period_end` (verificado a 25/11).
- [x] Os emails do trial ficam desligados até ligar a faturação (aceite).
- [x] A regra de elegibilidade grátis/Pro mudou depois do §17 (aceite).

## Deploy da fase D · 25/11 ✅

- **Migrações no Supabase de produção:** apliquei as 10 que faltavam (`20261123124500_app_support` … `20261124180000_subscription_change`). A diferença de schema ficou vazia, o RLS está em todas as tabelas e anon/authenticated não têm permissões. Havia 0 contas e 1312 vagas no espelho.
- **Build `01a21216`:** as migrações MySQL do arranque foram todas aplicadas, mas o último passo, o bootstrap do admin, falhou. A causa é que o MariaDB não aceita `CAST(? AS JSON)` (erro 1064).
- **Build `01a2121e`:** a correção `8d91754` resolveu o bootstrap e o arranque ficou sem erros.
- **Smoke em produção:**
  - o site e uma vaga real com candidatura respondem 200;
  - `/pt/academy` responde 404, porque a Academy está desligada;
  - `/pt/app` responde 307 para `/pt/pro`, porque `app_enabled` está desligado;
  - `/en/...` responde 308;
  - o cron sem segredo responde 404.
- **Cron `app-support`:** a primeira execução terminou com 0 erros.
- **Falta:** o Pedro abrir `/admin/app` para confirmar as permissões de admin e carregar no botão "Converter" das contas do antigo plano de teste (`#legacy-test-plans`).

## Ensaio da fase C · 25/11 ✅ (só local)

- **Fonte:** o backup Hostinger de 24/11 20:58, importado num MariaDB 11.8 local, a mesma versão da produção, em 29 s. As migrações de arranque da fase D foram aplicadas por cima (29 passos), como na produção.
- **Dados reais da App:**
  - 1 conta, com password;
  - 1 CV, 5 experiências, 40 competências e 2 versões de CV;
  - 1 Market Match;
  - 2 entradas de finanças;
  - 18 inscrições na lista de fundadores;
  - 0 contas do antigo plano de teste;
  - conteúdo da Academy: 8 módulos e 84 perguntas.
  Os espelhos têm 1312 vagas e 8628 traduções.
- **Resultado:** 2 passagens seguidas a partir de um Supabase vazio, com **0 diferenças** em todas as tabelas.
  - Auth: 0 contas sem ligação.
  - LegacyCredential: 1 de 1.
  - CVs: 1 copiado e verificado, cifrado com uma chave de teste.
- **Tempos:** cópia 4 s, CVs menos de 1 s, verificação 2 s. A janela de manutenção depende da troca das variáveis e do reinício, e não da cópia.
- **Limpeza:** o dump foi apagado e o contentor removido. O Supabase local foi reposto sem dados reais. Os logs não têm e-mails.
- **Não testado:** o login real da conta. Exige a password da pessoa; o primeiro login com uma password antiga está coberto pelo teste de integração `supabase-cutover`.

### O que falta antes da fase E
1. **Cópia em produção.** Os scripts `migrate-to-supabase.ts`, `migrate-cvs-to-supabase.ts` e `verify-supabase-copy.ts` só aceitam bases locais. Falta um modo de produção com guarda: interruptor, confirmação explícita e manutenção ligada. Tem de correr num sítio que chegue ao MySQL de produção, que só aceita ligações a partir do servidor da Hostinger. Proposta: uma ação no admin, só disponível com a manutenção ligada, que corre a cópia e a verificação no próprio servidor e mostra o relatório.
2. **Variáveis do corte:** `APP_DB=supabase`, `APP_DB_PROD_ALLOWED=1` e `APP_SUPABASE_AUTH=1`. O Pedro tem de as juntar no hPanel, porque a API só substitui a lista toda e os valores atuais não se conseguem ler.
3. **`APP_DATA_KEY` de produção:** já está na Hostinger desde a fase B. Confirmar que está no gestor de passwords.

## Botão "Passagem para o Supabase" · 25/11 ✅ testado em local (commit `baaab65`, por publicar)

Fica em `/admin/app`, por baixo do cartão da manutenção (`#cutover`), e tem dois botões: **Copiar e verificar** e **Só verificar**.

**Em produção só funciona quando estas três condições se juntam:**
1. a App já está no Supabase, ou seja, com `APP_DB=supabase` e `APP_DB_PROD_ALLOWED=1`;
2. a manutenção está ligada;
3. a pessoa escreve exatamente «COPIAR PARA O SUPABASE».

**Comportamento:**
- Sincroniza primeiro o espelho de vagas e só depois copia.
- O que já foi copiado não é tocado. Uma linha que mudou nos dois lados pára a cópia, sem substituir nada.
- O relatório mostra só nomes de tabelas e contagens, nunca dados pessoais. Cada execução fica na auditoria.

**Teste local no browser** (build de produção, MySQL e Supabase locais com dados fictícios):

| Cenário | Resultado |
|---|---|
| Manutenção desligada | Recusa |
| Primeira cópia | 0 diferenças |
| Cópia repetida | 0 diferenças, sem duplicados |
| Linha alterada na origem, nova cópia | Parou, «nada foi substituído» |
| Só verificar, com a linha alterada | 1 diferença |
| Só verificar, depois de repor a linha | 0 diferenças |

**Testes automáticos:** a guarda de produção tem teste de integração (7/7), o ensaio do corte passou (6/6) e os testes unitários passaram (913).

**Correção encontrada:** `readMaintenance(0)` devolvia o valor em cache em vez de ler a base de dados. Corrigido. Afetava também a guarda da reversão.

### Dia do corte (fase E), passo a passo
1. **Deploy** deste código, com tudo igual ao que está hoje.
2. **Manutenção:** em `/admin/app`, ligar a manutenção (por exemplo, 60 min).
3. **Variáveis:** o Pedro junta no hPanel `APP_DB=supabase`, `APP_DB_PROD_ALLOWED=1` e `APP_SUPABASE_AUTH=1`, e reinicia. Eu aviso quando.
4. **Cópia:** em `/admin/app#cutover`, escrever «COPIAR PARA O SUPABASE» e carregar em **Copiar e verificar**. Tem de dar 0 diferenças.
   - **Se não der 0:** tirar `APP_DB` no hPanel e desligar a manutenção. Fica tudo como estava, porque o MySQL não foi alterado.
5. **Testes:** login (a password antiga passa para o Supabase), ver o CV, finanças, Market Match e Academy. O browser de quem ligou a manutenção continua a ver a App.
6. **Reabrir:** desligar a manutenção.

## Corte concluído · 25/11 ✅

- **Variáveis:** `APP_DB=supabase`, `APP_DB_PROD_ALLOWED=1`, `APP_SUPABASE_AUTH=1`, `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` estão na Hostinger. As `NEXT_PUBLIC_*` só entram no build, por isso exigiram novo deploy (build `01a21292`).
- **Cópia em produção (12:06):** 0 diferenças em 10,5 s. Ficaram copiadas 1 conta, 19 inscrições de fundadores e 1 CV no armazenamento cifrado.
- **Primeiro login do Pedro (12:19):** a password antiga passou para o Supabase Auth e a `LegacyCredential` ficou com 0 linhas.
- **Manutenção:** desligada pelo Pedro.
- **Rede de segurança (fase F):** durante 30 dias, as tabelas da App no MySQL ficam congeladas. A reversão é retirar `APP_DB` e correr `rollback-to-mysql.ts`, com a respetiva guarda.
