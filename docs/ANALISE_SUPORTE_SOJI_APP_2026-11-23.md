# Suporte e gestão de contas da SOJI App

23 de novembro de 2026 · Análise de produto e leitura estática do código local

## Recomendação

Transformar `/admin/app` na área de operação da SOJI App, com **Suporte**, **Contas** e **Subscrições** como primeiras abas de trabalho. O ticket é a unidade de atendimento e a conta é o ponto de ligação entre conversas, acesso ao produto, pagamentos e comunicações. A experiência do utilizador pode ter aspeto de chat, com uma conversa assíncrona por assunto e histórico no próprio produto.

A primeira versão deve permitir receber e responder a pedidos, localizar qualquer conta da App, convidar pessoas por email, conceder PRO gratuito e diagnosticar pagamentos antes de enviar um aviso. Campanhas aproveitam o editor e a fila da Newsletter, com uma fonte explícita de elegibilidade para contactos da App. Reembolsos no backoffice, automações e chat em direto são evoluções posteriores.

## 1. Estado atual

| Área | O que o código local já oferece | Consequência para o suporte |
|---|---|---|
| Visão geral | `/admin/app` tem KPIs, flags, capacidade, motivos de cancelamento, últimas 20 contas e pesquisa por nome/email limitada a 20 resultados. | Há base para a visão geral. A lista diária de contas precisa de paginação, filtros operacionais e definição coerente do universo. A pesquisa atual inclui contas da Academy ou eliminadas se corresponderem à pesquisa. |
| Ficha individual | `/admin/app/[id]` mostra verificação, onboarding, datas, referência Stripe, candidaturas agregadas, últimos Market Matches, eventos e acessos. Edita nome/título, regista meses, concede teste e faz downgrade sem Stripe. | Reaproveitar a ficha como ponto de entrada de suporte. Os meses registados em `creditMonths` ainda não aplicam um cupão. A área de reembolso remete para o Stripe. |
| Identidade | `AcademyLearner` é a conta partilhada pela App e Academy. O `User` do NextAuth pertence ao admin. A App tem registo, verificação, recuperação e sessão. | Convidar para a App a partir da conta partilhada, com tratamento de contas existentes, incluindo quem só usa Academy. A identidade de equipa tem um ciclo próprio. |
| Acesso | `getEntitlement` calcula o plano efetivo e as funcionalidades com base no estado, datas e tier. O trial é local e pode expirar antes de mudar o valor guardado na conta. | Mostrar o estado efetivo com motivo, data e origem. Os rótulos da lista precisam de coincidir com a experiência dentro da App. |
| Pagamentos | Checkout mensal/anual, portal e sincronização Stripe. `SubEvent` guarda pagamentos, falhas, mudanças e referências. A conta guarda IDs Stripe, fim de período e tier. | A cadência e o preço da subscrição têm de vir do item Stripe. Os registos atuais da conta não guardam a cadência. A última tentativa, próxima cobrança, fatura e atualidade da sincronização precisam de dados adicionais. |
| Fundadores | Lista própria com confirmações, associação à conta, vagas, avisos e restauro. Existem regras de admissão e checkout pendente. | Mostrar grupo, elegibilidade, prazo e estado do checkout quando o ticket é sobre preço ou lugar. Usar ações existentes e manter o histórico. |
| Atendimento | Existe fila de revisão humana do CV, com estado, resposta e notificação, e reporte de vagas no Market Match. Na navegação e rotas revistas não encontrei tickets de suporte gerais. | Integrar atalhos para esses fluxos. Revisão humana é uma prestação associada a plano/crédito, com regras próprias. |
| Mensagens | Sino `AppNotification`. `sendTransactional` usa adaptadores de email e regista tentativas em `EmailLog`. Newsletter tem editor, testes, fila, segmentação, estatísticas e consentimento promocional. | Reutilizar sino, email e campanhas. O estado atual `SENT` é sucesso devolvido pelo transporte, insuficiente para comprovar entrega. |
| Privacidade | Definições, exportação, eliminação/anonimização da conta e rotina de limpeza. O log de acessos do admin usa o MySQL diretamente. | Incluir tickets e anexos nos fluxos de dados aplicáveis e decidir onde fica a auditoria após a transição da App. |

