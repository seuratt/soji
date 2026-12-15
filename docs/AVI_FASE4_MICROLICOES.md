# Avi · Fase 4 · Micro-lições de entrevista

Ramo `claude/gamificacao-avi-2026-12-15` · atrás do switch `avi_path` (o Caminho) · 15/12/2026.

## Decisões do Pedro (votação 15/12)
- **Conteúdo novo de entrevista**, grátis para todos, sem IA; a Academy paga não é tocada.
- **Unidade "Entrevista" no Caminho + lição do dia**: unidade 4, depois de Seguimento; quando está toda feita, a faixa de cima mostra uma lição de revisão por dia.
- **10 XP, 1 por dia, conta para a ofensiva**; nunca para a liga nem para a meta semanal de candidaturas.

## Conteúdo (`src/lib/app/avi/lessons-content.ts`)
8 lições × 4 exercícios, PT/EN/ES, ~2 minutos cada: O método STAR · STAR na prática · «Fala-me de ti» · Perguntas difíceis · As tuas perguntas · Inglês de entrevista · Entrevista à distância · Testes de seleção (conceitos gerais, nada copiado da Academy). Conselhos gerais, sem promessas de resultado.
- Tipos: escolha única e "pôr por ordem" (cartões baralhados de forma fixa, nunca já na ordem certa).
- **Pede revisão humana (Pedro):** o texto foi escrito por mim; vale a pena ler as 8 lições antes de ligar.

## Jogador (`/app/licao/<id>`, `screens/avi/lesson-player.tsx`)
- Introdução (Avi + "4 exercícios · 2 minutos") → um exercício por ecrã com a barra do FlowShell → "Verificar" → "Certo!" ou "Quase." com a resposta certa e o porquê → "Continuar".
- O primeiro erro de cada exercício volta uma vez no fim (a lição acaba sempre num acerto). "À primeira" conta só a primeira tentativa.
- Fim: Avi a celebrar, XP (+10, "XP de hoje já ganho", ou nada com o jogo desligado), "À primeira" %, exercícios; confetes só com 100%.

## Servidor
- `completeLesson(id)` (`src/app/actions/app-avi-lessons.ts`): grava `lesson_done` (ref = lição; único; vale mesmo com o jogo desligado; é o que marca o nó do Caminho) e, com o jogo ligado, `gameRecord` kind `lesson` 10 XP, nível "bonus", `leagueXp` 0, teto atómico 1 por dia.
- Motor: `GameKind` "lesson", `XP_RULES.lesson`, `LESSONS_PER_DAY`, novo campo diário `lessons` (conta para `isActiveDay`; **não** para `quality`, que é a meta semanal).
- **Migração aditiva** `20261215180000_avi_lessons`: `ProGameDaily.lessons INT NOT NULL DEFAULT 0` (Supabase + MySQL + `migration-sql.ts`). Tem de ser aplicada em produção **antes** do deploy.
- Caminho: unidade `interview` com os nós `lesson:<id>` e baús `lessons-4` e `lessons-8` (mesmas regras de crédito da fase 2). As lições feitas antes de chegar à unidade esperam a vez (o Caminho é sequencial).

## Estado (15/12, local)
- Verificado em dev (:3130, telemóvel) com a conta de teste e o Postgres local: introdução; "pôr por ordem" errado → "Quase." + resposta certa + volta no fim; escolhas certas; fim com 75%. Com `?game=on`: +10 XP (evento `lesson` bonus, `leagueXp` 0; dia com `lessons` 1, `bonusXp` 10, `quality` 0); 2.ª lição no mesmo dia → "XP de hoje já ganho"; Hoje com ofensiva 1 e "Semana 0/3" (a lição não enche a meta); unidade 4 entre Seguimento e Esta semana.
- Testes: conteúdo (consistência das 3 línguas), jogador, motor (XP bonus, dia ativo), Caminho (unidade 4, baús, ordem).
- **Por testar:** nós da unidade 4 como próximo passo e os baús `lessons-4/8` em ecrã (só testes puros); a "Lição do dia" na faixa (exige a unidade toda feita); EN/ES vistos só em texto.
- Dados de teste na base local (conta de teste): 3 `lesson_done` (star-basics, star-practice, about-you) e 1 `lesson` de 10 XP em 15/12.
