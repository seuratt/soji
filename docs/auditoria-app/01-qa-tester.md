# Auditoria da app SOJI (/pt/app) — Papel: QA Tester

Data: 2026-11-11 · Âmbito: `src/app/(app)/[locale]/app/**`, `src/app/actions/app-*.ts`, `src/components/app/**`, `src/lib/app/**`.

## 1. Resumo executivo

- **Produção não foi testável**: `https://hiring.sojistudio.com/pt/app/*` devolve **404** (a app está OFF: `app_enabled` ≠ "true", ver `src/lib/app/gate.ts`). Todo o teste foi feito **localmente**: cópia do código em scratchpad, BD MySQL isolada (`soji_qa_tester`, já apagada), `MAIL_TRANSPORT=json`/`.mail-outbox` (nenhum e-mail real, SMTP desligado), nenhuma credencial real. Código da app **não foi alterado**, nada foi deployado.
- Base sólida: `npm test` 610/610 verdes, `tsc --noEmit` limpo, sem chaves de tradução em falta em pt/en/es (13 rotas × 3 línguas), sem texto `undefined`/`NaN`/`{placeholder}`, a11y estática limpa (0 botões sem nome, 0 inputs sem label, 0 imagens sem alt), exportações CSV com proteção de fórmulas, XSS escapado, rotas privadas devolvem 401/redirect, apagar conta anonimiza tudo e exige escrever o e-mail.
- **Encontrei 17 bugs**: 0 críticos, **3 altos**, 8 médios, 6 baixos. Os três mais importantes:
  1. **Ficheiro > ~6 MB (CV check / importar CV) rebenta a página inteira** com erro 413 não tratado (B-01).
  2. **Importar CV apaga o título (headline) do perfil**, não avisado, e o diálogo fica preso/UI desatualizada (B-02).
  3. **Montantes `1.234,56` ou `1,234.56` são rejeitados nas Finanças** (formato normal em PT) e o diálogo fecha antes da resposta, perdendo o que o utilizador escreveu; padrão repetido em Candidaturas (B-03).
- Risco de negócio a decidir (não é bug de código): o trial de 7 dias arranca **sem cartão e sem e-mail verificado**, mas **Stripe não está ligado** ("Os pagamentos abrem em breve"). Se os pagamentos não abrirem antes do fim do primeiro trial, os utilizadores ficam em modo só-leitura sem forma de subscrever (ver §2 B-14 e §4).
- Cobertura de testes: forte em lógica pura (`lib/app`), **zero** em auth, onboarding, CV check, finanças (UI/action), settings/apagar conta, billing/webhook Stripe, crons e componentes; **sem E2E**.

## 2. Bugs encontrados

Legenda: Sev = severidade. Caminhos relativos a `soji-studio/`.

### Altos

**B-01 · Alto · Ficheiro > 6 MB rebenta a página (413 não tratado)**
- Passos: logado com plano Pro/trial → `/pt/app/cv-check` → escolher PDF de 7 MB (ou em Perfil → Importar do CV / Onboarding passo 1) → "Verificar o meu CV".
- Esperado: mensagem "ficheiro demasiado grande" (a action já prevê `file_too_large` > 5 MB).
- Obtido: o corpo excede `bodySizeLimit: "6mb"` antes de a action correr → `Error: Body exceeded 6mb limit` (HTTP 500/413) e **ecrã de erro a toda a página**; ficheiros 5–6 MB funcionam e dão a mensagem certa. O `accept` do input só filtra extensão; não há validação de tamanho no cliente.
- Onde: `next.config.ts:13` (limite 6 MB), `src/components/app/cv-check.tsx:29`, `src/components/app/profile-editor.tsx:497`, `src/components/app/onboarding-flow.tsx:152`. Falta validar `file.size` no cliente antes de chamar a action e/ou `try/catch` com toast.

