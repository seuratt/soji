# Especificação: secção "Startup Jobs" (vagas remotas de startups com limite semanal)

Data: 25/11/2026 · Estado: especificação para aprovação; nada construído.
Base: `Candidaturas em Bulk/Estrategia Social/CONSELHO_STARTUP_JOBS_V2_LIMITE_3_2026-11-25.md` (conselho), `COMPETITIVE_BRIEF_REMJOBS_2026-11-25.md`, código do Market Match em `src/lib/cv/market/`.

## 1. Decisões do Pedro (25/11/2026)
| # | Decisão |
|---|---|
| D1 | Acrescentar vagas de startups lidas das APIs públicas de recrutamento (Greenhouse, Lever, Ashby, Workable), **só remotas**, com etiqueta visual "Startup" |
| D2 | **Opção B (escada):** sem conta **1 candidatura por semana**; com conta grátis **3 por semana**; SOJI Pro **ilimitado** |
| D3 | O limite aplica-se **só às vagas Startup**. Mercor, micro1 e restantes vagas da SOJI ficam como hoje (sem limite, com referral) |
| D4 | Candidatar a uma vaga Startup = **ligação para o anúncio original numa nova tab** (não passa pelo e-mail do Pedro) |
| D5 | **Um convite por momento** (não vários botões de urgência); no limite vende-se o **resultado** (CV ajustado, elegibilidade, escolha semanal) e o ilimitado vem incluído |
| D6 | **Sem urgência falsa**: só datas e números verdadeiros (regras atuais da SOJI e `check:claims`) |

## 2. Objetivo e métricas
- **Objetivo:** mais volume de vagas abertas e indexáveis (alcance) e um momento natural de upgrade para a SOJI Pro e o CV Review.
- **Métricas (4 semanas após o lançamento):** visitas às páginas Startup; cliques "candidatar"; contas criadas a partir da secção; vezes que o limite é atingido; conversão limite → Pro; CV checks iniciados a partir da secção; impressões e CTR no Search Console (site inteiro, para vigiar o efeito no SEO); cancelamentos da newsletter.
- **Sinal de alarme:** queda de impressões ou CTR do site inteiro, aumento de queixas ("porque há limite?"), ou conversão limite → Pro abaixo de 0,5 % ao fim de 4 semanas.

## 3. Âmbito
**Dentro:** recolha periódica das vagas remotas das empresas já listadas em `ats-companies.ts` (205 quadros); páginas públicas por vaga e listagem; contador semanal (sem conta, conta grátis, Pro); 3 momentos de convite; integração no Market Match e nas listagens da SOJI Pro; métricas; textos em EN, PT e ES (interface; as descrições ficam na língua original).
**Fora (fase 2):** descoberta automática de novas empresas, passe semanal barato (depende de decisão de preço), tradução das descrições, contactos de fundadores (nunca).

## 4. Fontes e recolha
- **Fontes:** só quadros dos próprios empregadores: Greenhouse, Lever, Ashby, Workable, usando os fetchers existentes em `src/lib/cv/market/sources/` e a lista `ats-companies.ts`. **Excluídos:** Himalayas (termos proíbem passar vagas a outros quadros), Remotive (desligado por termos), RemoteOK e Jobicy (agregadores; ficam só no Market Match como hoje).
- **Filtro:** `workplace === "remote"` (o tipo `MarketJob` já o tem). Hybrid e on-site ficam de fora.
- **Frequência:** 2 vezes por dia por cron (`x-cron-secret`, como os outros crons). Respeitar 1 pedido por segundo por anfitrião e `robots.ts` (já existe). Estimativa: ~4 a 6 minutos por passagem com 205 quadros.
- **Fecho:** uma vaga que não aparece em 2 passagens seguidas passa a fechada (`closedAt`), deixa de ser listada e a página mostra "Esta vaga já não está aberta" com ligação para vagas semelhantes (código 410 depois de 30 dias, ou `noindex`).
- **Deduplicação:** por `source:externalId`; e por empresa + título + URL normalizado entre fontes.
- **Atribuição:** cada página mostra "Lida do site de carreiras de {empresa} via {Greenhouse/Lever/Ashby/Workable}" com ligação.
- **Antes de construir (bloqueador):** ler os termos oficiais de uso das APIs de quadros de vagas do Greenhouse, Lever, Ashby e Workable por terceiros e registar o resultado em `termsNote` de cada `SourceDescriptor`.

