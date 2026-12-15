# Avi · Fase 2 · O Caminho (Hoje)

Ramo `claude/gamificacao-avi-2026-12-15` · switch `avi_path` (desligado) · 15/12/2026.

## Decisões do Pedro (votação 15/12)
- O Caminho **substitui o Hoje** (votação anterior).
- Por baixo do Caminho fica só **"A seguir"** (agenda real). As 3 vagas de hoje e "Vagas para ti" saem do Hoje com o switch ligado (e deixam de ser calculadas: `loadTodayV2({ lean: true })`).
- **1 crédito de IA por baú**, teto **5 por mês** (mês de Lisboa), só depois da **primeira candidatura real**.
- Contas antigas: baús alcançados **antes** de o switch ser ligado abrem **sem crédito** ("Já conquistado"). A data de corte (`avi_path_since`) é posta sozinha na primeira vez que o switch é ligado no admin.
- As 3 missões do dia ficam numa **faixa compacta** em cima (sequência, meta da semana, missões); o baú diário continua a dar XP, não créditos.

## O que o Caminho mostra
1. Saudação, faixa (só com o jogo ligado), resumo de segunda-feira, frase do Avi para o próximo passo (ou "Tens um baú à tua espera!"), cartão de rejeição.
2. Unidades (`src/lib/app/avi/path.ts`, puro e testado):
   - **1 Pronto para descolar:** perfil (wizard acabado), CV (ficheiro ou versão), 5 vagas guardadas → baú.
   - **2 Primeiras candidaturas:** candidaturas 1–5 (`appliedAt`) → baú depois da 3.ª e da 5.ª.
   - **3 Seguimento:** 1.º seguimento (livro do jogo), uma resposta registada (TEST/INTERVIEW/OFFER/REJECTED/NO_REPLY), treino de entrevista (só com `app_interview_enabled`), 3 seguimentos → baú.
   - **4 Esta semana** (repete-se): a meta semanal em até 5 passos → baú da semana (`week:<segunda>`).
3. Um só "próximo passo"; uma unidade nunca aparece feita antes da anterior. Unidades feitas e as muito à frente aparecem só com o cabeçalho; uma unidade com baú pronto nunca recolhe.
4. "Créditos de IA dos baús este mês: n de 5" e, por baixo, "A seguir".

## Regras de servidor
- O Hoje **nunca escreve**: `pathFacts` faz 9 leituras pequenas e limitadas (take 5 / primeira linha), uma vez por pedido.
- `openPathChest(key)` (`src/app/actions/app-avi-path.ts`): bloqueia a conta (`accountTransaction`), recalcula o Caminho na mesma ligação, só abre um baú "pronto"; regista `ProGameEvent` `path_chest` (único por conta + baú: abrir duas vezes não conta) e, se o mês ainda não tem 5, `ProCredit` `AI_CREDIT` +1 com ref `path:<baú>`. Com o teto atingido o baú abre na mesma, sem crédito, e diz isso. Nenhuma migração: `AI_CREDIT` já conta 1 por unidade em `aiCreditState`.
- O crédito só é usável em planos com IA (Grátis com preparação grátis, passe, Pro); num plano sem IA fica guardado mas não se gasta (regra existente de `creditsAllowance`).

## Estado (15/12, local)
- Verificado em dev (:3130, telemóvel 375 + desktop 1280) com a conta de teste local: Caminho no Hoje, baú fechado com a explicação, baú pronto depois da 1.ª candidatura, abrir → "+1 crédito de IA", unidade recolhe, Avi passa ao passo seguinte, contador "1 de 5". Postgres local: 1 `AI_CREDIT` `path:takeoff`, 1 evento `path_chest`, saldo de IA com `extra: 1`.
- Testes: motor (9), PathTrail (2), cobertura da biblioteca e das definições; tsc e lint limpos.
- **Por testar:** a faixa de missões (o jogo está desligado na base local, por isso não apareceu); teto de 5 e abrir em duplicado contra Postgres (só testes puros + a regra única da tabela); baús "antigos" com `avi_path_since` real; EN/ES vistos só em texto.
- Dados de teste deixados na base local (conta de teste): 4 candidaturas "Avi test role", 1 marcada como enviada.
