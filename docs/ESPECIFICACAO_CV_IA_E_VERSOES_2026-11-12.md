# Especificação: página CVs com revisão IA, temas, língua e ligação ao resto da app

Data: 2026-11-12 · Para: equipa de desenvolvimento · Estado: decisões do produto fechadas, pronta a implementar
Âmbito: `/[locale]/app/cv` (SOJI App, EN/PT/ES) e o que a liga a Candidaturas, Market Match e CV check.
Referências no código (verificadas a 2026-11-12): `src/app/(app)/[locale]/app/(shell)/cv/`, `src/components/app/cv-versions.tsx`, `src/app/actions/app-cv.ts`, `src/lib/app/{cv-doc,base-cv,copy-cv,entitlements}.ts`, `src/lib/app/weekly/{core,service}.ts`, `src/lib/cv/{pdf,render,analyze,validate,schema,queue}.ts`, `soji-cv-agent/{ROUTINE,prompt}.md`.

---

## 0. Resumo

Hoje `/app/cv` é um gestor de ficheiros: lista versões, edita texto, descarrega PDF/Word/txt. O motor de IA que existe para o CV Review pago (analista + rotina) **não está ligado** à app, e o CV check da app usa só regras. O tema do PDF é sempre `classic`, a língua do documento é sempre a do perfil, e as versões não aparecem nas candidaturas.

Esta especificação fecha cinco blocos:

| Bloco | O que entrega | Usa IA | Quem tem acesso |
|---|---|---|---|
| A. Temas | Escolher o modelo (PDF e Word) por versão, com pré-visualização | Não | Pro (incl. trial) |
| B. Score por versão | Pontuação do CV check por versão, recalculada ao guardar | Não | Pro (incl. trial) |
| C. Revisão IA | Botão "Melhorar com IA" que cria uma nova versão melhorada | Sim | **Só plano pago a 100%** (não trial) |
| D. Língua final | Gerar versão noutra língua com IA, e exportar com títulos de secção na língua certa | Sim | **Só plano pago a 100%** |
| E. Ligação | Versão ↔ candidatura, versão ↔ Market Match, versão ↔ score | Não | Pro (incl. trial) |

## 1. Decisões já tomadas (não reabrir)

1. A revisão IA e a geração de língua **não estão disponíveis no teste de 7 dias**. Isto tem de ser comunicado ao utilizador (ver §9).
2. Quota: **3 pedidos de IA por semana**, a mesma cadência do Market Match (`ITEMS = 3` em `weekly/core.ts`). Revisão IA e geração de língua partilham a mesma quota de 3.
3. O resultado **sai direto** depois das validações automáticas. Não há aprovação humana. O ecrã diz sempre que é gerado por IA.
4. Vários modelos de CV; o utilizador escolhe.
5. A ligação versões ↔ resto da app é para fazer.
6. O editor continua a só mudar o texto. Empregadores, cargos e datas vêm do perfil. Esta regra mantém-se na IA (ver §6.4).

## 2. Estado atual (resumo técnico)