## 5. Modelo de dados (Prisma; aditivo; pensar já na mudança para Supabase/Postgres)
Usar só o Prisma (sem SQL específico de MySQL), porque a base de dados vai mudar (memória "Supabase move").
| Modelo | Campos principais |
|---|---|
| `StartupJob` | `id`, `externalId` (`source:id`, único), `source`, `slug` (único), `company`, `companySlug`, `title`, `url` (anúncio original), `applyUrl?`, `location`, `countries` (JSON: lista ou "worldwide"), `postedAt?`, `description` (texto, máx. 6000), `tags` (JSON), `salary?`, `firstSeenAt`, `lastSeenAt`, `missCount` (passagens seguidas sem aparecer), `closedAt?` |
| `StartupCompany` (opcional na fase 1) | `slug`, `name`, `source`, `boardSlug`, `isStartup` (decisão §11), `website?` |
| `StartupApply` | `id`, `jobId`, `accountId?`, `anonKey?` (id do navegador), `ipHash?`, `weekKey` (ex.: `2026-W48`), `createdAt`, `src?` |
Índices: `StartupApply(accountId, weekKey)`, `StartupApply(anonKey, weekKey)`, `StartupApply(ipHash, weekKey)`, `StartupJob(closedAt, postedAt)`.
**Não** usar a tabela `Job` (é para vagas com referral, exige traduções em 7 línguas e tem outro fluxo).

## 6. Páginas e rotas
| Rota | Conteúdo |
|---|---|
| `/[locale]/jobs/startups` | Listagem das vagas Startup remotas, filtros (função, país elegível, "posso candidatar-me", recentes), paginação; explicação curta do limite |
| `/[locale]/jobs/startups/[slug]` | Ficha da vaga: etiqueta **Startup**, empresa, local, elegibilidade ("Posso candidatar-me?" com a frase do anúncio, motor `eligibility.ts`), salário se houver, **descrição completa visível**, atribuição, botão "Candidatar no site da empresa" com o contador |
| `/[locale]/jobs` (existente) | Opção de mostrar as vagas Startup misturadas, com a etiqueta e um filtro "Startup"; decisão §11 |
| `/go/startup/[id]` | Endpoint de saída: verifica o limite, regista o `StartupApply`, devolve 302 para `url`/`applyUrl`. A ligação abre em nova tab com `rel="noopener"` |
| SOJI Pro | "Vagas SOJI" e Market Match passam a incluir as vagas Startup (ordenadas por adequação) |
**Componentes:** etiqueta `StartupBadge` (índigo neutro, ícone lucide, texto "Startup"), contador "1 de 3 esta semana", os 3 cartões de convite (§8).

## 7. Regras do limite (opção B)
| Quem | Candidaturas Startup por semana | Como se conta |
|---|---|---|
| Sem conta | **1** | `anonKey` (cookie de 1.ª parte `sj_anon`, id aleatório, 1 ano) **e** `ipHash` (função `ipHash` existente em `src/lib/cv/tokens.ts`, que roda o sal por dia): conta o maior dos dois |
| Conta grátis (incluindo conta em teste expirado ou downgrade) | **3** | `accountId` |
| SOJI Pro (pago) | **ilimitado** | — |
| Teste de 7 dias | **decisão §11** (recomendo ilimitado, como o resto da Pro) | — |
- **Semana:** semana ISO, começa segunda-feira às 00:00 de Lisboa (igual ao Market Match). O contador mostra quando renova ("renova segunda-feira").
- **Ao criar conta** a meio da semana: as candidaturas feitas sem conta nesse navegador passam para a conta (somam ao limite de 3).
- **Repetir a mesma vaga** na mesma semana não gasta outra candidatura.
- O limite é contornável (janela anónima, outro dispositivo). Aceite: é um limite honesto, não uma barreira; não usar impressão digital do navegador.
- **Privacidade:** acrescentar à política (7 línguas) uma frase sobre o contador de candidaturas (cookie funcional e código anónimo do IP, apagados ao fim de 30 dias). Precisa de aprovação do Pedro antes de publicar.