**B-02 · Alto · Importar CV apaga o headline e deixa UI inconsistente**
- Passos: perfil com Título "Avaliadora de respostas de IA" → Perfil → "Importar do CV" → carregar PDF cujo CV não tem título → "Guardar no meu perfil".
- Esperado: só substitui o que o aviso diz ("experiência, educação e skills"); idealmente não apaga dados que o CV não trouxe.
- Obtido: (a) `ProProfile.headline` passa a **NULL** (e `summary` também se vazio) — perda de dados não anunciada; (b) o diálogo **continua aberto** (volta ao passo "Escolher ficheiro") apesar do toast "Guardado"; (c) o separador Experiência mostra "Ainda sem experiência" até recarregar (estado cliente desatualizado); (d) empresa guardada como `Acme Labs ( )` (restos do intervalo de datas); (e) item atual marcado `current` com fim 2026-01; (f) texto "1 funções, 1 formações" (plural) e "0 línguas" apesar de o CV listar Inglês/Português.
- Onde: `src/app/actions/app-profile.ts:170` (`headline: draft.headline || null`), `src/components/app/profile-editor.tsx:540-548` (`close(); onDone()`), parser em `src/lib/cv/extract*`/`app-profile.ts`.

**B-03 · Alto · Montantes com separador de milhares rejeitados; diálogo fecha antes do resultado (perda de dados)**
- Passos: `/pt/app/finance` → "+ Ganho" → Valor `1.234,56` (ou `1,234.56`) → Guardar.
- Esperado: aceita (formato PT/EN) ou mostra erro no campo mantendo o diálogo aberto.
- Obtido: toast genérico "Verifica os campos e tenta outra vez." e o **diálogo já fechou**, tudo o que o utilizador escreveu perdeu-se. `12,5` funciona; `1e3` é aceite como 1000 (!). Existe `parseAmount` robusto em `src/lib/app/csv-parse.ts:59` que não é usado aqui.
- Onde: `src/components/app/finance-board.tsx:333-345` (`Number(v.amount.replace(",", "."))` + `onClose()` logo a seguir a `onSave`). Mesmo padrão em candidaturas, ver B-04.

### Médios

**B-04 · Médio · Diálogo "Adicionar candidatura" fecha sempre, mesmo quando o servidor rejeita**
- Passos: Candidaturas → "Adicionar candidatura" → Título só com espaços, ou Link `javascript:alert(1)` (o `type=url` nativo aceita) → Adicionar.
- Obtido: toast "Verifica os campos…" e o diálogo já está fechado; dados perdidos. Código chama `onClose()` imediatamente após `run(...)` sem esperar `ActionResult`.
- Onde: `src/components/app/applications-board.tsx:~513` (`AddDialog.onSubmit`). Além disso o toast de sucesso diz "Candidatada" (nome do estado) em vez de "Candidatura adicionada".

**B-05 · Médio · Erros de validação genéricos, sem indicar o campo**
- Toda a app (Perfil, Finanças, Candidaturas, Definições) usa o mesmo toast "Verifica os campos e tenta outra vez." (ex.: taxa mínima `15.5`, nome > 120 car., horas > 80, nome vazio nas Definições). Inputs sem `maxLength` coerente (nome em Definições aceita 300 e só falha no servidor; `min-rate` sem `step`).
- Onde: `c.errors.invalid_input` em `src/lib/app/copy-*.ts`; `src/components/app/settings-form.tsx`, `profile-editor.tsx:324`.

**B-06 · Médio · Registo: formulário limpa-se após qualquer erro do servidor**
- Passos: `/pt/app/register` → password de 3 caracteres (ou e-mail inválido, ou sem consentimento) → submeter (validação nativa desligada/contornada, ou erro só de servidor como "password repetitiva").
- Obtido: erro mostrado no topo, mas **nome, e-mail, password e checkbox ficam vazios** (React 19 repõe `<form action>` depois da action). O utilizador tem de reescrever tudo. Idem login (e-mail desaparece após "password errada") e reset.
- Onde: `src/components/app/auth-forms.tsx` (usa `useActionState` com `defaultValue` não controlado). Correção: devolver os valores no estado e usar como `defaultValue`.

