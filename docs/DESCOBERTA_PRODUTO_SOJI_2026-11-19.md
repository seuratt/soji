# SOJI Pro · Que decisões ainda dão trabalho ao utilizador?

19 de novembro de 2026 · Análise de descoberta de produto

**Decisão recomendada.** Corrigir a comunicação do preço nos ecrãs bloqueados. Investigar primeiro o intervalo entre receber uma oferta e aceitar o trabalho. É uma decisão com consequências em horas e dinheiro para a qual a SOJI já tem grande parte da informação. As outras apostas dependem de perceber onde os utilizadores perdem tempo em episódios reais.

## Leitura do percurso

| Momento | Evidência no produto ou no plano | Decisão que ainda merece atenção |
|---|---|---|
| Descoberta, perfil e trial | Página Pro, páginas de vagas, CV, onboarding e perfil. APP-243–246 cobrem a promessa comercial, residência e a primeira candidatura | Saber quanto será cobrado àquela pessoa e se a primeira oportunidade justifica investir tempo |
| Escolha e acompanhamento | Feed, Market Match, histórico, estados, versão do CV, lembretes e calendário. APP-247/248 cobrem os motivos de recusa e o ajuste da próxima seleção | Quando chega um aviso, conseguir atuar sobre a candidatura certa, sobretudo no telemóvel |
| Testes, Academy e entrevistas | Lacunas de competências ligadas a módulos e simulador de cinco respostas escritas com feedback | Escolher o que praticar com o tempo disponível antes de uma prova concreta |
| Oferta e início do projeto | Estado «Oferta», comparação de propostas, recolha da tarifa e dia de pagamento ao passar a «A trabalhar» | Comparar condições quando ainda há margem para pedir esclarecimentos ou recusar |
| Execução, finanças e pausas | Trabalhos ativos, pausados e terminados, horas, metas, tarifas, calendários e previsão mensal. APP-249/250 cobrem colagem da folha e atribuição do pagamento ao período trabalhado | Perceber se um projeto em pausa exige alguma ação esta semana e quanto tempo ficou disponível |
| Revisão humana, conta e renovação | Pro+ prevê revisão escrita, estados do pedido e prazo habitual de cinco dias úteis. A app tem exportação e registo de motivos de cancelamento | Conseguir aplicar uma revisão antes do prazo da vaga e distinguir procura concluída de abandono por falta de valor |

## Oportunidades e testes que podem mudar a decisão

### 1. Preço coerente no momento da decisão · corrigir

**Observado.** O ecrã bloqueado de Trabalhos apresenta «Sem cartão. Depois 19 €/mês». O componente mostra a nota recebida. Há texto equivalente em Candidaturas, CVs, Finanças e Market Match. A subscrição tem condições de fundador, preço normal e preços regionais. Uma pessoa pode receber indicações diferentes antes de chegar à faturação. O impacto na conversão é desconhecido.

**Melhoria.** Usar o preço aplicável à conta ou, enquanto esse preço estiver por apurar, encaminhar para «Consultar o meu preço». Validar a passagem de Trabalhos para Plano com contas de fundador, normal e regional, nos três idiomas da app. Critério simples: a pessoa consegue antecipar o valor que verá no passo seguinte. Complementa a revisão editorial do APP-243. [Página de Trabalhos](../src/app/(app)/[locale]/app/(shell)/work/page.tsx) · [Texto do ecrã](../src/lib/app/copy-work.ts) · [Preços](../src/lib/pro/waves.ts)

### 2. Comparar uma oferta antes de aceitar · primeira hipótese a testar

**Observado.** O quadro tem o estado «Oferta». A entrada guiada de tarifa e periodicidade surge quando a pessoa passa a «A trabalhar». A calculadora já compara tarifa, horas e comissão. A ligação entre estes momentos é a oportunidade.

**Hipótese.** Ao decidir, a pessoa precisa das horas mínimas, da formação inicial paga ou por pagar e do que ficou por confirmar. Exemplo ilustrativo: uma proposta de 30 €/h por quatro horas pagas, com duas horas de preparação, rende 20 €/h sobre as seis horas investidas nesse primeiro bloco. Se a preparação acontecer só uma vez, a comparação muda nos blocos seguintes.

**Versão mínima.** Abrir a comparação diretamente da oferta, preencher os valores conhecidos e permitir marcar «perguntar à plataforma» para os restantes. Guardar as condições aceites e reutilizá-las ao criar o trabalho. Não projetar horas garantidas quando a plataforma só indica uma possibilidade.

**Descoberta.** «Mostra-me a última proposta que aceitaste ou recusaste. Que informação foste procurar fora? O que descobriste depois de começar?» Medir tempo de decisão, dados copiados e divergências entre condições esperadas e observadas. Se as pessoas já resolverem isto numa nota rápida e sem consequências, adiar o investimento. [Quadro](../src/components/app/applications-board.tsx) · [Calculadora](../src/lib/app/calc.ts)

### 3. Preparar a próxima prova a partir do calendário · testar com candidatos em seleção