O inventário cobre 34 ficheiros de página e sete handlers no grupo de rotas da App. A revisão aprofundou ações, modelos e serviços que alimentam os percursos de atendimento. O APP-121 continua marcado como bloqueado, embora a ficha e parte das ações já existam. Os tickets de billing e as notas históricas têm datas diferentes. O código local é a evidência para as capacidades descritas. A checklist de 23/11 documenta deploy e espelho de vagas com a App ainda no percurso MySQL. O checkout revisto mantém o acesso da App a PostgreSQL limitado a ambientes locais. O estado de flags, contas, Stripe, correio e permissões reais requer validação posterior.

## 2. Navegação proposta

| Aba | Trabalho diário |
|---|---|
| **Visão geral** | Pedidos por responder e por vencer, pagamentos por recuperar, emails falhados e filas operacionais atrasadas, com ligação direta para cada vista filtrada. |
| **Suporte** | Inbox de tickets, conversa, notas internas, responsável, prioridade e resolução. |
| **Contas** | Pesquisa e filtros completos, convites, PRO gratuito, acesso efetivo e ficha com histórico. |
| **Subscrições** | Planos pagos mensais e anuais, faturas, falhas, renovações, cancelamentos, divergências e ações Stripe permitidas. |
| **Comunicações** | Envios de serviço por conta, modelos e histórico. Atalho para criar e acompanhar campanhas na Newsletter com o segmento SOJI App. |
| **Operações** | Market Match, vagas reportadas, agentes de CV/entrevista, revisão humana e lugares de fundador, com links para as filas existentes. |
| **Configuração** | Flags, capacidade, tipos de ticket, modelos, permissões e auditoria. |

A inbox deve ter lista e conversa lado a lado em desktop, com contexto da conta num painel. Em mobile, a lista abre a conversa em ecrã próprio. Para a tabela de contas, seguir o padrão do backoffice para pesquisa, filtros, ordenação, paginação, seleção, confirmação e cartões mobile. Um operador que abre um ticket deve conseguir chegar à ficha em um clique e regressar ao mesmo filtro.

## 3. Suporte em conversa

### Percurso do utilizador

- **Onde entra.** Item Ajuda na navegação, no menu mobile e em Definições. Atalhos em Plano, login, verificação, recuperação, onboarding e em erros de processamento. Contas gratuitas, em trial, em atraso e só de leitura devem poder contactar suporte.
- **O que envia.** Categoria, assunto e primeira mensagem. A pessoa pode continuar a enviar mensagens no mesmo ticket antes ou depois da resposta. Pode abrir um segundo ticket para outro assunto. Mostrar número, estado, mensagens e última atualização.
- **Contexto.** Um atalho de ecrã pode sugerir categoria e associar uma referência como vaga, semana ou pedido de CV. Mostrar à pessoa o contexto enviado. Guardar apenas a referência e informação operacional relevante. Começar com texto e links internos. Avaliar anexos privados depois de definir acesso, limites, expiração e finalidade.
- **Quando está sem acesso.** Formulário de recuperação de suporte fora da sessão, com limites de envio e confirmação de posse do email, ou uma caixa dedicada para triagem inicial. Respostas sobre dados pessoais, cobrança ou alterações de conta exigem verificação adequada ao pedido. Se a App estiver indisponível, manter acessível o canal de ajuda.
- **Quando há resposta.** Notificação no sino e email breve com ligação para a conversa após login. Se o email falhar, a mensagem permanece disponível na App. Propor resposta direta por email como etapa posterior, depois de resolver associação de respostas, identidade, duplicados e devoluções.

### Percurso da equipa

1. Fila **Precisa de resposta** ordenada pela primeira mensagem por responder, com filtros por estado, prioridade, tema, idioma, responsável e incidentes. Outras vistas iniciais **Sem responsável**, **À espera do cliente**, **À espera da equipa** e **Resolvidos**.
2. Abrir a conversa com linha temporal, indicador de mensagens novas, dados mínimos da conta, estado do acesso e links para conta/subscrição ou objeto relevante.
3. Responder ao utilizador ou escrever uma nota interna em campos visualmente distintos. Adicionar responsável, etiquetas, prioridade e motivo de fecho. Guardar data da primeira resposta e do fecho. Usar respostas guardadas editáveis e adaptadas ao idioma.
4. Uma nova mensagem num ticket resolvido reabre-o dentro de uma janela a definir. Fora dela, permitir abrir outro ticket com referência ao anterior. Acrescentar ligação entre duplicados e escalamento interno antes de considerar fusão de conversas.
5. O envio repetido por duplo clique ou falha de rede deve preservar uma só mensagem. Uma resposta simultânea deve aparecer no histórico e a interface deve avisar que outro operador respondeu entretanto. Registar transições, notas, atribuição e notificações. Os estados internos ficam visíveis apenas à equipa.