**B-07 · Médio · Limitadores de taxa contam tentativas inválidas e são só em memória**
- `appSignup` faz `signupLimit.check(ip)` **antes** de validar: 5 tentativas/hora por IP incluindo erros de digitação → 4.ª tentativa já deu "Demasiados pedidos" nos meus testes. Quem partilha IP (escritório, 4G CGNAT) também é bloqueado.
- Os limitadores (`src/lib/rate-limit.ts`) vivem na memória do processo: reiniciam em cada deploy e não são partilhados se houver mais de um processo. A chave é o 1.º valor de `x-forwarded-for` (`senderIp()` em `src/lib/academy/session.ts:11`), que o cliente pode forjar se o proxy não o reescrever (a verificar pelo papel Segurança).
- Onde: `src/app/actions/app-auth.ts:64`.

**B-08 · Médio · Redirecionamento para login perde o destino (deep links)**
- Passos: sem sessão, abrir `/pt/app/applications` (link de e-mail de lembrete) → vai para `/pt/app/login` **sem** `?next=` → depois do login cai no início.
- O comentário no código diz que "deep links keep working", mas a layout faz `redirect(appPath(locale, "/login"))` sem destino. `safeNext` e o campo `next` do login existem e nunca recebem valor.
- Onde: `src/app/(app)/[locale]/app/(shell)/layout.tsx:13`.

**B-09 · Médio · Calculadora: entradas inválidas dão resultados absurdos ou desaparecem em silêncio**
- Semanas de férias 52 ou 60 → "1255,49 € por hora" (o código limita a 51 semanas e fica 1 semana de trabalho); sem limite superior sensato no input.
- Taxa de pagamento 100 e 150 dão o mesmo resultado (sem aviso); net `1e12` aceite (números de 20 dígitos); net `abc` ou `2.000,50` (formato PT) vira **0** em silêncio (tarifa 1,15 €/h); horas = 0 ou net negativo → o bloco de resultado **desaparece sem mensagem**.
- Onde: `src/components/app/calculator.tsx:25` (`num`), `src/lib/app/calc.ts:65`.

**B-10 · Médio · Academy dentro da app mostra "Esta página está a ser feita."**
- `/pt/app/academy` (item de menu visível, bloqueado com cadeado a quem não é Pro) mostra um placeholder quando a Academy está fechada; sem `<h1>` (EmptyState) e título de página só "SOJI".
- Onde: `src/app/(app)/[locale]/app/(shell)/academy/page.tsx`, `copy.soon.body`.

**B-11 · Médio · Idioma preso por cookie `NEXT_LOCALE`**
- Com `NEXT_LOCALE=pt` (definido na 1.ª visita), `/app` e `/en/app` redirecionam sempre para `/pt/app`; não é possível abrir a versão inglesa por URL (links partilhados, e-mails em EN). Só mudando em Definições. (Comportamento next-intl com `localePrefix: as-needed`; o EN é o idioma sem prefixo.)
- Onde: `src/i18n/routing.ts`, `src/proxy.ts`; além disso `appPath("en")` devolve `/app`, que um utilizador com cookie pt nunca vê.

### Baixos