## 8. Os 3 momentos de convite (um por momento, sem urgência falsa)
| Momento | Para quem | Convite (um só) | Destino |
|---|---|---|---|
| **1.ª candidatura da semana** (logo depois do clique, na página da SOJI, enquanto o anúncio abre na nova tab) | Todos | "Antes de enviares: o teu CV passa nesta vaga? Verifica grátis." | CV Review com a vaga pré-preenchida (`src=startup-1`) |
| **Limite sem conta** (2.ª tentativa) | Sem conta | "Cria uma conta grátis: 3 candidaturas a startups por semana, alertas de vagas novas e o 'Posso candidatar-me?' detalhado." | Registo da app (`src=startup-limit-anon`); depois do registo, a candidatura continua automaticamente |
| **3.ª candidatura** (última grátis) | Conta grátis | Nota discreta junto ao botão: "Esta é a tua última candidatura grátis a startups esta semana. Na SOJI Pro, as 10 melhores da semana chegam com o CV ajustado." | Página `/pro` (`src=startup-3`) |
| **Limite com conta** (4.ª tentativa) | Conta grátis | Ecrã: o que a Pro faz (vagas que aceitam o teu país, CV ajustado e mensagem por vaga, escolha semanal) + "candidaturas ilimitadas a startups"; preço real e 7 dias grátis quando os pagamentos estiverem ligados; ligação "ver a vaga mesmo assim" que mostra o anúncio sem candidatura medida? → **decisão §11** | `/pro` ou faturação (`src=startup-limit`) |
**Textos:** EN, PT, ES; revisão de estilo (slopmonster) e `check:claims`; sem prometer tempo nem resultados.
**Proibido:** contadores de pessoas a ver, "últimas vagas", temporizadores, preços riscados sem data real.

## 9. SEO e Google Jobs
- Páginas Startup **abertas**: descrição completa visível sem login; o botão é que é medido. Isto permite `JobPosting` válido (tudo o que está nos dados estruturados está visível na página).
- `JobPosting` com `hiringOrganization` = empresa, `directApply: false`, `validThrough` a partir da data de recolha (+14 dias, como já fazemos), `jobLocationType: TELECOMMUTE` e `applicantLocationRequirements` só quando a elegibilidade é conhecida.
- **Evitar conteúdo copiado:** cada página tem um bloco próprio da SOJI acima da descrição (elegibilidade com a frase do anúncio, data da última verificação, adequação por área, ligação para vagas semelhantes). Começar com `noindex` em vagas cuja descrição tenha menos de ~150 palavras.
- **Línguas:** descrições em inglês. Indexar a ficha só em `en` (x-default); nas outras línguas a interface é traduzida mas a página fica `noindex` com canonical próprio, para não criar 7 cópias do mesmo texto. As listagens (`/jobs/startups`) são indexadas nas 3 línguas da app (EN, PT, ES).
- **Sitemap:** ficheiro próprio `sitemaps/startup-jobs-en.xml`; IndexNow nas vagas novas.
- **Vigiar:** Search Console do site inteiro durante 4 semanas (sinal de alarme §2).

## 10. Integração com a SOJI Pro
- **Market Match semanal:** usa a tabela `StartupJob` como fonte (já recolhida, mais rápido do que pedir as APIs no momento) e mantém a verificação ao vivo antes de entregar.
- **Vagas SOJI na app:** passam a incluir as vagas Startup com etiqueta, ordenadas por adequação.
- **Candidaturas:** "Candidatei-me" numa vaga Startup cria a candidatura no painel (fonte = empresa), como já acontece com as vagas do site.
- **Contador:** Pro e (decisão) teste não têm limite; a app mostra "ilimitado".

## 11. Decisões em aberto (Pedro)
1. **Etiqueta "Startup":** a lista atual inclui empresas grandes (Airbnb, Spotify, Palantir…). Opções: (a) chamar "Startup & Tech"; (b) marcar à mão `isStartup` e mostrar "Startup" só nessas; (c) manter "Startup" para todas. Recomendo **(a)** por honestidade.
2. **Teste de 7 dias:** candidaturas ilimitadas a startups (recomendo) ou 3 por semana?
3. **Listagem principal `/jobs`:** misturar vagas Startup com as atuais (com filtro) ou só na secção própria? Recomendo **secção própria** no lançamento e misturar depois de medir.
4. **No limite com conta:** deixar ver o anúncio original sem contar (só sem os extras), ou bloquear o clique até segunda? Recomendo **bloquear o clique** mas manter a descrição visível (é o que dá sentido ao limite).
5. **Passe semanal barato** (3 a 5 €): entra no lançamento ou na fase 2? Recomendo **fase 2**, depois de ligar os pagamentos da Pro.
6. **Ligar só depois dos pagamentos?** Recomendo lançar a secção com o contador **só depois** de os pagamentos da Pro estarem ligados; antes disso, a secção pode abrir **sem limite** para ganhar tráfego e SEO.

