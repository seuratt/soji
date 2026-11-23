# Campanhas de newsletter no admin (2026-11-13)

Pedido do Pedro: campanhas regulares a partir do admin, com estatísticas individuais por campanha.
Decisões (poll 2026-11-13): HTML colado; EN obrigatório + PT/ES opcionais (FR/DE/IT/HI recebem EN); também promoções (com consentimento próprio); filtros simples de público.

## Estado

**Publicado 2026-11-16** (build 01a1e324). Texto da caixa e frase da política aprovados pelo Pedro e aplicados (`legal.privacyBody[9]`, 7 línguas). Smoke em produção OK.

## O que existe

- **Admin → Newsletter → Campaigns**: lista com estado (Draft/Sending/Paused/Sent), enviados/total, % aberturas, % cliques.
- **Editor** (`/admin/newsletter/new`, `/[id]/edit`): separadores EN/PT/ES com assunto + HTML e pré-visualização ao vivo; público (idioma do subscritor, área, país), interruptor "Promotional", `utm_campaign`. Conteúdo bloqueado depois de começar o envio.
- **Página da campanha** (`/admin/newsletter/[id]`): nº de destinatários por versão e por idioma, envio de teste por versão, botão "Send to N people" (confirmação; se o público mudou desde que a página abriu, não arranca), pausar/retomar, reenviar falhados, duplicar. Resultados: entregues, aberturas (Apple Mail privacy à parte), cliques, cliques/aberturas, cancelamentos, bounces/spam, por versão, por link, por dia e por destinatário.
- **Envio** (`runCampaigns` no cron de 10 min, depois de boas-vindas/dia 3 e digest): limite diário partilhado (`NEWSLETTER_DAILY_LIMIT`, 280) que agora conta as 4 fontes; até 60 por corrida; nunca à terça (UTC); respeita `NEWSLETTER_MODE`. Cada envio cria primeiro a linha única (campanha, subscritor) → nunca repete. Só recebe quem já era subscritor quando o envio começou.
- **Placeholders**: `{{UNSUBSCRIBE_URL}}` e `{{PREFERENCES_URL}}`. Sem `{{UNSUBSCRIBE_URL}}` junta rodapé (EN/PT/ES). Links para hiring.sojistudio.com levam UTM (newsletter / email / utm_campaign). Versão texto gerada.
- **Medição**: etiquetas Brevo `campaign` + `campaign-<id>` (nunca `weekly-digest`, as estatísticas do digest não se misturam). Eventos do Brevo copiados para `NewsletterSend` de hora a hora durante 30 dias e no botão "Update now" → ficam no admin depois da janela de 90 dias do Brevo. Cancelamento atribuído pela ligação `?c=<id>` (página e one-click). Conversões no GA4 via `utm_campaign`.
- **Consentimento de promoções**: `NewsletterSubscriber.marketingConsentAt`. Caixa opcional (desmarcada) no AlertCapture e no NewsletterForm; na página de preferências liga/desliga. Campanha "Promotional" só vai a quem tem consentimento.

## Base de dados

Migração `20261113150000_newsletter_campaigns` (espelhada em `APP_STEPS`, corre sozinha no arranque): colunas novas em `Newsletter`, tabela `NewsletterSend`, coluna `NewsletterSubscriber.marketingConsentAt`.

## Antes do deploy (precisa do Pedro)

1. Aprovar o texto da caixa de consentimento (7 línguas, `alertCapture.offers`, `alerts.offersLabel/Hint`).
2. Aprovar a frase nova na política de privacidade (rascunho abaixo; não aplicada).
3. "Sim" ao deploy.

Rascunho para a política (secção Newsletter, EN):
> If you tick the optional "news and offers" box, we also send you occasional emails about SOJI products (SOJI Pro, SOJI Academy). Legal basis: your consent, given separately from the newsletter; you can turn it off from the preferences link in every email. For each email we record whether it was delivered, opened and which links were clicked, to measure what works.

## Testado

- 14 testes unitários (`newsletter-campaign-render.test.ts`); suíte completa 785 verde; tsc limpo.
- Teste temporário contra a BD local com Brevo simulado: 3 enviados, 2.ª corrida 0, terça 0, estatísticas sincronizadas (eventos do digest ignorados), cancelamento atribuído. Dados apagados depois.
- Browser local: editor, pré-visualização com rodapé PT e UTM, teste sem chave (erro claro), página de resultados, lista, caixa de consentimento (grava e retira).

## Não testado

- Envio real pelo Brevo (precisa de produção e do "sim"). Primeiro: teste para o próprio email em cada versão.
- Formato real do `tag` nos eventos do Brevo para várias etiquetas (o código aceita lista ou texto separado por vírgulas).
