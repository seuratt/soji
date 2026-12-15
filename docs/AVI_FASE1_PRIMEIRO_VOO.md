# Avi · Fase 1 · Primeiro voo (2026-12-15)

Ramo `claude/gamificacao-avi-2026-12-15`, a partir da etiqueta `app-pre-gamificacao-2026-12-15` (= ondas-v3 @88283cd = produção, build 01a27a51). Análise de origem: `soji-studio/Analise gamificação/relatorio/index.html`.

## Decisões do Pedro (votação 15/12)
- Desenvolvimento num ramo próprio; a versão atual não é tocada.
- Mascote: **Avi** (avião de papel). Ofensiva **diária**. Caminho substitui Hoje (fase 2).
- Oferta Pro **duas vezes** (antes da 1.ª missão e depois da conta), ambas saltáveis.
- Baús dão créditos IA, teto 5/mês (fase 2).
- Onboarding **público, sem conta**, rascunho no browser importado ao registar.

## O que a fase 1 faz
Rota pública `/{locale}/app/comecar` (EN/PT/ES, como a App), interruptor `avi_onboarding` (`true`/`false`, desligado por omissão; em desenvolvimento `?avi=on`). Conta já iniciada → vai para a App.

1. Avi apresenta-se; diz quantas perguntas faltam.
2. O que procuras (treino de IA / remoto / os dois / não sei) → funções (ROLE_TYPES por objetivo) → país de residência → porquê (motivação) → meta semanal de candidaturas (3 / 5 / 10 / 15).
3. Avi reage depois de cada resposta (linha no topo do ecrã seguinte).
4. Promessa: número **real** de vagas abertas das funções escolhidas (catálogo público em cache de 5 min, `getSlimActiveJobs`; sem conta não há match pessoal).
5. Oferta Pro n.º 1 (saltável): "Quero experimentar" só marca a intenção no rascunho; o plano abre depois da conta.
6. Primeira missão: 5 vagas reais dessas funções, "Interessa / Não interessa", combo e feedback a cada escolha.
7. Cerimónia (Avi a celebrar, vagas vistas, guardadas, tempo) → "Arrasta para descolar" acende o dia 1 (só visual até haver conta; a ofensiva real conta a partir das vagas guardadas, que são eventos do motor).
8. Conta: "Não percas as tuas N vagas e o teu dia 1" → registo normal.
9. Depois do registo (qualquer página da App): `AviDraftImport` envia o rascunho uma vez → país, funções, motivação (respostas do wizard: `goals` mapeados de "porquê", `workplaces` REMOTE, `workCountries`), meta semanal (`setWeeklyGoal`), vagas "Interessa" guardadas como candidaturas SAVED (XP de "save" do motor). Depois abre `/app/bem-vindo`: Avi dá as boas-vindas pelo nome, oferta Pro n.º 2 (salta para o plano se já disse "Quero experimentar"), botão para a App.

## Fora da fase 1
Caminho (fase 2), candidatura-lição (fase 3), micro-lições (fase 4), voz em notificações (fase 5), social (fase 6). A motivação ("porquê") guarda-se sem migração, nas respostas do wizard (`WHY_TO_GOAL` em `app-avi.ts`; "trabalhar de casa" vira `workplaces` REMOTE).

## Por testar antes de deploy
- Testes de integração em Postgres (Supabase local) do `importAviDraft`.
- Registo real ponta a ponta (OTP) em local.
- Admin: o interruptor `avi_onboarding` tem controlo em /admin/app?

## Estado (15/12, local, ramo `claude/gamificacao-avi-2026-12-15`)
- Feito e verificado em dev (:3130, telemóvel 375 + desktop 1280): fluxo completo como visitante (`?avi=on&as=guest`, só em dev), oferta 1, missão, celebração, descolar, conta; importação com conta de teste → `/app/bem-vindo?saved=1`; Postgres local confirmou a candidatura SAVED, país e funções.
- Testes: tsc 0 erros, lint limpo, Vitest da App verde (fluxo, Ignite, cobertura da biblioteca, settings).
- Por fazer antes de deploy: registo real com OTP do princípio ao fim; oferta 2 com conta Grátis (só vista com conta paga); EN/ES visto só em texto; a base local só tinha 1 vaga ativa, por isso a contagem real ("Agora há N vagas") não foi vista com números.
- Switch `avi_onboarding` desligado. Nenhum link aponta ainda para `/app/comecar` (a entrada pública é decisão à parte).