## 12. Critérios de aceitação
1. O cron recolhe só vagas remotas das 4 fontes de empregadores, sem duplicados, e fecha as que desaparecem em 2 passagens.
2. Cada vaga Startup tem página aberta com descrição completa, atribuição à fonte, etiqueta e "Posso candidatar-me?".
3. Sem conta: 1 candidatura por semana; a 2.ª mostra o convite de registo e, depois do registo, a candidatura segue.
4. Conta grátis: 3 por semana, contador visível, nota na 3.ª, ecrã de limite na 4.ª.
5. SOJI Pro: ilimitado. Mercor, micro1 e restantes vagas da SOJI: sem qualquer alteração.
6. A ligação abre o anúncio original numa nova tab (`rel="noopener"`), via `/go/startup/[id]`, que regista a candidatura.
7. Só um convite por momento; nenhum texto com urgência falsa (`check:claims` passa).
8. `JobPosting` válido no Rich Results Test nas fichas indexadas; sitemap próprio; `noindex` nas fichas não-EN e nas descrições curtas.
9. Política de privacidade atualizada (7 línguas) com a frase do contador, aprovada pelo Pedro.
10. Eventos GA4 e contadores no admin: `startup_view`, `startup_apply`, `startup_limit_hit` (com tipo), `startup_cv_check`, `startup_pro_click`, `startup_signup`.
11. Testes unitários: semana ISO de Lisboa, regras do limite por tipo de utilizador, migração da contagem anónima para a conta, deduplicação, fecho por `missCount`.
12. Smoke test local das páginas principais antes do deploy (regra da memória) e nenhum `.env` no zip.

## 13. Esforço (estimativa)
| Bloco | Dias de desenvolvimento |
|---|---|
| Modelo de dados + cron de recolha + fecho + deduplicação | 2 |
| Páginas (listagem, ficha, SEO, sitemap, `JobPosting`) | 2 a 3 |
| Contador e endpoint de saída (anon, conta, Pro) + migração anon → conta | 1,5 |
| 3 momentos de convite + textos EN/PT/ES | 1 a 1,5 |
| Integração SOJI Pro (Market Match, vagas da app, candidaturas) | 1,5 |
| Métricas, admin, política de privacidade, testes, smoke test | 1,5 |
| **Total** | **~10 a 12 dias** |
Fase 2 (separada): descoberta automática de empresas, passe semanal, tradução de descrições.

## 14. Riscos
- **Termos das APIs** podem não permitir uso comercial por terceiros com limites: bloqueador até ser lido.
- **SEO do site inteiro:** muitas páginas parecidas com os anúncios originais. Mitigação: bloco próprio, `noindex` nas curtas e nas não-EN, arranque com ~centenas de vagas, vigilância no Search Console.
- **Confiança:** limite visto como "cobrar por vagas públicas". Mitigação: descrição sempre aberta, explicação clara, sem urgência falsa.
- **Carga no alojamento/BD:** 2 passagens por dia; manter dentro dos limites (atenção à mudança para Supabase).
- **Etiqueta enganadora** se chamar "Startup" a empresas grandes (§11.1).

---

## 15. Revisão de 25/11/2026 (crítica e poll com o Pedro): prevalece sobre as secções acima

| Tema | Decisão final |
|---|---|
| Nome | Secção e etiqueta **"Tech & Startups"**. A lista é sobretudo de empresas tech grandes: 110 quadros Greenhouse, 78 Ashby, 16 Lever e 1 Workable. Rota: `/[locale]/jobs/tech-startups`. |
| Limite | **Suave, nunca bloqueia.** Sem conta: 3 por semana. Conta grátis: 5 por semana. Pro: ilimitado. Passado o limite, aparece um único ecrã (criar conta, ou o que a Pro dá) e a ligação para o anúncio original **continua ativa**. Só se perdem os extras: registo no painel, CV ajustado e escolha semanal. Motivo: bloquear a candidatura numa página com `JobPosting` pode violar as políticas do Google Jobs e afetar o site inteiro. |
| Contagem sem conta | **Só pelo cookie** funcional `sj_anon`, sem IP. A `ipHash` existente muda o sal todos os dias e não serve para contar por semana. Também deixa de bloquear quem partilha rede. A política de privacidade só menciona o cookie. |
| Elegibilidade | O veredicto "Posso candidatar-me?" e o filtro correspondente ficam **só na Pro e no trial**, como decidido para a App. A ficha pública mostra a frase do anúncio sobre países. |
| Indexação | Ficam indexadas todas as fichas em inglês com descrição de 150 palavras ou mais. **Travão semanal:** se as impressões ou as páginas indexadas das vagas com referral (Mercor e micro1) caírem mais de 15 % no Search Console, as fichas Tech & Startups passam a `noindex` e o Pedro é avisado. |
| Calendário | **Fase 1 já:** recolha, páginas, SEO, contador e convites. O contador fica construído mas **desligado** (`tech_jobs_limit_enabled`, OFF) até os pagamentos da Pro estarem ligados. O passe semanal sai, porque não faz sentido com um limite suave. O teste de 7 dias é ilimitado, como o resto da Pro. |