Estados sugeridos **Novo → Em tratamento → À espera do cliente / À espera da equipa → Resolvido**. A fila calcula quem deve responder a partir do estado e da última mensagem pública. Prazos internos configuráveis em horário de trabalho podem começar como métricas, com compromisso publicado quando houver capacidade observada.

## 4. Contas e PRO gratuito

### Lista e ficha

- **Colunas principais** · nome/email, email verificado, estado do convite, acesso efetivo, origem do acesso, estado Stripe, mensal/anual, fim de acesso ou renovação, última cobrança confirmada e tickets abertos.
- **Filtros guardados** · PRO pago mensal/anual, PRO+, PRO oferecido e a expirar, trial a expirar, falha de pagamento por recuperar, cancelamento agendado, dados Stripe por sincronizar, email por verificar, convite pendente, onboarding incompleto, só Academy e contas desativadas/eliminadas numa vista restrita. Aplicar filtros no servidor e mostrar total.
- **Ficha** · resumo com estado e motivo, separadores de conversas, subscrição e faturas, convites e acessos oferecidos, histórico de emails, diagnósticos e auditoria. Mostrar condições de fundador sem inferir o preço por valor de uma fatura.
- **Ações iniciais** · convidar, reenviar convite/verificação, enviar instruções de recuperação, corrigir campos permitidos, dar ou revogar oferta, abrir ticket em nome da equipa e ver histórico. Disciplinar em separado alterações de email, revogação de sessão e suspensão por abuso, com prova de titularidade e efeitos explícitos na Academy. A privacidade e a cobrança têm ações e responsáveis próprios.

### Criar utilizador com email

Na aba **Contas**, um operador escolhe **Convidar pessoa**, indica email, nome opcional, idioma e, se aplicável, a oferta PRO. O servidor procura primeiro a identidade existente. Para uma conta da Academy, reutiliza a mesma identidade e mantém compras e progresso. Para uma conta nova, cria ou reserva a identidade pelo backend em vigor e emite um convite de utilização única, com prazo, para verificar o email e definir credenciais. O operador acompanha **Por aceitar / Aceite / Expirado / Falha de envio**. Reenviar invalida o convite anterior. Repetir a operação preserva uma única conta. A concessão de PRO fica registada e o início da validade pode ocorrer na aceitação, para a pessoa poder usufruir do período inteiro. Convidar uma pessoa deixa as escolhas de marketing ao titular.

### Oferecer PRO

Hoje o plano de teste grava `ACTIVE` com 30 dias sem Stripe. Isso altera o contador de ativos, pode ocupar lotação e leva o backoffice a apresentar o mesmo rótulo de uma subscrição paga. Além disso, o acesso efetivo aplica uma tolerância de dois dias a estados pagos vencidos. A oferta precisa de uma origem e de uma regra de validade próprias.

Proponho uma **concessão de acesso PRO**, com início, fim, motivo, agente, referência de ticket e revogação. A ficha mostra **PRO oferecido até à data indicada**, sem montante recorrente ou renovação automática. A oferta dá as funcionalidades PRO acordadas, incluindo uma decisão explícita sobre Academy, IA, Market Match e lotação, e exclui benefícios PRO+ salvo concessão específica. Quando expira, conservar os dados e aplicar a política definida de acesso posterior. A proposta inicial é preservar leitura dos dados produzidos nas mesmas condições de um fim de trial.

Se a pessoa já paga, o operador deve ver a próxima cobrança e escolher entre deixar a oferta para depois do termo ou atribuir um desconto real pelo Stripe, se a política comercial permitir. Uma oferta de acesso por si só deixa a cobrança Stripe a decorrer. Crédito interno, desconto na fatura e PRO gratuito devem ter ações, estados e explicações próprias.

## 5. Subscrições e recuperação de pagamentos

Apresentar na mesma linha **acesso atual**, **relação comercial** e **situação de cobrança**. Exemplos de combinações:

| Acesso | Relação comercial | Cobrança |
|---|---|---|
| PRO | Oferta administrativa, termina a 20/12 | Sem cobrança programada |
| PRO | Subscrição anual, ativa | Fatura paga, próxima renovação indicada |
| PRO com tolerância | Subscrição mensal, em atraso | Última tentativa falhou, próxima tentativa quando conhecida |
| PRO até fim de período | Subscrição mensal com cancelamento agendado | Última fatura paga, renovação cancelada |
| Só leitura | Ex-subscritor anual | Histórico de faturas disponível |
| Trial | Experimentação local com janela de fundador | Sem faturação recorrente |

O Stripe é a fonte do preço, moeda, intervalo, faturas e eventos de cobrança. O estado local alimenta a experiência de acesso e a timeline interna. Guardar hora da última sincronização e indicação **por confirmar** quando a consulta falha. Uma fatura de valor zero e uma compra avulsa de créditos ou Academy exigem tratamento próprio. Associar cada falha à respetiva fatura e marcar recuperada quando essa fatura é liquidada. Contar mensal/anual por subscrição, com configuração de ambiente identificável e histórico para relatórios. Distinguir valores brutos recebidos, reembolsos e receita recorrente mensal equivalente, normalizando anual por 12 no MRR e apresentando moedas de modo explícito.

**Exemplo de trabalho.** O operador abre **Pagamentos em atraso**, vê a fatura ainda em aberto, a última tentativa, quando saiu o aviso automático e há quanto tempo a conta está em atraso. Atualiza o estado pelo Stripe se estiver desatualizado. Pode escolher **Enviar instruções de pagamento**, rever destinatário e idioma e enviar um modelo com link para o ecrã Plano/portal autenticado. A ficha regista quem enviou, a fatura, a tentativa e o resultado. Se a fatura entretanto for paga, a ação perde elegibilidade. Um reenvio num período curto deve ter deduplicação e o operador deve ver se já existe um aviso automático ou manual.