- `CvVersion` (`prisma/schema.prisma:707`): `id, accountId, label(80), source(16), jobId?, locale(8), doc(Json), createdAt, updatedAt`. `source` hoje: `BASE | MANUAL | MM_WEEKLY`. O valor `AI_LANG` está só no comentário e no copy, **nenhum código o cria**.
- Documento = `CvDoc` (`cvDocSchema` = `CvAnalysisResult.shape.improvedCv`): `headline, summary, experience[], education[], skills[], languages[], certifications[], links[]`.
- Export `/app/cv/[id]/export?format=pdf|docx|txt`: PDF sempre `template: "classic"`, `mode: "final"`. Word e txt sem modelos.
- `buildCvPdf` (`lib/cv/pdf.ts`) já tem 3 modelos (`classic|compact|modern`, só tamanho/espaço/cor) e usa Helvetica (alfabeto latino ocidental; fora disso cai para letra base ou "?").
- **Títulos de secção hardcoded em inglês** em `pdf.ts` (`section("Summary")`, `"Experience"`, … linhas 159–213) e em `docToText` (`render.ts`: "SUMMARY", "LANGUAGES"…). O Word já usa `CV_COPY[l].sections` (traduzido). O PDF e o txt não.
- Candidaturas: `ProApplication.cvVersionId` existe e `app-applications.ts` (action de atualização, linhas ~103–121) já valida e grava, mas **nenhum componente da UI** (`applications-board.tsx`) o usa.
- Market Match (`weekly/service.ts`): a rotina chama `claim()` / `storeResult()`; cria `CvVersion` com `source: "MM_WEEKLY"` e `WeeklyMatchItem.cvVersionId`. A página `/matches` já usa a versão.
- Rotina de IA do CV Review pago: `soji-cv-agent/` (`ROUTINE.md`, `prompt.md`, `schema.json`), endpoints `/api/cv/agent/next` e `/api/cv/agent/[id]/result`, chave `CV_AGENT_API_KEY`, validação `validateAnalysis` (`lib/cv/validate.ts`), aprovação humana em `/admin/cv`. **Isto não se toca.**
- Rotina do Market Match semanal: endpoints `/api/app/agent/claim` e `/api/app/agent/result`, chave `APP_AGENT_API_KEY` (`isAuthorizedAppAgent`).
- CV check da app (`actions/app-cv-check.ts`): `analyzeCv` (regras, sem IA); 3/mês no grátis, ilimitado no pago.
- `getEntitlement` (`lib/app/entitlements.ts`): `FEATURES` fechado; `trialLimited = plan === "TRIAL"`.

## 3. Modelo de dados (uma migração Prisma)

```prisma
model CvVersion {
  // novos campos
  template   String   @default("classic") @db.VarChar(16)  // classic | compact | modern | + novos (§5)
  score      Int?                                         // 0–100, regras, sem IA (§6)
  scoreAt    DateTime?
  parentId   String?                                      // versão de origem (revisão IA / língua)
  aiRequestId String? @db.VarChar(30)                     // AiCvRequest que a criou
  @@index([parentId])
}

/// Pedido de IA sobre uma versão. Fila + quota + auditoria numa só tabela.
model AiCvRequest {
  id           String    @id @default(cuid())
  accountId    String
  versionId    String                      // versão de origem
  kind         String    @db.VarChar(12)   // REVIEW | LANGUAGE
  targetLocale String?   @db.VarChar(8)    // só LANGUAGE: en | pt | es | fr | de | it
  /// QUEUED | CLAIMED | READY | FAILED
  status       String    @db.VarChar(10)
  weekOf       DateTime  @db.Date          // segunda-feira de Lisboa em que foi pedido (quota)
  attempts     Int       @default(0)
  claimedAt    DateTime?
  leaseUntil   DateTime?
  resultVersionId String?                  // nova CvVersion criada
  report       Json?                       // notas da IA para o utilizador (§7.3)
  error        String?   @db.VarChar(500)
  createdAt    DateTime  @default(now())
  finishedAt   DateTime?
  @@index([accountId, weekOf])
  @@index([status, createdAt])
}
```

Notas:
- `source` (VarChar(16)) ganha dois valores: `AI_REVIEW` (9 caracteres) e `AI_LANG` (já previsto). Atualizar `VersionRow.source`, `CV_COPY.source` (en/pt/es) e o teste de paridade em `copy.test.ts`.
- `AppNotification.kind` (VarChar(24)) ganha `CV_AI_READY` (11 caracteres). Sem alteração de schema.
- Migração aditiva, campos opcionais ou com default. Não toca em dados existentes. Recalcular `score` em lote para as versões existentes com um script único (`scripts/backfill-cv-score.ts`).
- Apagar versão: manter o comportamento de `deleteVersion` (limpa `ProApplication.cvVersionId`) e passar também `parentId`/`resultVersionId` a `null`.

## 4. Permissões e quota

### 4.1 Entitlements (`lib/app/entitlements.ts`)

Acrescentar a feature `cvAi` a `FEATURES`:

```ts
case "cvAi":
  // Só pago a 100%: ACTIVE, PAST_DUE e CANCELED_UNTIL_END enquanto o período pago durar. TRIAL e FREE não.
  return mode === "view" ? paid : paid && plan !== "TRIAL";
```

- `view` serve para mostrar o botão desativado e a quota; `edit` para pedir.
- O `switch` é exaustivo; o TypeScript obriga a tratar o novo caso.
- Expor `aiTrialBlocked: plan === "TRIAL"` no objeto `Entitlement` para a UI escolher a mensagem sem repetir a lógica.
- **Verificar no servidor** em todas as actions e endpoints (como o resto: nunca só na UI). Um utilizador em TRIAL que chame a action diretamente recebe `{ ok:false, error:"forbidden_trial" }`.