**B-12 · Baixo · Mensagens/CTAs inconsistentes**: toast "Definições guardadas" em PT mesmo depois de mudar a língua para ES (página já em espanhol); CTA "Experimentar 7 dias grátis" vs botão "Começar a semana grátis" vs "Semana grátis" em Plano; botão de submissão do diálogo de importar CV chama-se "Escolher ficheiro" (igual ao input) em vez de "Ler o CV"; o diálogo "Apagar conta" não tem botão Cancelar (só ✕); `Close`/`Toggle Sidebar` em inglês no texto sr-only dos diálogos/sidebar (o `aria-label` está em PT, mas o texto interno não).
**B-13 · Baixo · Calendário do Início**: `text-transform: capitalize` produz "Novembro De 2026" (`src/components/app/mini-calendar.tsx:62`).
**B-14 · Baixo (decisão de negócio) · Trial sem forma de pagar**: o trial arranca sem e-mail verificado e sem cartão; sem Stripe, a página Plano diz "Os pagamentos abrem em breve. Enviamos-te um e-mail assim que puderes subscrever" — não encontrei no código nenhum mecanismo que envie esse e-mail (nem lista de espera). Um registo + trial por conta nova repete-se sem limite além do limitador B-07.
**B-15 · Baixo · Nome de ficheiro de exportação**: `content-disposition` usa `encodeURIComponent` dentro de aspas (`cv/[id]/export/route.ts`), por isso "José" descarrega como `Jos%C3%A9-…`; formato desconhecido (`?format=xxx`) devolve PDF em silêncio.
**B-16 · Baixo · Enumeração de contas**: login devolve "Demasiadas tentativas… 15 minutos" só para e-mails existentes (vs "E-mail ou password errados" para inexistentes) e `appSignup` devolve `exists`; qualquer pessoa pode também bloquear a conta de outra durante 15 min (5 tentativas erradas). Remeter ao relatório de Segurança.
**B-17 · Baixo · Mobile/UI**: em 375 px a pesquisa de Candidaturas fica reduzida a um campo minúsculo e o subtítulo de "Movimentos" trunca ("Convertidos à taxa do dia d…"); separadores do Perfil são `<button>` sem `role="tab"`/`aria-selected`; não há "skip to content"; `window.confirm()` nativo para apagar candidatura/CV/movimento (falha em PWA/webviews e destoa do resto); títulos de página genéricos "SOJI" em Início, Academy; sem favicon (`/favicon.ico` 404 em cada página); sidebar desktop a 900 px de altura precisa de scroll para chegar a "Plano/Definições".

### Observações sem bug confirmado

- Reset de password e confirmação de e-mail funcionam por interação real (token de uso único, sessões revogadas, mensagens corretas, "link expirou" ao reutilizar). Numa primeira tentativa com `form.requestSubmit()` via JS obtive `Invalid Server Actions request` (origin `null`) — artefacto do meu browser/host 127.0.0.1, **não reproduzido** com cliques reais.
- Os e-mails transacionais gerados em local trazem links para `https://hiring.sojistudio.com/...` (usa `absoluteUrl`), por isso em dev não é possível clicar no link local sem o reescrever (esperado, só dificulta QA).
- Confirmação de e-mail é por GET (scanners de e-mail podem consumir o token; utilizador vê "expirou").

## 3. Lacunas de cobertura de testes

Existem 62 ficheiros / 610 testes, quase todos de **lógica pura**. Em falta:
- **Server actions sem teste**: `app-auth` (signup/login/lock/reset/verify), `app-settings` (apagar conta, export), `app-finance`, `app-cv-check`, `app-onboarding`, `app-billing`, `app-weekly`, `app-alerts`, `app-calc`, `app-cv`, `app-notifications`, `app-search`, `app-job-track`.
- **Route handlers sem teste**: `/api/webhooks/stripe`, `/api/cron/app-*`, `/api/app/agent/*`, exports CSV/JSON/PDF/DOCX.
- **Sem testes de componentes** (sem jsdom/Testing Library) e **sem E2E** (sem Playwright): os bugs B-01…B-06 são todos de integração UI↔action e nenhum teste de unidade os apanha.
- **Sem teste de gates**: `app_enabled`, `requireApp` em route handlers, estados free/trial/expirado/past_due por ecrã (entitlements só testado em unidade).
- Sem teste de i18n de runtime (existe `copy.test.ts` de paridade de chaves, ótimo, mas não de pluralização/formatos de número).
- Sem testes de carga/limites (ficheiros 5–7 MB, números extremos, 10k candidaturas, listas longas de movimentos).

## 4. Melhorias recomendadas (prioridade = impacto / esforço)

