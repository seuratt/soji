# Avi · Fase 3 · Cada candidatura é uma lição

Ramo `claude/gamificacao-avi-2026-12-15` · switch `avi_lesson` (desligado) · 15/12/2026.

## Decisões do Pedro (votação 15/12)
- **Envolver o fluxo atual**, sem o reescrever: o diálogo de candidatura testado fica igual por baixo.
- **Combo só visual:** as regras de XP e da liga não mudam (a candidatura com CV continua a valer o que valia).
- **No fim, cerimónia e depois as 4 perguntas rápidas** que já existiam ("Candidatura registada").

## O que muda com o switch ligado
1. **Barra de lição** no diálogo de candidatura (`LessonBar`, biblioteca v2): "Passo n de 5 · nome" com um segmento por passo e a frase do Avi para o passo.
   - Passos: 1 Escolher o CV (ecrã "choose"), 2 Preparar ("progress"), 3 Rever ("review"), 4 Enviar (abrir o anúncio), 5 Confirmar ("Sim, candidatei-me"). Mapeamento puro em `src/lib/app/avi/lesson.ts`.
2. **Cerimónia** (`screens/jobs/apply-lesson.tsx`) ao abrir "Candidatura registada", antes das perguntas:
   - frase do Avi pelo combo: 4/4 "top" (com confetes, só sem movimento reduzido), 2–3 "good", 0–1 "start" (uma dica para a próxima, nunca culpa);
   - números: XP ganho (só quando o jogo registou XP), combo ×n, lugar no caminho ("2 de 5" nas primeiras 5 candidaturas, depois "3/5 esta semana");
   - lista do combo: CV ligado, CV adaptado ou mensagem, anúncio aberto pela SOJI, candidatura confirmada (feito / da próxima vez);
   - "Continuar" passa às 4 perguntas; fechar o diálogo continua a disparar o marco "primeira candidatura" como antes.
3. Os números vêm de `applyLesson(slug)` (`src/app/actions/app-avi-lesson.ts`): **só leitura**, conta própria, 5 leituras pequenas (a candidatura, o evento "apply" do jogo, um JobPrep READY, a contagem de candidaturas, a vista do jogo).
4. O switch chega aos ecrãs do cliente por `AviFlagsProvider` no layout da App (fora dele, tudo desligado: kit e testes ficam iguais).

## Correção junto (fase 2)
- O saldo de IA mostrava "Restam 41 de 40 créditos" quando há créditos extra (pacotes, baús do Caminho). Agora o total mostrado nunca é menor do que o que resta ("41 de 41"), no painel da vaga e na lista de CVs. Isto já acontecia em produção a quem comprou um pacote.

## Estado (15/12, local)
- Verificado em dev (:3130, telemóvel 375) com a conta de teste local: barra "Passo 1 de 5 · Escolher o CV" com a frase do Avi; "Já me candidatei" → cerimónia (combo ×1, tom "start", "2 de 5") → "Continuar" → perguntas "1 de 3"; saldo "41 de 41".
- Testes: lição (4), LessonBar (1), cobertura da biblioteca e das definições; tsc e lint limpos.
- **Por testar:** barra nos passos 2 e 3 (exige preparação com IA; não testada por regra); cerimónia com o jogo ligado (XP real e confetes 4/4); caminho com "Abrir anúncio" + "Sim, candidatei-me"; EN/ES vistos só em texto.
- Dados de teste deixados na base local (conta de teste): a vaga Neo4j "Senior Software Engineer - GraphAware Hume" marcada como candidatada.