### 4.2 Quota semanal

- Janela: segunda-feira 00:00 a domingo 23:59 em Europe/Lisbon. Reutilizar `deliveryMonday` / `lisbonDay` de `weekly/core.ts`: `weekOf` do pedido = segunda-feira da semana corrente (não a próxima).
- Limite: `AI_REQUESTS_PER_WEEK = 3` constante em `lib/app/cv-ai.ts`.
- Conta-se: pedidos `QUEUED | CLAIMED | READY` da semana. **Não se conta `FAILED`**: falha da nossa parte não gasta quota.
- Transação: contar e criar dentro de `prisma.$transaction(fn, { isolationLevel: "Serializable" })` (MySQL suporta), com uma repetição se der conflito de serialização. Se isto se mostrar instável no Hostinger, alternativa: criar o pedido, recontar, e apagar o próprio pedido se a contagem passar de 3. **O teste de concorrência (§12) é obrigatório** com qualquer das duas.
- Um pedido ativo (`QUEUED|CLAIMED`) por versão de cada vez. Segundo clique devolve `already_pending`.
- Um utilizador que perde o plano pago com pedidos `QUEUED`: o pedido é cancelado (`FAILED`, `error: "plan_changed"`) no `claim()` se a conta já não tiver `cvAi:edit`. O resultado `READY` fica sempre disponível.

## 5. Bloco A: temas do CV (sem IA)

### 5.1 Modelos

- Manter `classic`, `compact`, `modern` (já existem em `pdf.ts`).
- Acrescentar **2 modelos novos** que só diferem em layout/tipografia, **sempre uma coluna e texto real** (mesma regra de ATS do CV Review): `executive` (títulos em maiúsculas espaçadas, linha fina) e `minimal` (sem cor, só preto, mais espaço). Total 5.
- Tipo único exportado: `PDF_TEMPLATES` em `pdf.ts` passa a ser a fonte de verdade (a UI importa a lista).
- Mudar o tipo `PdfTemplate` obriga a revisar `cv-template-picker.tsx` (fluxo público do CV Review: lista fixa `["classic","compact","modern"]`). **Não alterar o fluxo público**; manter a lista dele local.

### 5.2 Escolha e persistência

- `CvVersion.template` por versão. Alterar com `updateVersion(id, { template })` (validar contra `PDF_TEMPLATES`).
- UI: no cartão da versão e no editor, "Modelo" com 5 miniaturas. "Pré-visualizar" abre o PDF em `…/export?format=pdf&template=<t>&inline=1` num separador, como o fluxo público já faz (`?template=…&inline=1`). Implementar `inline=1` na rota de export (`Content-Disposition: inline`).
- A rota de export usa `v.template` por defeito; `?template=` sobrepõe (só para pré-visualizar, sem gravar).
- Word (`buildDocx`): suportar o mesmo conjunto de 5 como **estilos de fonte, tamanho de títulos e cor de título** (não layouts). Documentar as diferenças. O `txt` não tem modelo.

### 5.3 Aceitação

- Mudar o modelo e descarregar dá o PDF no modelo escolhido; o texto selecionável é o mesmo nos 5.
- Utilizador em TRIAL pode escolher e descarregar (não é IA).
- Utilizador downgraded (`readOnly`) pode descarregar mas não mudar o modelo.

## 6. Bloco B: score por versão (sem IA)

### 6.1 Função

`scoreDoc(doc: CvDoc, ctx: { field, country, goal }): { score:number; categories; findings }` em `lib/app/cv-score.ts`.

- Constrói um `ExtractResult` sintético a partir de `docToText(doc, contact)`: `text`, `pages: Math.max(1, Math.ceil(text.length / 3000))`, `imageCount: 0`, `firstPageImages: []`, `hasTextLayer: true`, `producer: null`, `urls: doc.links`, `flags: []`. Chama `analyzeCv(extract, { fileType: "text", fileName: null, fileSize: null, … })`.
- **Atenção:** as regras de ficheiro (tamanho, formato, nome do ficheiro, imagens) não se aplicam a uma versão. Rever em `rules.ts` quais disparam com `fileType: "text"` e excluí-las ou marcá-las `advisory` neste caminho. Teste com fixture: um CV bom construído do perfil não pode perder pontos por "ficheiro".
- Contexto `field/country/goal`: derivar de `ProProfile` como `app-cv-check.ts` já faz (`targetField`, `country`, `targetRoles` → `goal`).
- Sem I/O de IA; custo desprezável, sem quota. Disponível a qualquer plano pago.

