# Especificação: CVs (língua, verificação, editor e ordem), Vagas SOJI e Trabalhos

Data: 2026-11-12 · Decisões: Pedro (poll de 2026-11-12) · Âmbito: SOJI App `/[locale]/app` (EN/PT/ES)

## 1. Língua de uma versão nova
- "Nova versão" abre um diálogo com dois campos, o nome e a **língua do CV** (`en, pt, es, fr, de, it`). A língua vem em **inglês por omissão**, porque o trabalho é remoto.
- A versão é construída a partir do perfil. Os títulos de secção, a palavra "Atual", "Nativo" e os nomes das línguas saem na língua escolhida.
- O texto do perfil fica como foi escrito. A pessoa edita-o à mão ou, no Pro, usa "Outra língua" (IA).
- Uma nota no diálogo explica isto.

## 2. "Verificar CV" na página CVs
- O botão abre um modal com dois separadores:
  - **Enviar ficheiro:** o mesmo motor do CV check (`runCvCheck`).
  - **Uma versão minha:** `analyzeVersion`.
- O resultado aparece no próprio modal: pontuação, categorias e o que corrigir.
- As versões da app nunca gastam o contador mensal. Um ficheiro enviado conta como hoje: ilimitado no Pro e 3 por mês no grátis.

## 3. Editor em wizard (modal) com pré-visualização
- **Modal grande.** No computador, os passos ficam à esquerda e a pré-visualização ao vivo à direita. No telemóvel, ocupa o ecrã inteiro e a pré-visualização fica num separador.
- **Passos, pela ordem do CV:**
  1. Nome da versão, título e resumo.
  2. Experiência: um passo por função.
  3. Educação, línguas e certificados, só leitura: vêm do perfil.
  4. Skills.
  5. Ordem e modelo.
  6. Rever e guardar.
- **Regra que se mantém:** empregadores, cargos e datas não se editam aqui.
- **Reordenar, com botões ↑ ↓** (acessíveis por teclado e no telemóvel):
  - as **secções**, guardadas por versão (`CvVersion.sectionOrder`) e aplicadas ao PDF, ao Word e ao txt;
  - as **experiências**;
  - os **pontos de cada função**;
  - as **skills**.
- **Pontos e skills** acrescentam-se e removem-se um a um, sem campos separados por vírgulas.
- **Fecho:** o score volta a ser calculado ao guardar.

## 4. Vagas SOJI
- **Nome:** o menu e o título passam a "Vagas SOJI".
- **Lista:** mostra **todas** as vagas abertas da SOJI, com paginação ("Ver mais", 30 de cada vez), por esta ordem:
  1. as que combinam e são elegíveis, por pontuação;
  2. as outras elegíveis, sem pontuação;
  3. no fim, as **não elegíveis**, marcadas com a razão.
- **Filtros:** pesquisa, "Só as que combinam" e "Esconder as não elegíveis".
- **Plano grátis:** vê a lista completa, **sem pontuação nem ordem por perfil**, e um aviso a dizer que estas ficam no Pro. Os alertas continuam a ser só do Pro.

## 5. Trabalhos
- **Tabela `ProWork`:**
  - ligação opcional à candidatura;
  - título, plataforma ou cliente;
  - tipo de pagamento, taxa e moeda;
  - datas de início e fim;
  - estado `ACTIVE | PAUSED | ENDED`;
  - notas.
- **Tipo de pagamento:**
  - `HOURLY`: à hora;
  - `TASK`: por tarefa;
  - `FIXED`: valor fixo por mês ou por projeto.
- **Como nasce um trabalho:**
  - automaticamente quando uma candidatura passa a "A trabalhar" (`WORKING`), se ainda não tiver um;
  - à mão, com "Novo trabalho", para clientes de fora da SOJI.
- **Vários trabalhos ativos ao mesmo tempo.**
- **Quando termina:** passa a `ENDED` com a data de fim e fica no histórico, com o total ganho e as horas. A candidatura não muda de estado.
- **Onde aparece:**
  - página própria `/app/work`, com um item no menu;
  - separador "Trabalhos" em Candidaturas;
  - bloco "Trabalhos ativos" no Início;
  - divisão "Por projeto" nas Finanças.
- **Finanças:**
  - **Registar um ganho:** escolhe-se o trabalho (ativos primeiro). Isto preenche a plataforma, o projeto e a moeda, e calcula o valor com horas × taxa ou tarefas × taxa (editável). "Outro" deixa escrever à mão.
  - **Ganhos antigos:** quando o texto coincide com um trabalho, aparece "Ligar a X?". Nada é ligado sem confirmação.
- **Plano:** é do Pro (incluindo o trial), com a mesma regra das candidaturas. Depois de um downgrade fica só para leitura.
- **Dados da conta:** a exportação e o apagamento incluem `ProWork`.

## 6. Fora de âmbito
- Faturas e impostos.
- Ligar os trabalhos a plataformas externas.
- Editar empregadores, cargos e datas no editor.
