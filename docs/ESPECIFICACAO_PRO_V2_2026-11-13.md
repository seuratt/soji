# SOJI Pro v2: decisões depois da análise de concorrentes (2026-11-13)

Base: `ANALISE_SOJI_PRO_VS_CONCORRENTES_2026-11-13.md`. As decisões vêm do poll do Pedro. Tudo segue num único deploy no fim, junto com o calendário (menu "Início → Calendário" e desbloqueado nos 7 dias grátis).

## 1. Fim do atraso de 3 dias, com alertas imediatos no Pro
- O `pro_early_days` passa a 0 por omissão. O cron liberta já as vagas que ainda estão antecipadas (`publicAt` passa a agora).
- **Alertas no Pro:** nova frequência "Imediato" (`INSTANT`), processada no cron de 10 em 10 minutos. Cada execução junta numa notificação e num email as vagas novas que servem ao perfil desde o último envio. Diário e Semanal continuam.
- **Na /pro:**
  - "Todas as vagas SOJI": Grátis "sem pontuação de match"; Pro "ordenadas pelo teu match";
  - "Alertas de vagas": Pro "imediatos (até 10 min)";
  - os textos do acesso antecipado desaparecem.

## 2. Contador e estatística na /pro
- **Contador:** com menos de 10 confirmados mostra "50 lugares de fundador · 19 €/mês", sem barra nem número. Com 10 ou mais aparece "X de 50", como hoje. Aplica-se no hero, no cartão de preço, no CTA final e nos CTAs do site.
- **Estatística:** "N plataformas e empresas a contratar" passa a "vagas novas ou verificadas nos últimos 30 dias" (contagem da base de dados, só vagas públicas).

## 3. /pro com 3 pilares
As 8 secções de funcionalidades passam a 3 pilares, cada um com 2 a 3 capturas:
1. **Vagas a que te podes candidatar:** Vagas SOJI com match e elegibilidade, Market Match semanal, alertas imediatos.
2. **Candidaturas organizadas:** quadro e lembretes, CVs por vaga com revisão IA, calendário.
3. **Dinheiro real:** finanças por projeto, painel de plataformas com €/hora real, calculadora de impostos.

A Academy e o resto ficam só na tabela Grátis vs Pro. Mantêm-se: hero, "porque existe", "como funciona", tabela, limites, preço, FAQ e CTA final.

## 4. Preço por região (50%)
- **Países:** os de rendimento baixo e médio-baixo do Banco Mundial (lista fixa em `src/lib/pro/regions.ts`).
- **Preços regionais:** 9/90 € (fundadores), 12/120 € (2.º grupo), 14/140 € (normal). São 6 preços novos no Stripe, no mesmo produto, mais 3 configurações de portal.
- **Elegibilidade:** decisão do Pedro, "confiar no país do perfil e no IP". O país do perfil e o país do IP (cabeçalho do host ou `CF-IPCountry`) têm de estar ambos na lista. Sem verificação do cartão.
- **Onde aparece:** a /pro e a página de plano mostram o preço regional a quem é elegível ("Preço para o teu país"). O checkout e o portal usam o grupo regional.

## 5. Painel de plataformas (nova página "Plataformas")
- **Tabela `ProPlatform`:** `accountId, name, stage (APPLYING|ASSESSMENT|WAITLIST|ACTIVE|PAUSED|ENDED), stageManual, rateCents, currency, payCadence, payDay, notes`.
- **Lista:** junta as plataformas registadas com as empresas que aparecem nas candidaturas, nos trabalhos e nos ganhos.
- **Fase automática:**
  - um trabalho ativo põe a fase em ACTIVE;
  - um teste ou entrevista põe ASSESSMENT;
  - uma candidatura enviada põe APPLYING;
  - um trabalho em pausa põe PAUSED;
  - um trabalho terminado põe ENDED.

  A fase escolhida à mão ganha sempre.
- **Por plataforma:** fase, taxa, dia de pagamento, candidaturas, trabalhos, ganhos do mês, horas do mês e €/hora real.

## 6. Registo de horas (só à mão)
- **Tabela `ProSession`:** `accountId, platform, workId?, date, minutes, note`.
- **Registo rápido:** "Registar horas" na página Plataformas e em cada trabalho.
- **€/hora real:** ganhos do mês da plataforma a dividir pelas horas do mês.

## 7. Importação CSV
- **Candidaturas:** exportações do Huntr, Teal, Simplify ou folha própria. As colunas são reconhecidas sozinhas (título, empresa, estado, data, link, notas) e há pré-visualização antes de importar. As duplicadas não entram.
- **Horas:** CSV com data, plataforma e horas (nota opcional), na página Plataformas.

## Fora
Extensão de navegador (para depois), candidatura automática, faturas e contratos. O anual mantém-se.

## Alteração 2026-11-13 (tarde, decisão do Pedro)
- Todos veem as vagas novas ao mesmo tempo: o acesso antecipado está desligado no código (`earlyDays` sempre 0; o campo saiu do admin; o cron de 10 min liberta qualquer vaga retida).
- Sem alertas imediatos. A vantagem do Pro é um **email diário** com as vagas novas que servem ao perfil (cron `app-alerts`, 08:00 UTC). Preferências `INSTANT` antigas são tratadas como `DAILY`. Opções na app: Diários / Semanais / Desligados.
- Copy do /pro (7 línguas) atualizada: pilar Vagas e linha "Alertas de vagas" da tabela.