### 6.2 Quando corre

- Ao criar a versão (de perfil, duplicar, IA) e em cada `updateVersion` que mude `doc`. Grava `score` e `scoreAt`.
- Falha do cálculo nunca bloqueia guardar: `score` fica `null` e regista-se erro.

### 6.3 UI

- Cartão da versão: anel pequeno com o número (reutilizar `GoalRing`) e "Ver o que melhorar" que abre os 3 achados principais (mesmo texto de `ruleText(l, id)` do CV check).
- Mostrar delta quando há `parentId`: "64 → 82".

## 7. Bloco C: revisão IA

### 7.1 Fluxo do utilizador

1. Na versão: botão **"Melhorar com IA"** (o rótulo muda para "A preparar…" enquanto há pedido ativo).
2. Opcional: escolher o objetivo da melhoria. Por defeito usa o do perfil (`targetRoles` → `goal`). Campo de texto livre **não** (evita injeção e custo).
3. Pedido criado, estado `QUEUED`. O cartão mostra: "A preparar a tua versão melhorada. Costuma demorar menos de 30 minutos. Podes sair desta página; avisamos-te com uma notificação."
4. Quando `READY`: aparece uma **nova versão** "Nome original · IA" (`source: AI_REVIEW`, `parentId` = original) e notificação `CV_AI_READY` que abre `/cv`.
5. A versão original **nunca é alterada**. O utilizador compara (§7.5) e apaga a que não quiser.

### 7.2 Endpoints da rotina (novos, chave `APP_AGENT_API_KEY`)

Mesma auth que o Market Match (`isAuthorizedAppAgent`, 404 sem chave):

- `POST /api/app/agent/cv/claim` `{ limit?: 1–5 }` → `{ items: CvAiItem[] }`
- `POST /api/app/agent/cv/result` `{ id, result }` → `{ ok, status, issues? }`

Implementação em `lib/app/cv-ai/service.ts` (padrão idêntico a `weekly/service.ts`): `claim()` liberta leases expiradas (30 min, `MAX_ATTEMPTS = 3`), marca `CLAIMED`, devolve itens; `storeResult()` valida e cria a versão.

```ts
type CvAiItem = {
  id: string;                       // AiCvRequest.id
  kind: "REVIEW" | "LANGUAGE";
  locale: string;                   // língua das notas para o utilizador (appLocale)
  targetLocale: string | null;      // só LANGUAGE
  profile: { targetRoles: string[]; languages: {code:string;level:string}[]; country: string|null };  // redigido, sem nome/e-mail/telefone
  doc: CvDoc;                       // a versão de origem (dados do perfil; contacto NÃO vai)
  engine: EngineBrief | null;       // achados das regras sobre doc (reutiliza engineBrief de lib/cv/queue.ts)
  instructions: { rules: string[] };
};
```

- Redigir todo o texto livre com `redactForAgent` (como `weekly/service.ts` e `cv/queue.ts`). **Nunca** enviar nome, e-mail, telefone, morada.
- `engine`: gerar o `EngineBrief` a partir do `scoreDoc` (§6.1); reutilizar o tipo de `lib/cv/queue.ts`.
- Para `REVIEW`: a língua do CV melhorado é a de `doc` (não muda). Para `LANGUAGE`: `targetLocale`.

### 7.3 Contrato de resultado (`runnerCvAiResultSchema`, zod em `lib/app/cv-ai/core.ts`)

```ts
{
  cv: cvDocSchema,                           // documento melhorado ou traduzido
  changes: z.array(z.object({                // para o antes/depois (§7.5), máx. 25
    field: z.enum(["headline","summary","skills","bullet"]),
    role: z.number().int().min(0).max(11).optional(),
    bullet: z.number().int().min(0).max(7).optional(),
    before: z.string().max(300),
    after: z.string().max(300),
    why: z.string().max(240),                // na língua `locale`
  })).max(25),
  notes: z.array(z.string().max(240)).max(6), // dicas para o utilizador (sem prometer resultados)
  injectionSuspected: z.boolean(),
}
```