| # | Melhoria | Impacto | Esforço |
|---|---|---|---|
| 1 | Validar tamanho de ficheiro no cliente (≤ 5 MB) + `try/catch` nas 3 chamadas de upload; aumentar margem `bodySizeLimit` ou mensagens (B-01) | Alto | Baixo |
| 2 | Não chamar `onClose()` antes do resultado nos diálogos (Candidaturas, Finanças, Calculadora…) e manter dados em erro (B-03/B-04) | Alto | Baixo |
| 3 | Usar um único `parseAmount` locale-aware (já existe) em Finanças e Calculadora; mensagem por campo (B-03/B-05/B-09) | Alto | Baixo |
| 4 | Importar CV: não sobrescrever headline/summary com vazio; fechar diálogo; refrescar estado; limpar "( )" e pluralização (B-02) | Alto | Médio |
| 5 | Auth forms: preservar valores após erro; só contar no limitador tentativas "reais" (após validação) (B-06/B-07) | Médio | Baixo |
| 6 | `?next=` no redirect para login (B-08) | Médio | Baixo |
| 7 | Playwright com 8-10 fluxos críticos (registo→onboarding→trial, candidatura CRUD, finança CRUD, CV check, export, apagar conta, reset password, free vs trial vs expirado) + CI | Alto | Médio |
| 8 | Decidir antes de abrir: fluxo "trial acabou e Stripe fechado"; lista de espera real + e-mail; verificar e-mail antes de trial (B-14) | Alto | Médio |
| 9 | Limites sensatos na calculadora (férias ≤ 20, taxa ≤ 50 %, valor ≤ 1e7) e mensagem de erro em vez de resultado vazio (B-09) | Médio | Baixo |
| 10 | Rate limit persistente (BD/Redis) e IP confiável do proxy (B-07/B-16) | Médio | Médio |
| 11 | Limpeza de i18n/a11y: títulos de página, `role=tab`, skip link, favicon, `Close` traduzido, diálogo de confirmação em vez de `window.confirm`, "Novembro de 2026" (B-12/13/17) | Baixo | Baixo |
| 12 | Resolver cookie de língua para URLs explícitas (B-11) e ocultar item Academy até estar pronta (B-10) | Baixo | Baixo |

## 5. O que ficou por testar e porquê

- **Produção** (`hiring.sojistudio.com/pt/app`): 404 com a app desligada; sem conta admin não é possível abrir. Não criei contas nem submeti formulários em produção.
- **Tudo o que depende do Stripe**: checkout, portal, webhooks, `PAST_DUE`/cancelamento. Só observei: sem Stripe, "Subscrever" mostra "Os pagamentos abrem em breve…" (sem botões mortos).
- **Vagas e Market Match com dados**: o feed devolveu "Nenhuma vaga aberta serve a estes filtros" mesmo com 47 vagas de dev copiadas e perfil preenchido (provável incompatibilidade de `meta`/países dos dados de dev, não confirmei se é bug do motor); o Market Match semanal depende do agente Claude (`/api/app/agent/*`, `cron/app-weekly`) e só vi o estado vazio.
- **Crons e e-mails reais** (lembretes, alertas, digest semanal): só confirmei que os endpoints respondem 404/401 sem segredo; não os executei (sem `CRON_SECRET`, não enviar e-mails reais).
- **Utilizador "Grátis" a forçar ações Pro** (autorização por action): tratado pelo papel Segurança; só vi os bloqueios de UI.
- **Idiomas FR/DE/IT/HI**: a app só existe em EN/PT/ES (os restantes vão para EN, por desenho). Validei EN/ES/PT (chaves, título, `lang`); não revi qualidade de tradução ES/EN frase a frase.
- **Desempenho real**: medido em `next dev --webpack` (tempos de 1–4 s por página não representam produção). Observação: cada navegação faz 1 POST extra (`getBell()`); a página Definições tem ~400 opções de fuso horário (100 KB de HTML).
- **Arrastar no quadro Kanban, importar CSV de finanças/candidaturas, certificados, PWA/offline, impressão, leitores de ecrã reais, teclado completo**: não cobertos por tempo.
- Dispositivos reais (só emulei 375 px e 1440 px no browser integrado).

## Anexo — ambiente de teste