### Correções técnicas à especificação
- **Bases de dados, depois do corte de 25/11:** o `StartupJob` (agora `TechJob`) e o `TechJobApply` ficam no **MySQL**, junto com o site. As contas estão no Supabase: o `TechJobApply.accountId` guarda o id como texto, sem chave estrangeira, e entra em `deleteAccountData` e `exportAccount`. O Market Match passa a ler estas vagas de um espelho no Supabase, como o `JobMirror`, numa fase seguinte. Na fase 1 continua com a recolha ao vivo.
- **`JobPosting`:** emitir sempre `applicantLocationRequirements`, com `Worldwide` quando o anúncio não restringe os países. Sem isto, o Rich Results Test marca a vaga como inválida (verificado a 12/10).
- **Descrição:** guardar o texto inteiro, sem o corte em 6000 caracteres, para os dados estruturados corresponderem ao que está visível. Uma descrição curta fica `noindex`.
- **Recolha em lotes:** os crons da Hostinger cortam aos 100 s. Cada chamada processa uma fatia de quadros (1 pedido por segundo por anfitrião) e guarda o cursor. Uma vaga fecha depois de 2 passagens completas em que não aparece.
- **Workable:** sai, porque é só 1 quadro.
- **Termos das APIs:** ver a §16.

## 16. Termos das APIs (verificação de 25/11/2026)

**Conclusão:** nenhuma das três fontes proíbe a leitura nem a republicação por terceiros, e nenhuma a autoriza de forma explícita. Os termos encontrados obrigam os clientes (os empregadores) e não quem lê a API pública. O texto das vagas pertence a cada empregador. **Não é bloqueador**, desde que se cumpram as condições abaixo.

| Fonte | O que dizem | robots.txt |
|---|---|---|
| Greenhouse | A documentação apresenta a API como forma de montar a página de carreiras do próprio empregador, com aviso de limite de pedidos. O Master Subscription Agreement só obriga clientes e exclui terceiros beneficiários. Não há termos de API para terceiros. | `boards-api`: só `Disallow: /embed/`; `/v1/boards` permitido |
| Lever | O README da Postings API diz que as vagas publicadas «may be scraped by third parties». Os termos de serviço só obrigam clientes. Não há proibição a agregadores. | `api.lever.co`: `Allow: /`, `Crawl-delay: 1`. `jobs.lever.co`: `ai-train=no` |
| Ashby | A API serve para preencher a página de carreiras do próprio empregador. Os termos só obrigam clientes. Uma vaga com `isListed: false` só deve estar acessível por ligação direta. | `api.ashbyhq.com/robots.txt` devolve 401 (desconhecido) |

**Condições obrigatórias na implementação:**
1. No máximo 1 pedido por segundo por anfitrião, com `User-Agent` identificado.
2. Excluir as vagas Ashby com `isListed: false`.
3. Ligar sempre ao anúncio original (`absolute_url`, `hostedUrl`/`applyUrl`, `jobUrl`/`applyUrl`). A candidatura é sempre feita no site do empregador.
4. Atribuição visível ("Lida do site de carreiras de {empresa} via {fonte}"), sem logótipos dos ATS e sem sugerir parceria.
5. Nunca usar estas vagas para treinar modelos (`ai-train=no` do Lever).
6. Remover a pedido: email de contacto na página e remoção de uma empresa inteira em até 48 h (lista `TECH_JOBS_OPT_OUT`).
7. Mais tarde, ler o guia "Dedicated Partner Job Feeds" do Ashby, uma via oficial para parceiros, e pedir confirmação escrita se o volume crescer.

Não é parecer jurídico. A decisão de avançar é do Pedro (feita a 25/11, "Sim").
