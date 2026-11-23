# Revisão da base de dados, migração Supabase e fundadores

Data: 19/11/2026. Autor: Codex. Pedido: analisar o texto de passagem, a especificação e o projeto, sem desenvolver.

Este documento regista a auditoria inicial. O [§19 da especificação](ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19.md#19-espelho-automático-auth-e-cv-cifrado--app-052) indica a situação revista após os lotes de desenvolvimento.

## 1. Conclusão

A direção arquitetural é coerente com os objetivos: mover os dados da App e Academy para Postgres/Supabase, usar Supabase Auth para login social e tirar os ficheiros de CV do MySQL. A divisão por uma base dona de cada conjunto de dados evita uma sincronização bidirecional difícil de manter.

Contudo, **a migração funcional ainda não existe**. A infraestrutura foi preparada; os percursos da app continuam ligados ao MySQL. E a Parte A, embora implementada e com testes verdes, tem falhas nos limites de capacidade, na recuperação de lugares e no ciclo dos avisos. Recomendo corrigir estes pontos antes de publicar ou ativar a perda de preços de fundador.

Não houve desenvolvimento, migração, deploy, envio de e-mails, cobrança ou alteração de configurações nesta revisão. Foram criados apenas este relatório e registos de memória.

## 2. Âmbito e qualidade da evidência

Fontes principais lidas:

- Texto anexado pelo Pedro, incluindo a pergunta original, as explicações anteriores e a passagem de trabalho.
- `docs/ESPECIFICACAO_SUPABASE_APP_FUNDADORES_2026-11-19.md`, com atenção às decisões, tarefas e à secção 14.
- `docs/ANALISE_BASE_DE_DADOS_SOJI_APP_2026-11-19.md`.
- Protocolo e HANDOFF de `Candidaturas em Bulk/Estrategia Social/soji-app/` e secções relevantes da especificação inicial de 10/11.
- Esquemas MySQL/Supabase, gerador de esquema, migrações Supabase e código dos fundadores, trial, checkout, webhook, permissões, sessões, exportação e eliminação.
- Clientes Supabase, configuração dos testes, testes relevantes e script de empacotamento.

Validação nesta sessão:

- `npx vitest run`: **857 testes passaram, em 96 ficheiros**.
- `npx tsc --noEmit --incremental false -p .`: passou.
- Diagnóstico sem escritas das funções de prazo: reproduzidos os resultados de restauração, cancelamento e adesão tardia descritos abaixo.
- Consultas remotas apenas de leitura à Supabase: contagens e configuração, sem ler perfis, CVs ou divulgar segredos.
- Documentação oficial Supabase consultada em 19/11/2026 para sessões, chaves e ligações Prisma.

Limites: não foi inspecionado o servidor Hostinger, nem executado um pagamento, login Google, envio real ou ensaio de migração. O estado de produção referido no handoff continua a ser evidência documental. Não foi feita auditoria integral de todas as funcionalidades, rotas ou dependências do projeto.

## 3. Estado efetivamente encontrado

| Área | Evidência atual | O que ainda falta |
|---|---|---|
| Dados da app | Consultas continuam a importar `prisma` MySQL | D4 e adaptação dos consumidores |
| Login | `acad_s`, `AcademySession`, scrypt, conta AcademyLearner | Integrar Auth, callback, renovação de cookies e ligação de identidades |
| Cliente Supabase | Segundo Prisma e clientes Auth disponíveis | Percursos reais ainda não os usam |
| Postgres remoto | 44 tabelas de aplicação + `_prisma_migrations`; 45/45 com RLS; 3 migrações concluídas; 11 FKs | FKs da app para a conta e modelos de D2 |
| Dados migrados | 0 AcademyLearner e 0 utilizadores Auth no projeto consultado | Migração e verificação de dados |
| API pública | 0 privilégios explícitos de tabela para anon/authenticated; pedido anónimo correto à AcademyLearner devolveu 401/42501, permission denied | Testar também utilizador autenticado e cobertura das restantes superfícies |
| Storage | Bucket `cv-files` privado, limite 6 MiB | Cifra/upload/download/eliminação/migração dos ficheiros |
| Fundadores | Calendário, cálculo de preço, avisos, ligação de e-mails e admin implementados localmente | Correções desta revisão e validação integrada |
| Produção | A18 continua por concluir na especificação | Não confirmada diretamente nesta sessão |

`appDbTarget()` já reconhece APP_DB, mas nenhuma camada funcional `appDb()` faz a troca dos acessos. **Mudar apenas APP_DB para supabase ainda não migra a app.**

O esquema Postgres conserva `passwordHash`, `failedLogins` e `lockedUntil`. Isto diverge de B5, que prevê removê-los. Como não há contas migradas, a existência destas colunas não prova que hashes tenham sido copiados. A futura migração deve excluir esses valores deliberadamente.

## 4. O que significa passar para Supabase

Há três trabalhos distintos:

1. **Postgres:** mover conta, dados de negócio, Academy e lista de fundadores, mantendo ids e relações.
2. **Auth:** substituir sessões/passwords próprias por autenticação Supabase, incluindo Google e eventualmente Apple.
3. **Storage:** mover os ficheiros binários para um bucket privado e cifrá-los antes do envio.

Mover só a base de dados não acrescenta o botão Google. Instalar as bibliotecas Auth também não muda o login que já existe.

O plano atual pode reduzir armazenamento, backups e trabalho do MySQL na Hostinger. O processo Next.js, renderização, consultas, verificações e coordenação dos runners continuam onde já correm. Não há medição nesta sessão que permita quantificar a redução de CPU/RAM ou a melhoria de velocidade.

A complexidade principal está nas dependências: páginas públicas da Academy, certificados, perfil público, admin, preços, pagamentos, importação de vagas guardadas, crons, runners e direitos de dados. A divisão MySQL/Supabase mantém ainda dependências do MySQL, como AppSetting e registos de e-mail.

O modo sessão na porta 5432 é uma escolha tecnicamente compatível com Prisma e com o processo Node persistente. O endereço correto deve continuar a vir da configuração do projeto. A documentação admite ligação direta ou modo sessão para migrações. A medição feita no Mac não substitui o teste Hostinger → Supabase de B2. [Supabase: Prisma](https://supabase.com/docs/guides/database/prisma), [ligações Postgres](https://supabase.com/docs/guides/database/connecting-to-postgres).

## 5. Como funcionam os grupos e as entradas

Há três conceitos independentes:

| Conceito | Regra atual |
|---|---|
| Reserva de preço | Confirmação da lista atribui grupo/lugar |
| Entrada na app | Conta, trial e capacidade configurada no admin |
| Subscrição | Checkout Stripe e estado recebido pelo webhook |

A lista é uma waitlist de fundadores, não uma autorização automática de acesso.

- Confirmações 1–50: grupo 1, 19 €/mês ou 190 €/ano.
- Confirmações 51–100: grupo 2, 24 €/mês ou 240 €/ano.
- A partir da 101.ª: preço normal, 29 €/mês ou 290 €/ano. Não é uma terceira reserva limitada de 50 lugares.
- Quem cria conta sem confirmar a lista não ocupa automaticamente um lugar de fundador: paga o preço normal ou aceita o convite e confirma.
- Um lugar perdido continua contado; não é atribuído novamente.
- Um antigo fundador que perde o lugar recebe o preço do grupo aberto quando volta. Se esse grupo ainda for o primeiro, pode continuar a obter 19 €, apesar da perda formal.

Portanto, as próximas 50 **confirmações da lista** avançam de grupo automaticamente. As próximas 50 **entradas na app** não são uma unidade equivalente.

## 6. Falhas prioritárias da Parte A

### 6.1 Capacidade: trials expirados continuam a ocupar os 50 lugares

**Confirmado por leitura dos caminhos de escrita e contagem. Prioridade alta.**

`effectivePlan()` transforma o trial expirado em FREE apenas no cálculo de acesso. A linha continua com `plan = TRIAL`. `startTrial()` e `startCheckout()` contam TRIAL/ACTIVE/PAST_DUE diretamente na base, sem excluir trials terminados.

Exemplo com o limite por defeito de 50:

1. Cinquenta contas iniciam o trial.
2. Os sete dias acabam e nenhuma paga. Para acesso, são FREE; na base, continuam TRIAL.
3. A contagem continua em 50: novas contas ficam bloqueadas.
4. Um desses fundadores tenta subscrever durante os três dias: `ent.plan` é FREE, por isso o checkout verifica o limite, encontra 50 e pode responder `full`.

Isto bloqueia precisamente o percurso que os avisos promovem. Não encontrei uma rotina automática que liberte estas linhas ao expirar o trial.

Também há dois problemas de capacidade relacionados: CANCELED_UNTIL_END não entra na contagem apesar de ainda ter acesso, e contar antes de reservar não impede várias contas de ultrapassarem o teto em simultâneo.

Referências: `src/app/actions/app-billing.ts:28`, `:69`; `src/lib/app/entitlements.ts:38`; `src/lib/app/settings.ts`, DEFAULT_SEAT_CAP.

Recomendação: definir ocupação pela validade efetiva do acesso; separar reserva operacional e reserva comercial; garantir atomicidade das novas reservas e permitir a conversão de uma conta já admitida.

### 6.2 Guardar cartão e ativar a subscrição são ações diferentes

**Divergência funcional confirmada. Prioridade alta.**

Os textos pedem para adicionar um método de pagamento. O código abre um Checkout em `mode: subscription`, sem trial Stripe. O objetivo efetivo é contratar a subscrição; guardar só um cartão não satisfaz uma condição autónoma no código.

Além disso, o webhook pode ainda não ter atualizado a conta quando o cron avalia a perda. Um Checkout aberto antes do prazo pode continuar válido depois do prazo, porque o preço foi escolhido na criação da sessão. Não há neste fluxo uma política explícita que concilie esses casos.

Recomendação: definir a condição exata — subscrição ativada/pagamento aceite ou apenas cartão guardado — e o tratamento de Checkout em curso, pagamento assíncrono e webhook atrasado. Se o pretendido é apenas guardar cartão, falta esse percurso. Se é subscrever, os textos devem dizê-lo.

Referências: `src/app/actions/app-billing.ts:87`, `src/lib/app/billing-sync.ts`, `src/lib/app/copy-trial-emails.ts`.

### 6.3 Ligar os e-mails não garante aviso prévio antes da perda

**Confirmado no cálculo e envio. Prioridade alta.**

Com a flag desligada, o preço é preservado. Mas ligar a flag aplica imediatamente o prazo antigo calculado a partir de trialEndsAt. Uma pessoa cujo trial terminou há uma semana pode perder o preço logo nesse momento, sem receber os três avisos.

Mesmo com a flag ligada desde o início, falhas SMTP ou esgotamento da quota podem impedir os avisos. O código descarta avisos com mais de 24 horas e mantém a perda no fim. O comentário «ninguém perde sem ser avisado» é, portanto, mais forte do que a garantia implementada.

O cron ainda depende de `app_enabled`, mas o cálculo de preço depende da flag dos e-mails: os dois mecanismos não têm exatamente as mesmas condições.

Recomendação: prazo de fundador persistido, regra explícita de ativação para contas existentes e política para falhas prolongadas de envio. A decisão comercial sobre exigir envio aceite pelo fornecedor antes de iniciar o prazo deve ser confirmada pelo Pedro; envio aceite não significa entrega na caixa de entrada.

Referências: `src/lib/pro/waitlist.ts:58`, `src/lib/app/trial-notices.ts:64`, `src/app/api/cron/application-emails/route.ts:44`.

### 6.4 Restaurar o lugar no admin não restaura o benefício de forma duradoura

**Reproduzido nas funções puras. Prioridade alta.**

O botão limpa forfeitedAt, mas mantém trialEndsAt antigo. Com a flag ligada, `windowState()` volta imediatamente a devolver forfeited. O cron pode registar outra perda e reenviar o aviso, porque o botão também apaga o registo desse aviso.

Recomendação: a restauração precisa de uma exceção explícita ou de um novo prazo, registado e auditado. Limpar só o marcador não chega.

Referências: `src/app/admin/app-actions.ts:60`; `src/lib/pro/window.ts:40`.

### 6.5 Preço de fundador depois de cancelar uma subscrição paga

**Reproduzido nas funções puras; falta regra de ciclo de vida.**

Ao passar para um plano pago, billing-sync limpa trialEndsAt. Depois do cancelamento definitivo, uma conta FREE sem forfeitedAt continua a conservar o preço pelo cálculo atual. Não encontrei nesse caminho a perda do benefício quando termina a subscrição, apesar da comunicação «enquanto a subscrição estiver ativa».

Recomendação: definir se regressos após cancelamento mantêm ou perdem o preço e guardar esse direito separadamente do trial. Se a regra for a continuidade da subscrição, a implementação atual precisa de a fazer cumprir.

Referências: `src/lib/app/billing-sync.ts:74`; `src/lib/pro/window.ts:54`.

### 6.6 Uma reserva pode beneficiar duas contas

**Cenário demonstrável pela condição da consulta; não foi criado em base real.**

Se uma reserva do e-mail A for ligada à conta B, `founderRowFor()` continua a encontrá-la para a conta A pela coincidência de e-mail. A consulta não exclui as linhas já ligadas a outra conta. O mesmo lugar pode, assim, justificar preço em duas contas e sofrer avisos/prazos de contas distintas.

Recomendação: a ligação explícita deve prevalecer também para excluir outros titulares; confirmação e troca de titular precisam de validação transacional.

Referência: `src/lib/pro/waitlist.ts:43–47`.

### 6.7 Avisos podem ficar presos após uma interrupção

**Risco de recuperação identificado por leitura; não foi interrompido um processo real.**

O código cria TrialNotice antes do envio. Se o processo parar depois dessa criação e antes de concluir, a próxima execução vê o kind como tratado, mesmo com sentAt e skippedAt vazios. A falha explícita devolvida pelo fornecedor é tratada, mas a interrupção do processo não tem recuperação equivalente.

No aviso final, também pode haver interrupção entre criar TrialNotice e atualizar forfeitedAt. A existência da linha impede nova tentativa desse passo.

Recomendação: estado pendente com prazo de recuperação, tentativas e distinção entre reservado, enviado e ignorado. Um fornecedor que aceite o e-mail antes de uma falha local ainda pode originar duplicação; a chave única local não garante entrega exatamente uma vez.

O limite `take: 500`, sempre nas contas mais antigas, também precisa de paginação antes de aumentar muito o teto: contas já concluídas podem ocupar o lote e adiar as seguintes.

Referência: `src/lib/app/trial-notices.ts:66–109`.

## 7. Outros limites da análise original da base de dados

### Exportação e eliminação

A lista ACCOUNT_TABLES é uma boa salvaguarda de inventário, mas o teste apenas verifica se os nomes constam da lista. **Não verifica que a exportação e a eliminação efetivamente percorrem cada tabela.**

Na exportação atual não encontrei as coleções de CancelReason, JobReport nem WeeklyMatchItem, embora existam dados relacionados e algumas tabelas constem do inventário. A eliminação possui tratamento próprio destes grupos. Também é necessário reconciliar a exportação da conta unificada com os dados Academy.

Não é correto concluir que «o teste garante exportação completa». Recomendo um teste comportamental com dados sintéticos em cada categoria e exceções documentadas.

Referências: `src/lib/app/account-data.ts`, `src/lib/app/account-data.test.ts`.

### Proteção de dados

O plano C cifra os ficheiros binários enviados para Storage. Isso **não cifra automaticamente** texto extraído, JSON das versões, perfil, resultados do Market Match ou montantes financeiros. Migrar de fornecedor também não equivale a acrescentar cifra de aplicação a esses campos.

A RLS sem políticas é coerente com proibir acesso pela API pública. Porém, as consultas Prisma com a ligação privilegiada continuam a depender das verificações de conta no servidor. Não há isolamento automático por utilizador apenas por ligar RLS neste desenho. É preciso testar acesso cruzado entre duas contas.

## 8. Lacunas da especificação Supabase

1. **D4 é trabalho estrutural, não uma troca de URL.** Os dois clientes precisam de um contrato compatível, incluindo transações, JSON/DbNull, Decimal, SQL específico e nulabilidade de fileData. Parte da adaptação de Storage terá de acompanhar a compatibilidade do cliente.
2. **FKs ainda incompletas.** As 11 existentes são sobretudo relações Academy; o gerador ainda não acrescenta as relações de conta da app. Ao acrescentar cascades, preservar a política de anonimização e retenção dos certificados e histórico de faturação.
3. **Faltam modelos de D2:** JobMirror, JobTranslationMirror e StripeEventApp não constam dos 44 modelos gerados. Há trabalho adicional além de encaminhar consultas.
4. **Auth tem apenas clientes auxiliares.** Faltam callback, resolução da conta, renovação de cookies integrada no proxy existente, registo, recuperação, logout e ciclo completo Google.
5. **Limite de duas sessões não está resolvido.** A documentação descreve sessão única, não um ajuste genérico de duas. A API admin de logout requer um JWT; a chave secreta não é uma API SQL para listar/apagar auth.sessions. É necessário definir o mecanismo privilegiado e a eficácia da revogação de JWTs já emitidos. [Sessões](https://supabase.com/docs/guides/auth/sessions), [admin signOut](https://supabase.com/docs/reference/javascript/auth-admin-signout).
6. **Teste REST anterior precisa de ser mais preciso.** O script local envia a publishable key também como Bearer. A documentação indica apikey para essa chave e JWT de utilizador no Authorization. Nesta sessão repeti o pedido só com apikey e obtive permission denied, confirmando que a tabela consultada está bloqueada. Aceitar qualquer 404 como prova de RLS seria insuficiente. [Chaves API](https://supabase.com/docs/guides/getting-started/api-keys).
7. **Login social e e-mail diferente exigem recuperação.** Google com outro e-mail pode criar outra conta; Apple pode fornecer um endereço de retransmissão privado. A ligação da lista de fundadores não é uma fusão de duas contas SOJI nem de duas subscrições. O percurso deve explicar isto e evitar duplicações.
8. **Migração precisa de reexecução segura.** createMany/skipDuplicates não é, por si só, reconciliação de alterações em linhas já copiadas. Contagens e hash de ids/datas podem coincidir com conteúdo diferente. Incluir conteúdo normalizado relevante, ficheiros e verificação dos vínculos Auth.
9. **Eliminação cruza serviços.** Postgres, Auth, Storage, MySQL e Stripe não partilham uma transação. D13/D41 precisam de estados recuperáveis, novas tentativas e inventário dos registos que ficam. Não há ainda rotina global por e-mail.
10. **Atraso das vagas não tem teto garantido de dez minutos.** Dez minutos é a frequência planeada. Uma falha prolongada de sincronização pode produzir atraso maior; faltam indicador de último sucesso, monitorização e reconciliação das eliminações.
11. **Recuo após reabrir escritas não é instantâneo.** Voltar ao MySQL congelado perde as alterações entretanto feitas na Supabase. O texto de D20 reconhece isto; deve continuar a ser um limite operacional explícito.

## 9. Contradições documentais a reconciliar

- A secção 14 diz corretamente que os textos foram aprovados; a secção 10 e uma entrada antiga da secção 12 ainda os apresentam como pendentes.
- DEC-20 mantém AcademyLearner; B5, tabela 4.1 e D15 ainda referem Account como renomeação.
- B0a/B3 conservam exemplos antigos de variáveis e localização do cliente; as anotações posteriores dão os nomes atuais. O ficheiro exporta `sdb()` como função.
- B6 ainda aponta o teste REST como pendente, enquanto B0a/secção 14 dizem validado. Esta revisão confirma o bloqueio anónimo da AcademyLearner com o cabeçalho correto, sem certificar todas as superfícies.
- Parte A fala em seis tipos de aviso e sete pré-visualizações. Não é necessariamente contradição: o teste gera cinco avisos para um fundador e dois para um não fundador. Convém explicitar a contagem.
- DEC-30 isenta quem confirma a lista depois do fim do prazo antigo. O teste confirma que esse lugar pode ficar reservado sem prazo. É uma exceção comercial significativa; não encontrei no texto anexado confirmação direta do Pedro desta regra específica.
- A13 diz convite no registo concluído e no plano. Nesta leitura, o componente de convite foi encontrado na página billing, sem utilização equivalente encontrada no registo/onboarding.
- O HANDOFF geral tem topo desatualizado e simultaneamente entradas de deploy posteriores. A fonte mais específica de 19/11 é melhor para este trabalho, mas os dois registos devem ser reconciliados antes da execução.

Estas divergências não foram corrigidas na especificação durante a análise. As recomendações deste relatório não passam a decisões aprovadas por serem documentadas aqui.

## 10. Ordem recomendada para retomar, após autorização

1. Corrigir capacidade, conversão de trial expirado e titularidade da reserva; testar os cenários das 50 contas e das duas contas.
2. Fechar a condição comercial de conversão, continuidade após cancelamento, adesão tardia e recuperação de lugares.
3. Tornar o calendário e os avisos recuperáveis, incluindo ativação tardia, SMTP indisponível e webhook atrasado.
4. Reconciliar especificação e handoff; manter a Parte A independente da migração.
5. Preparar ambiente Supabase separado e medir Hostinger → Supabase; completar esquema, FKs e modelo de acesso.
6. Integrar D4 em conjunto com os percursos que dependem do formato dos dados; depois Storage, Auth, espelho de vagas, webhook, admin, crons e runners.
7. Ensaiar cópia, verificação, recuperação e eliminação com dados sintéticos; só depois realizar o ensaio autorizado com dados reais.
8. Preparar mudança controlada com manutenção, backup/restauro verificado e critérios de aceitação. Publicação, envios e ativação mantêm as autorizações próprias.

Critérios mínimos antes de ativar a perda do preço: 50 trials expirados não bloqueiam a operação; fundador consegue pagar no prazo; restauração permanece válida; nenhuma reserva beneficia duas contas; falha/reinício não perde o processamento; estado Stripe e preço convergem segundo a regra escolhida.

**Parecer final:** a base técnica preparada é aproveitável e a arquitetura proposta faz sentido. O projeto está numa transição iniciada, com regras de fundadores implementadas mas ainda com falhas relevantes. Os testes verdes sustentam os casos já escritos; não sustentam declarar a Parte A pronta para ativação nem a migração próxima de concluída.