Servidor `next dev --webpack -p 3011` sobre cópia em scratchpad, BD `soji_qa_tester` (migrações aplicadas, `app_enabled=true`, 47 vagas públicas copiadas da BD de dev, apagada no fim), `MAIL_TRANSPORT=json`, SMTP vazio, `APP_DATA_KEY` de teste. Contas de teste `qa1/qa2@example.test` (inexistentes depois). A porta 3001 e a BD `soji_qa` pertencem às sessões irmãs (UX/Segurança) e não foram usadas nem alteradas depois de detetar a colisão.

---

## 6. Correções aplicadas (2026-11-11, local; zip `hiring-deploy-2026-11-11-sec.zip`)

Verificado no build de produção local (porta 3100) com cliques reais/JS; 631 testes passam.

| Bug | Estado | Correção |
|---|---|---|
| B-01 | Feito ✓ | `src/lib/app/upload-guard.ts`: tamanho verificado no cliente (5 MB) e erros 413/rede → mensagem; CV check, importar CV e onboarding. Testado com 7 MB → "O ficheiro tem mais de 5 MB." |
| B-02 | Feito ✓ | Importar não apaga título, resumo, línguas e links que o CV não trouxe; "( )" e separadores soltos limpos na empresa; `current` só sem data de fim; editor remonta com os dados novos (diálogo fecha, Experiência atualiza); contagem "Funções: 1 · …"; botão "Ler o CV". Testado. |
| B-03 | Feito ✓ | `src/lib/app/numbers.ts` (`parseUserNumber`, 16 testes): 1.234,56 / 1,234.56 / 12,5; rejeita 1e3/abc. Erro no campo e diálogo só fecha com sucesso. Testado. |
| B-04 | Feito ✓ | Candidaturas: título e link validados no campo, diálogo só fecha com sucesso, toast "Candidatura adicionada". Testado. |
| B-05 | Parcial | Erros por campo em Finanças, Candidaturas, Calculadora e nome em Definições; taxa/horas do perfil arredondadas e com `step`. Outros formulários ainda usam a mensagem genérica. |
| B-06 | Feito ✓ | Registo/login devolvem e mostram nome, e-mail e consentimento após erro (nunca a password). Testado no login. |
| B-07 | Parcial | O limitador de registo só conta tentativas bem formadas. Limites em BD: por fazer (ver auditoria de segurança S4). |
| B-08 | Feito ✓ | `src/proxy.ts` passa `x-app-path`; o layout redireciona para `/login?next=…`. Testado (`/pt/app/finance` → login → finance). |
| B-09 | Feito ✓ | Calculadora com intervalos por campo (férias 0–20, horas 1–80, taxa 0–50 %, valores ≤ 1e6…), mensagem em vez de resultado vazio, "2.000,50" aceite. Testado. |
| B-10 | Feito | Item Academy escondido do menu e da paleta enquanto a Academy está fechada; página com título e `<h1>`. |
| B-11 | Feito ✓ | Dentro da app a língua vem só do URL (`localeDetection: false` para /app); o site não mudou. Testado (`/es/app/login` com cookie pt → 200). |
| B-12 | Parcial | Sem toast na língua antiga ao mudar de língua; nome único "7 dias grátis"/"Experimentar 7 dias grátis"; "Ler o CV"; Cancelar no apagar conta. "Close"/"Toggle Sidebar" sr-only ficam (o `aria-label` em PT prevalece). |
| B-13 | Feito | `first-letter:uppercase` → "Novembro de 2026". |
| B-14 | Decisão do Pedro | Trial sem cartão mantido; passa a exigir e-mail verificado quando houver fornecedor de e-mail. O e-mail "pagamentos abertos" e o fluxo "trial acabou sem Stripe" continuam por decidir/fazer. |
| B-15 | Feito | `filename*=UTF-8''…` + nome ASCII; formato desconhecido → 400. |
| B-16 | Por fazer | Enumeração/bloqueio por e-mail: ver auditoria de segurança S8. |
| B-17 | Parcial | `/favicon.ico` → `/icon.png`; skip link; títulos de página (Início, Academy). Ficam: pesquisa minúscula a 375 px, `window.confirm`, scroll da sidebar a 900 px. |