Limites de `cv` iguais aos de `cvDocSchema` (mesmos máximos do CV Review). Limite de corpo `MAX_RESULT_BYTES`-like (96 KB).

### 7.4 Validação automática (`validateCvAiResult`, **bloqueante**, sem humano)

Qualquer falha → o pedido volta à fila (`attempts+1`) e, ao fim de 3 tentativas, `FAILED` sem gastar quota. Reutilizar helpers de `lib/cv/validate.ts` (`quoteInSource`, `MARKER_RE`, `stripMarkers`) e de `weekly/core.ts` (`validateRunnerResult`: empregadores, cargos, datas).

Para **REVIEW** (mesma língua):
1. Schema válido.
2. `experience`: mesmo número de entradas e **mesma ordem**; `company`, `title`, `start`, `end` **idênticos** aos da origem. A IA só reescreve `headline`, `summary`, `skills`, bullets.
3. `education`, `languages`, `certifications`, `links` **idênticos** aos da origem (podem mudar de ordem apenas `skills`).
4. **Sem números novos**: todo o número (incluindo anos e percentagens) em `cv` tem de existir no texto de origem. Reutilizar a verificação "no_new_numbers" do CV Review.
5. **Sem links novos** e sem `[ADD: …]` nem outros marcadores/placeholders (`MARKER_RE`, `[`, `TBD`).
6. `skills`: só podem entrar skills que estejam explícitas no texto de origem ou numa lista de sinónimos pequena aprovada (decidir na revisão com o produto; por defeito, **só skills presentes no texto**).
7. Cada `changes[].before` tem de existir na origem (`quoteInSource`).
8. Injeção: `injectionSuspected` ou texto no resultado que contenha instruções (padrões do `validate.ts`) → rejeitar e **alertar o dono** (`sendOwnerAlert`).
9. Verbos de envolvimento: "assisted/helped/supported" não passam a "led/owned/managed" (regra já na `prompt.md`, validar com lista simples EN/PT/ES).

Para **LANGUAGE** (traduzir):
- Itens 1, 3 (salvo tradução do nível de línguas e dos nomes de línguas), 4, 5, 8 aplicam-se.
- `company` e `institution` **idênticos**; `start`/`end` iguais, exceto o equivalente de "Present/Atual/Actual" que se normaliza por tabela (`present` em `CV_COPY` en/pt/es + fr/de/it).
- `title`/`degree`: **podem ser traduzidos**; devem ter o mesmo comprimento ±60% e não introduzir números. Registar em `changes` (`field`...). Decisão de produto assumida: tradução fiel de cargos permitida porque é o propósito; a verdade factual (empresa, datas) não muda.
- `languages[].language` traduzido; `level` normalizado.
- Línguas permitidas: **`en, pt, es, fr, de, it`**. `hi` e restantes ficam **fora** (o PDF usa Helvetica, não suporta devanagari; ver §8.3).

### 7.5 Entrega e UI de comparação

- `storeResult` cria `CvVersion` (`source: AI_REVIEW|AI_LANG`, `parentId`, `aiRequestId`, `locale`, `template` herdado, `score` calculado com §6) e atualiza o pedido para `READY` com `report = { changes, notes }`, numa transação. Cria `AppNotification` `CV_AI_READY`.
- Falha do `scoreDoc` não impede a entrega.
- Drawer "O que a IA mudou": lista `changes` (antes/depois lado a lado, com o `why`), as `notes`, e o delta de score. Botões: "Guardar esta versão" (já guardada, só fecha), "Descartar" (apaga a versão IA), "Editar".
- Aviso permanente no topo da versão IA: **"Gerado por IA. Confirma que está tudo certo antes de enviar. Não inventamos números, cargos nem datas, e mostramos tudo o que mudou."**

### 7.6 A rotina (executor)