Para mudanças de cadência e cancelamento, começar por encaminhar para o portal ou painel Stripe e apresentar o resultado refletido na ficha. Antes de permitir gestão financeira dentro do backoffice, definir permissões, confirmação, efeito imediato ou na renovação, prorrata e reconciliação. Reembolso, cancelamento, desconto e recuperação são operações distintas. O handler atual trata reembolsos de CV Review e Academy. O circuito da subscrição App exige validação própria antes de expor reembolsos. Tratar eventos Stripe duplicados, fora de ordem e falhas parciais, com reconciliação manual controlada e monitorização da fila. [Stripe · eventos de subscrição](https://docs.stripe.com/billing/subscriptions/webhooks) · [Stripe · ordem de eventos](https://docs.stripe.com/webhooks#event-ordering)

## 6. Comunicações

| Intenção | Proposta |
|---|---|
| **Atendimento** | Notificar resposta do ticket, com ligação à conversa e histórico. Guardar conteúdo no ticket e mostrar o estado do aviso em separado. |
| **Serviço e faturação** | Modelos manuais para verificação, recuperação, instruções de pagamento, comprovativo disponível, vencimento de oferta ou incidente. Enfileirar com motivo, agente, objetivo, limite de reenvio e resultado verificável. Para pagamentos, conferir elegibilidade novamente antes de enviar. |
| **Campanha promocional** | Selecionar um segmento na App e criar rascunho no motor Newsletter. Ver público elegível, motivo das exclusões e contagens por idioma. Pré-visualizar, enviar teste, aprovar, agendar, pausar e acompanhar resultados. Rever consentimento e supressões na altura de enviar. |

Na App, `newsletterOptIn` é uma preferência guardada na conta. A elegibilidade promocional da fila Newsletter usa `NewsletterSubscriber.marketingConsentAt` e `unsubscribedAt`. Montar a integração com origem e data do consentimento e opt-out aplicável, deduplicação por email e exclusão de contas apagadas e contactos suprimidos. Um rascunho para ex-subscritores com consentimento é um primeiro segmento verificável. Uma comunicação sobre uma fatura em aberto usa o fluxo de serviço. Planeamento de retenção, segmentação e tratamento de oposição deve ser validado no contexto aplicável. [RGPD · princípios e direito de oposição](https://eur-lex.europa.eu/eli/reg/2016/679/oj)

O histórico deve distinguir **Em fila**, **Aceite pelo fornecedor**, **Entregue quando confirmado**, **Devolvido**, **Falhou** e **Suprimido**. O adaptador transacional atual devolve identificador do fornecedor quando existe, mas o registo atual não o guarda. Uma melhoria de alto valor é a correlação com o tipo de aviso, ticket ou fatura, sem copiar texto sensível para logs. Reservar capacidade operacional para convites, recuperação de conta e notificações críticas quando houver envios em lote.

## 7. Diagnóstico por módulo e outras oportunidades

| Percurso | Contexto operacional que pode aparecer no ticket |
|---|---|
| Onboarding, login e Definições | Conta e origem, verificação, idioma, etapa, vaga de entrada, último convite/verificação, estado da sessão e motivo geral de bloqueio. |
| Hoje, sino e agenda | Lembrete/repetição, fuso, data prevista, estado da notificação, canal e erro de entrega. Abrir apenas metadados por defeito. |
| Vagas, Market Match e Scam Check | Vaga e elegibilidade, semana, estado e tentativas do agente, entrega, preferências aplicadas e reportes. Usar a fila existente para reprocessamento. Para suspeitas sobre uma vaga, escalar para a moderação. |
| Candidaturas, preparação e entrevista | Estado ou transição, gravação/importação/exportação, referência vaga, estado da simulação e limite do plano. Disponibilizar referências e categorias de erro sem revelar notas ou respostas. |
| Perfil, CVs, CV Check, IA e revisão humana | Estado da importação, formato/tamanho, versão, consentimento, quota, crédito, job e entrega. Ver o resultado confidencial só com justificação e permissão. Ligar à revisão humana existente quando aplicável. |
| Plataformas, trabalhos, pagamentos e finanças | Diagnóstico de datas, moeda, linhas importadas, correspondências, exportações, relatórios anuais e estado de funcionalidades. Números de rendimentos e dados do cofre ficam fora da ficha por defeito. Pagamentos recebidos por trabalho e pagamentos à SOJI aparecem em contextos distintos. |
| Academy | Acesso por compra, trial ou PRO, progresso, situação do certificado/voucher, visibilidade e link para a operação existente. |
| Plano, fundadores, PRO+ e créditos | Acesso efetivo, checkout, lote/região de fundador, validade, lugar, quotas, revisão incluída ou avulsa e crédito consumido. |

**Centro de ajuda pesquisável.** Começar com artigos sobre recuperar acesso, perceber um pagamento, gerir plano, conhecer a entrega do Market Match, exportar dados e uso da Academy. Sugerir artigos a partir do problema e manter botão de contacto visível. Usar as categorias dos tickets para identificar artigos em falta.

**Incidentes e estado do serviço.** Agrupar tickets com a mesma causa e mostrar um aviso dirigido às contas afetadas, com descrição, início e atualizações. A primeira automação útil é alertar a equipa quando várias contas têm o mesmo erro ou a mesma entrega falha. Segue-se agrupar e atualizar em lote sem expor destinatários entre si.

**Diagnóstico e recuperação.** Incluir links com o ID do pedido para os operadores técnicos, versão da App, estado do cron, idade da fila, tentativas e último erro resumido. Permitir reprocessar só os pedidos elegíveis e preservar o histórico. A fila admin atual oferece requeue, entrega e saltar para o Market Match, por isso faz sentido integrá-la antes de replicar botões para todos os agentes.

**Feedback de produto.** Etiquetas para causa e melhoria sugerida, ligação ao ticket técnico, motivos de reclamação e relatório por módulo. Acompanhar tempo mediano e percentil 90 da primeira resposta, volume aberto, reabertura, falhas recorrentes, pagamentos recuperados por fatura e devoluções de email. CSAT simples após resolução quando houver volume suficiente. Contar taxa de recuperação com um denominador explícito e acompanhar impacto sem atribuir ao email todos os pagamentos que ocorreram depois do envio.

## 8. Regras antes de implementar

- **Permissões do servidor.** A autenticação atual do backoffice confirma uma sessão admin. Em várias rotinas de `subscriber-actions.ts` existem alterações antes da chamada que confirma o ator e grava o log. Mover a verificação e autorização para a entrada de cada ação antes de adicionar convites, gestão financeira ou acessos. Definir capacidades de atendimento, faturação, comunicação e administração e limitar acessos a conversas e exportações. Ator, motivo, alvo, efeito e estado da operação têm de ser auditáveis. A análise é estática.
- **Dados pessoais.** O operador começa com referências e metadados. O corpo do ticket deve integrar a política de exportação, eliminação/anonimização e retenção aplicável. Incluir notas internas e anexos na avaliação de acesso a dados antes de decidir o que é exportado. Encaminhar pedidos de titulares para uma fila restrita e conservar apenas o indispensável em registos de auditoria. [RGPD · artigos 5, 15 e 17](https://eur-lex.europa.eu/eli/reg/2016/679/oj)
- **Migração.** Tickets, concessões PRO e convites pertencem ao domínio da conta, com IDs estáveis no MySQL e no Postgres. O backoffice pode manter a identidade dos operadores e o motor da Newsletter no MySQL. Decidir onde residem e como se relacionam auditoria, emails e escritas da App. A criação de conta deve adaptar-se ao backend de autenticação ativo. Incluir os novos dados no ensaio de migração se a fase inicial avançar antes do corte.
- **Verificações de aceitação.** Exercitar com duas contas fictícias para isolamento de tickets, escalamento restrito, revogação, reabertura e mensagens simultâneas. Ensaiar convite duplicado, conta Academy existente e falhas/reenvios de email. Cobrir oferta sem Stripe, expiração, coexistência com plano pago, pagamento mensal/anual, falha recuperada, fatura zero, eventos duplicados e fora de ordem, e cancelamento agendado. Ensaiar retirada de consentimento entre preparar e despachar a campanha. Verificar navegação e conteúdos em desktop/mobile e nos idiomas suportados para cada fluxo.

## 9. Sequência proposta

1. **Fundação e suporte inicial.** Autorização e auditoria das ações, inbox de tickets, Ajuda na App e canal para quem perdeu acesso, sino e email, ficha com contexto operacional mínimo.
2. **Contas e acesso.** Tabela pesquisável, convites e estados de entrega, concessão PRO gratuita, auditoria e histórico. Em paralelo, definir lotação e acesso após expirar.
3. **Subscrições e comunicações de serviço.** Vista confirmada pelo Stripe com mensal/anual, falhas e próximas datas, reconciliação e reenvio controlado de comunicações. Portal Stripe para gerir cobranças. Acrescentar gestão financeira direta após validar o circuito.
4. **Campanhas e escala.** Integrar o público elegível da App na Newsletter. Acrescentar centro de ajuda, incidentes, indicadores e automações conforme os motivos e volumes observados.

Para a fase seguinte, ficam por decidir a **duração padrão e limites do PRO oferecido**, o **efeito na lotação e os benefícios incluídos**, os **papéis autorizados a comunicar e alterar cobranças** e o **momento da entrega em relação à migração Supabase**. As prioridades e a divisão de abas acima são propostas para discussão.

## Evidência revisitada e limites

- Admin e identidade · `src/app/admin/(protected)/app/`, `src/app/admin/subscriber-actions.ts`, `src/app/admin/app-actions.ts`, `src/app/admin/human-review-actions.ts`, `src/auth.ts`, `src/app/actions/app-auth.ts` e `src/lib/app/supabase-auth.ts`.
- Subscrições · `prisma/schema.prisma`, `src/lib/app/{account,entitlements,seats,admin-stats,billing-sync,checkout-reconcile,db}.ts`, `src/app/actions/app-billing.ts` e `src/app/api/webhooks/stripe/route.ts`.
- App e operação · inventário sob `src/app/(app)`, `src/components/app/app-shell.tsx`, ações da App e serviços de Market Match, CV, entrevista, notificações, finanças e privacidade.
- Comunicação · `src/lib/mail/transactional.ts`, `src/lib/newsletter-campaigns.ts`, `src/app/admin/campaign-actions.ts` e `src/app/actions/app-settings.ts`.
- Documentação · sistemas de design da App e admin, especificação da subscrição, protocolos e tickets APP-120/121, auditoria anterior, especificação de campanhas e checklist de transição de 23/11.

Auditoria estática e documental. A cobertura de rotas é um inventário e a profundidade concentrou-se nas ligações com suporte. A configuração e os dados reais, o comportamento ponta a ponta no navegador, o Stripe sandbox e a entrega de email ficaram por verificar. Foram alterados apenas este relatório e registos de continuidade.