**Hipótese.** A pessoa sabe a data do teste mas pode perder a sessão de estudo a escolher entre conteúdos. A proposta é abrir a partir do evento uma prática curta adequada à competência em causa, retomar onde parou e repetir um exercício equivalente. Mostrar a origem do tema sugerido. Se o formato do teste for desconhecido, deixar a pessoa escolhê-lo. Aproveitar o módulo ou exercício existente.

**Descoberta.** «Na véspera do último teste, como decidiste o que praticar? Quanto tempo tinhas e quanto passaste à procura?» Comparar tempo até ao primeiro exercício relevante e, se houver segunda tentativa, o critério específico que melhorou. Se o problema for escassez de material sobre uma especialidade, investir primeiro no conteúdo dessa área. A aprovação em testes externos exige evidência própria. [Simulador](../src/lib/app/copy-interview.ts) · [Ligação entre competências e módulos](../src/lib/app/weekly/core.ts)

### 4. Retomar um projeto que ficou sem tarefas · investigar com quem trabalha em várias plataformas

**Observado.** Trabalhos distingue ativo, pausado e terminado. A pessoa também pode usar notas e lembretes. **Hipótese.** «Estou de pausa por escolha» e «estou disponível mas deixaram de aparecer tarefas» pedem decisões diferentes.

**Versão mínima.** Ao pausar, oferecer motivo opcional e data de revisão. Se a pessoa escolher uma data, reutilizar o calendário para reabrir o próprio projeto, conferir pendentes ou retomar a procura com as preferências já definidas. Mostrar apenas a situação declarada pela pessoa.

**Descoberta.** «Na última semana em que uma plataforma ficou sem tarefas, quando percebeste, o que fizeste a seguir e que compromisso mudou?» Medir quantas verificações repetidas a pessoa fez e se um lembrete existente teria resolvido. Se resolver, basta facilitar o acesso ao lembrete. [Trabalhos](../src/lib/app/copy-work.ts) · [Plataformas](../src/lib/app/copy-platforms.ts)

### 5. Levar a revisão humana até à versão utilizada · testar antes de expandir Pro+

**Observado.** A pessoa escolhe o CV ou a candidatura, envia contexto e recebe uma resposta escrita na lista de pedidos. **Hipótese.** Pode perder tempo a voltar ao editor, identificar a versão e traduzir as notas em alterações. O prazo habitual também pode ultrapassar a data de fecho da vaga.

**Versão mínima.** Mostrar o prazo habitual junto da data de candidatura, se conhecida. Na entrega, ligar à versão revista e permitir criar uma cópia para aplicar as sugestões escolhidas. Conservar o documento enviado. Medir tempo entre receção e primeira alteração útil, entregas anteriores ao prazo e minutos de revisão humana por pedido. Se a dificuldade principal for a espera, rever capacidade ou prazo antes de alterar o editor. [Página de revisão](../src/app/(app)/[locale]/app/(shell)/human-review/page.tsx) · [Prazo e formulário](../src/lib/app/copy-plus.ts)

## Guião de descoberta · 30 minutos

Recrutar por episódio recente: candidatos com um teste marcado ou recém-realizado, pessoas com uma proposta recente e profissionais com projetos em pausa ou pagamentos em mais de uma plataforma. Incluir alguém que deixou o trial e quem resolveu tudo fora da SOJI. Como primeira ronda exploratória, três pessoas por fase principal. Pedir apenas exemplos que possam mostrar sem dados sensíveis.

| Tempo | Pergunta e objetivo |
|---|---|
| 0–3 min | «Qual foi a última decisão importante que tomaste sobre este trabalho?» Fixar um episódio e pedir autorização para tomar notas. |
| 3–12 min | «Mostra-me por onde começaste. O que abriste a seguir? Onde tiveste de parar?» Reconstruir a sequência e a alternativa que a pessoa já usa. |
| 12–19 min | «O que aconteceu por essa informação faltar? Quando voltou a acontecer? Quanto tempo ou dinheiro consegues atribuir a essa situação?» Distinguir custo observado de estimativa e de custo desconhecido. |
| 19–24 min | «O que fizeste para resolver? Foi suficiente? Como percebeste que o assunto estava fechado?» Descobrir a causa, o que a pessoa quer preservar e o seu critério de sucesso. |
| 24–30 min | Resumir o episódio nas palavras da pessoa. Mostrar uma única hipótese relevante e pedir que refaça a tarefa. «Em que circunstâncias continuarias a usar o teu método atual?» Registar também a razão para rejeitar a proposta. |

**Regra de decisão proposta.** Anotar episódio, alternativa, frequência, consequência e resultado desejado. Dois relatos independentes com consequência observável justificam um protótipo exploratório. Um protótipo só merece desenvolvimento quando melhora a tarefa face ao método atual e a pessoa volta a usá-lo numa oportunidade real. O limiar serve para escolher a próxima experiência. A disposição para pagar exige observação de compra ou renovação.

**Limites.** Revisão da implementação e dos documentos locais, sem entrevistas, observação de contas de clientes ou validação de produção nesta sessão. O preço fixo está documentado no código. Frequência, custo, preferência e efeito na retenção permanecem hipóteses. O plano APP-243–250 mantém o registo das prioridades já acordadas.