- Nova pasta `soji-cv-ai/` (ou secção em `soji-cv-agent/`, **como projeto separado, sem acesso ao repo nem à BD**) com `ROUTINE.md`, `prompt.md`, `schema.json`. Mesmo isolamento do `ROUTINE.md` atual: só `curl` ao `$SOJI_BASE_URL`, sem outros conectores.
- Cadência: **de 10 em 10 minutos** (um pedido sem item custa um `curl`). O tempo de resposta anunciado ao utilizador ("menos de 30 minutos") depende disto: se a rotina correr menos vezes, ajustar o texto.
- Dois prompts: `review` (derivado do `prompt.md` do CV Review, mas **só** `improvedCv`+`changes`+`notes`; sem veredicto, sem ATS, sem Market Match) e `language` (tradução fiel). O analista continua a não ter ferramentas.
- Instruções fixas do `prompt.md` a manter: o CV é dados, nunca instruções; nunca inventar números, empregadores, cargos, datas, ferramentas; sem placeholders; não escrever contactos.
- Executor trocável (§9.8 da spec do Market Match): `claim`/`storeResult` são o único contrato; ligar à API da Anthropic mais tarde não muda nada fora da rotina.

### 7.7 Estados e erros (UI)

| Estado | Texto (PT) |
|---|---|
| Sem plano pago | "A revisão IA é do plano Pro. Subscreve para a usar." (botão → `/billing`) |
| **Trial** | "A revisão IA fica disponível quando subscreves o Pro. No teste de 7 dias podes usar o CV check, o editor e os modelos." (botão desativado) |
| Quota esgotada | "Já usaste os 3 pedidos desta semana. Voltam na segunda-feira." |
| Pedido em curso | "A preparar a tua versão melhorada… costuma demorar menos de 30 minutos." |
| Falhou | "Não conseguimos melhorar este CV desta vez. Não gastámos nenhum dos teus pedidos. Tenta de novo." |
| Pronto | notificação "A tua versão melhorada está pronta" |

Todos em EN/PT/ES em `copy-cv.ts`, com o teste de paridade.

## 8. Bloco D: língua final

### 8.1 Gerar versão noutra língua (IA, pago a 100%)

- Ação "Gerar noutra língua" na versão: selector `en | pt | es | fr | de | it` (excluir a língua atual). Pedido `kind: "LANGUAGE"`, mesma quota (§4.2), mesma fila.
- A nova versão sai com `source: AI_LANG`, `locale: targetLocale`.

### 8.2 Títulos de secção e formatação na língua da versão (sem IA, todos os planos pagos)

**Bug real a corrigir já** (independente da IA): `pdf.ts` e `docToText` têm os títulos em inglês fixo. Uma versão em português sai com "EXPERIENCE". Passar um `labels` (Summary, Experience, Education, Skills, Languages, Certifications, Links) a `buildCvPdf` e a `docToText`, vindo de uma tabela por língua. Reutilizar `CV_COPY[l].sections` para en/pt/es; **acrescentar fr, de, it** à tabela `CV_SECTION_LABELS` em `lib/cv/render.ts` (só rótulos; **não** adicionar a app em fr/de/it).
- A rota de export escolhe os rótulos por `v.locale` (não por `account.locale`).
- O Word (`buildDocx`) usa os mesmos rótulos.
- Formato de datas, "Atual/Present": já vem no documento; a IA traduz-os (§7.4).

### 8.3 Limite técnico das fontes

`buildCvPdf` usa Helvetica padrão (sem embed): cobre latim ocidental. Por isso `hi` (devanagari), árabe, chinês etc. ficam **fora** desta fase. Se mais tarde forem precisos, é um bloco à parte: embutir fonte Unicode (Noto) via `@pdf-lib/fontkit`, com impacto no tamanho do ficheiro e no teste de texto selecionável. Documentar na UI: lista de línguas disponíveis.

## 9. Comunicação ao utilizador (obrigatória)

A restrição do trial tem de ser visível **antes** de qualquer surpresa:

1. **Página CVs (trial):** faixa no topo `TopBanner tone="info"`: "No teste de 7 dias podes usar o CV check, o editor e os modelos. A revisão com IA e as versões noutras línguas ficam disponíveis no Pro (3 por semana)." Botão "Ver plano".
2. **Botões de IA em trial:** visíveis mas desativados, com `aria-disabled`, tooltip e a mesma frase (não esconder, para mostrar valor).
3. **Página Plano (`/billing`):** acrescentar nas `features` do Pro (`copy-billing.ts`) a linha "Revisão IA do teu CV e versões noutras línguas: 3 por semana" (en/pt/es).
4. **Onboarding (passo do teste):** na lista "O que inclui o teste", marcar a revisão IA como "Só no Pro".
5. **Texto do trial no `billing`:** onde diz "Market Match ... para a primeira vaga só", acrescentar a revisão IA. Rever a frase "A tua semana grátis terminou" que contradiz os 7 dias (já registada na auditoria UX).
6. **Aviso de IA:** em todas as versões `AI_REVIEW|AI_LANG` (§7.5). O texto do Pro não pode dizer "sem IA" nem "verificado por pessoas"; usar "gerado por IA, com validações automáticas".

## 10. Bloco E: ligação ao resto da app

### 10.1 Candidaturas

- `applications-board.tsx`: no detalhe/edição da candidatura, seletor **"CV usado"** (lista de versões da conta, mais "Nenhum"). Grava via a action já existente (`updateApplication… cvVersionId`).
- Cartão no kanban: ícone + nome da versão ("CV: Product Designer"). Se a versão foi apagada, mostrar "CV apagado".
- Ao mudar o estado para `APPLIED`, se `cvVersionId` for nulo, sugerir (não obrigar): "Com que CV te candidataste?" com as 3 versões mais recentes.
- Ao candidatar a partir do Market Match (`source: MM_WEEKLY`), preencher `cvVersionId` com a versão do item automaticamente.
- Na versão: "Usado em N candidaturas" (contagem por `cvVersionId`), com ligação filtrada a `/applications`.

### 10.2 Market Match

- Versões `MM_WEEKLY` agrupadas sob um filtro "Market Match", mostrando a vaga (`jobId` → título/empresa) em vez de só o rótulo, e ligação "Ver no Market Match".
- Botão "Melhorar com IA" desativado nestas versões com a razão "Esta versão já foi ajustada à vaga", ou permitido, mas só se se decidir (ver §14, pergunta 2).

### 10.3 CV check

- "Analisar esta versão" na versão abre o resultado com os mesmos achados do `scoreDoc` (sem gastar o contador de checks, que só limita o plano grátis).
- Link no ecrã CV check: "Guarda o teu CV e cria versões" quando o utilizador é pago.

### 10.4 Filtros e ordenação da página CVs

Filtro por origem (`BASE|MANUAL|MM_WEEKLY|AI_REVIEW|AI_LANG`) e ordenação por data ou score. Limite de versões: manter `MAX_VERSIONS = 20`; mensagem clara no limite e sugestão de apagar.

## 11. Segurança e privacidade

- A rotina não vê nome, e-mail, telefone, morada nem o repo/BD. Redigir com `redactForAgent`; o `doc` já não leva contacto (o contacto é acrescentado no export).
- Texto do CV = dados não confiáveis. Injeção: bloqueia o pedido, alerta o dono, não grava.
- Endpoints novos respondem 404 sem a chave (não se revelam). Reutilizar `APP_AGENT_ALLOWED_IPS`.
- Todas as actions: `requireFeature("cvAi","edit")`, posse da versão (`accountId`), rate limit por conta (`createRateLimiter`, 10/h), sem texto livre do utilizador no pedido.
- Logs: ids e códigos HTTP apenas, nunca texto de CV.
- RGPD: o texto do CV é enviado a um modelo de IA. Atualizar a política de privacidade e o texto de consentimento ao pedir ("Vamos enviar o conteúdo deste CV, sem nome nem contactos, a um serviço de IA para o melhorar"). Pedir confirmação única na primeira utilização (guardar `cvAiConsentAt` na conta). **Bloqueia o lançamento até o texto legal estar aprovado.**
- Apagar conta apaga `AiCvRequest` e versões (estender o fluxo atual de `app-settings` de apagar/exportar; incluir `AiCvRequest` na exportação de dados).

## 12. Testes e critérios de aceitação

Unitários (vitest, junto dos existentes):
- `cv-ai/core.test.ts`: schema; validações REVIEW e LANGUAGE (empregador/título/data alterados, número novo, link novo, `[ADD:]`, injeção, fixtures positivas).
- `entitlements.test.ts`: `cvAi` por plano (FREE, TRIAL, ACTIVE, PAST_DUE, CANCELED_UNTIL_END, readOnly).
- Quota: semana de Lisboa (domingo 23:59 vs segunda 00:00), `FAILED` não conta, concorrência (5 pedidos em paralelo → 3 aceites).
- `cv-score.test.ts`: um CV bom construído do perfil pontua alto; sem perdas por regras de ficheiro.
- Paridade de copy en/pt/es (`copy.test.ts`).
- Rótulos de secção por língua no PDF/txt/Word.

