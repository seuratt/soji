# Avi · Fase 5 · A voz do Avi fora da App

Ramo `claude/gamificacao-avi-2026-12-15` · dois switches novos, ambos desligados: `avi_voice` e `avi_push` · 15/12/2026.

## Decisões do Pedro (votação 15/12)
- **Push web: sim.** Só envia com o switch `avi_push` ligado **e** as chaves VAPID no servidor.
- **Mensagens com a voz do Avi:** lembrete da ofensiva, e-mails da Onda C, lembrete de 7 dias, alertas de vagas.
- **Regras do push:** 1 por dia no máximo, à hora do lembrete escolhida, nunca entre 22h e 8h no fuso da pessoa, pára sozinho após 3 dias sem atividade.
- **Pré-pedido:** depois da 1.ª vitória e nas definições; nunca à entrada; "Agora não" = não volta a perguntar durante 14 dias.

## O que muda com `avi_voice`
- Lembrete diário no sino: título "O Avi tem uma missão para ti" + 7 frases que rodam por dia (`copy-avi-voice.ts`, PT/EN/ES, 1.ª pessoa, sem culpa, sem promessas de emprego).
- E-mails (Onda C: ativação, seguimento, renovação, pagamento a meio; lembrete de 7 dias; alertas de vagas): uma linha do Avi com a mascote no topo (`renderAppEmail({ avi })`). Assunto, texto e assinatura do Pedro iguais. Também na versão só texto.

## O que muda com `avi_push`
- **Pré-pedido** (`screens/avi/push-ask.tsx`): Avi + "Sim, lembra-me" / "Agora não". O pedido do browser só aparece depois do "Sim". Aparece no fim da cerimónia de candidatura (depois das perguntas) e como interruptor "Notificações no telemóvel" em Definições › Progresso. Não aparece no "Primeiro voo" da fase 1, porque aí a pessoa ainda não tem conta.
- **Subscrição:** tabela nova `AppPushSub` (1 linha por browser, máx. 5 por conta; apagada com a conta; no export só aparece o serviço e as datas). Ligar o push sem hora de lembrete põe-na às 19h.
- **Envio:** cron horário `app-game` (passo `push`, `?task=push` força) → `runPushReminders`: switch + jogo ligado para a pessoa + `pushDecision` + linha única `push_sent:<dia>` reclamada antes de enviar. 404/410 → subscrição apagada; 3 falhas seguidas → apagada.
- **Service worker** (`public/app-sw.js`): mostra a notificação (ícone do Avi "lembrar") e, ao tocar, abre só caminhos da App no mesmo site.
- Biblioteca `web-push` **3.6.7** fixa (a 4.0.0 saiu em nov/2026 depois de 3 anos parada; fiquei na versão com histórico). Sem alertas no `npm audit` na árvore dela.

## Antes do deploy (Pedro)
1. **Migração aditiva** `20261215200000_avi_push` (tabela `AppPushSub`) em produção **antes** do deploy (com a `20261215180000_avi_lessons` da fase 4).
2. **Chaves VAPID de produção**, geradas por ti e postas só nas variáveis do servidor: `npx web-push generate-vapid-keys` → `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT=mailto:<e-mail de contacto>`. A chave privada nunca vai para o repositório nem para o chat. As chaves que estão no `.env.local` foram geradas só para testes locais.
3. iPhone: o push web só funciona com a App instalada no ecrã inicial (iOS 16.4+).

## Estado (15/12, local)
- **Verificado em dev** (:3130, conta de teste, Postgres local):
  - interruptor nas definições; com o browser a bloquear → aviso "bloqueadas";
  - pré-pedido no fim da candidatura (com a permissão simulada como "por decidir"); "Agora não" → esconde e adia 14 dias;
  - envio do cron com subscrição falsa: decide enviar às 19h30, reclama o dia, não repete às 20h30, fica calado às 23h, a falha conta (`failCount` 1). Dados de teste apagados;
  - e-mail de pagamento a meio com o Avi, visto no browser.
- **Testes:** regras do push, sender (VAPID, validação, limpeza 410/3 falhas, payload), e-mail com e sem o Avi, Onda C com a voz, número de tabelas do ensaio Supabase (76).
- **Por testar:** um push real num telemóvel (o browser do painel bloqueia notificações; precisa das chaves VAPID e de um telemóvel ou Chrome normal); o sino com a voz do Avi no ecrã (só por código); os e-mails em EN/ES vistos.
- Dados de teste deixados: 2 candidaturas novas na conta de teste (".NET SDK" clickhouse, "Distributed Systems" livekit) e as respostas às 3 perguntas da cerimónia.