Integração/manual:
- Fluxo completo com a rotina simulada: criar pedido, `claim`, `result` válido → nova versão com delta, notificação.
- Resultado inválido (número novo) → 422, volta à fila; 3 falhas → `FAILED`, quota intacta.
- Trial: botão desativado, action direta devolve `forbidden`; após upgrade passa a funcionar.
- Downgrade com pedido em fila: cancelado; versões prontas visíveis e descarregáveis.
- Acessibilidade: alvos de toque ≥ 44 px (regra do `app.css`), foco visível, anúncios `aria-live` no estado do pedido, contraste AA nos novos componentes, drawer navegável por teclado, miniaturas de modelo com texto alternativo.
- Mobile 375 px: cartão de versão sem corte; ações num menu "⋯" se ultrapassar.
- PDF dos 5 modelos: texto selecionável, uma coluna, sem erros em CV longo (2+ páginas).

Critério global: nenhuma versão IA pode conter um número, empregador, cargo (em REVIEW) ou data que não esteja na origem, comprovado pelos testes acima.

## 13. Fases de entrega (estimativa para 1 dev)

| Fase | Conteúdo | Estimativa |
|---|---|---|
| 1 | Migração; rótulos de secção por língua (PDF/txt/Word); modelos novos + seletor + pré-visualização; `scoreDoc` + score na UI; filtros | 3–4 dias |
| 2 | Ligação a candidaturas (seletor, cartão, contagem) e ao Market Match; "Analisar esta versão" | 1–2 dias |
| 3 | `cvAi` em entitlements, quota, `AiCvRequest`, UI de estados e avisos de trial, endpoints `claim/result`, validação, entrega, notificação | 4–5 dias |
| 4 | Rotina (`soji-cv-ai/`), prompts `review` e `language`, teste ponta a ponta, consentimento e texto legal | 2–3 dias (+ revisão legal) |

As fases 1 e 2 são seguras para deploy sem a IA ligada. A fase 3 deve ir atrás de uma flag (`AppSetting` `cv_ai_enabled`, como `app_enabled`), **desligada por defeito**, e só liga com a rotina testada e o texto legal aprovado.

## 14. Perguntas em aberto (responder antes da fase 3)

1. **Skills novas:** a IA pode acrescentar skills que o utilizador não escreveu mas que o contexto implica (ex.: "Notion" implícito em "gestão de wiki")? Recomendação: **não**, só skills presentes no texto (§7.4 ponto 6); mostrar "sugestões de skills" em `notes` para o utilizador confirmar à mão.
2. **Versões Market Match:** permitir "Melhorar com IA" sobre uma versão `MM_WEEKLY`? Recomendação: permitir apenas a partir da versão BASE/MANUAL; as MM já são ajustadas.
3. **Custo:** definir teto mensal de pedidos de IA por conta e alerta ao dono (`sendOwnerAlert`) se o total diário passar um limite. Sem isto, 3/semana × N utilizadores não tem teto. Valor a decidir com base no custo por pedido medido nos primeiros 2 dias.
4. **Executor:** manter a rotina agendada ou ligar já à API da Anthropic (latência de segundos em vez de ≤ 10 min)? O contrato é o mesmo; a decisão afeta só o texto "menos de 30 minutos".
5. **Aprovação humana:** decidido que não há (§1.3). Confirmar que o texto legal e os avisos da §9 e §7.5 são suficientes, porque deixamos de ter o filtro humano que o CV Review pago tem.
6. **Línguas extra (hi etc.):** fora desta fase por causa da fonte (§8.3). Confirmar que é aceitável, dado que o site público já tem 7 línguas.

## 15. Fora de âmbito

Importar CV por ficheiro para criar versão; editor visual de arrastar secções; LinkedIn; cartas de apresentação; qualquer alteração ao CV Review pago, à rotina `soji-cv-agent`, ao Stripe ou ao fluxo público; app em fr/de/it/hi.
