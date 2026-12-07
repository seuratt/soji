# Runbook · Convites em modo de teste do Stripe (e2e)

Para o Pedro ou ops correrem **mais tarde**, num ambiente de teste (local ou staging), com **chaves de teste** do Stripe já configuradas nesse ambiente. Não foi corrido pelo dev. Nunca usar chaves live nem a base de dados de produção.

Funcionalidade: `feat/referrals-invites` (spec `ESPECIFICACAO_CONVITES_2026-12-07`). Migrações necessárias antes: `20261207120000_app_invites`, `20261207180000_invites_payment_signals`, `20261207200000_invites_email_hash`.

## 0. Preparação
1. Ambiente de teste com `STRIPE_*` de **teste** (sk_test…, whsec do `stripe listen` ou do endpoint de teste). Confirmar no Stripe Dashboard que está em "Test mode".
2. Encaminhar os webhooks: `stripe listen --forward-to <host>/api/webhooks/stripe` (eventos usados: `checkout.session.completed`, `customer.subscription.*`, `invoice.paid`, `charge.refunded`, `charge.dispute.created`).
3. `/admin/app`: ligar **Pagamentos** e **Convites (`app_invites`)**. Com os pagamentos desligados, `/app/referrals` só deve dizer que os convites começam no lançamento.
4. Três e-mails de teste diferentes (não usar variantes `+etiqueta` nem pontos Gmail do mesmo endereço: essas **não contam**, de propósito).

Cartões de teste (cada número tem sempre a mesma impressão digital nesta conta Stripe de teste):
- Quem convida: `4242 4242 4242 4242`
- Amigo A: `5555 5555 5555 4444`
- Amigo B: `4000 0566 5566 5556`
- Contestação: `4000 0000 0000 0259` (o pagamento passa e o Stripe abre uma contestação)

## 1. Convite → amigo paga → mês ganho
1. Conta **Quem convida** (e-mail 1): entrar, abrir menu da conta › **Convidar amigos** (`/app/referrals`), copiar o link (`/app/register?ref=CÓDIGO`).
2. Noutra janela privada **e noutra rede ou outro browser** (mesma rede + mesmo dispositivo = mesma pessoa), abrir o link e criar a conta **Amigo A** (e-mail 2).
3. Amigo A: subscrever o Pro com `5555 5555 5555 4444`.
4. Verificar:
   - `/app/referrals` de quem convida: "Convite 1 · Mês ganho", meses ganhos 1 (guardado, porque ainda não paga). Nenhum nome/e-mail do amigo.
   - Admin › ficha de quem convida › eventos: "Convite: mês ganho".

## 2. Quem convida paga → mês aplicado
1. Quem convida subscreve o Pro com `4242 4242 4242 4242`.
2. Verificar:
   - `/app/referrals`: "Já pagas o Pro…", meses aplicados 1.
   - Admin: "Convite: mês aplicado na fatura".
   - Stripe Dashboard › subscrição de quem convida: `trial_end` (próxima cobrança) **1 mês depois** do fim do período pago.
3. Variante (cancelamento agendado): cancelar a renovação no portal antes de um novo mês ganho; o mês seguinte deve mover o fim da subscrição (`cancel_at`) 1 mês para a frente e a página diz "Cancelaste a renovação…".

## 3. Reembolso nos 14 dias → mês anulado
1. Criar **Amigo B** (e-mail 3) pelo link, pagar com `4000 0566 5566 5556` → "Mês ganho" e aplicado (quem convida já paga).
2. No Stripe Dashboard, reembolsar **parte** (ou tudo) do primeiro pagamento do Amigo B.
3. Verificar:
   - `/app/referrals`: "Convite 2 · Não contou · O primeiro pagamento foi reembolsado".
   - Admin: "Convite: mês anulado".
   - Stripe: o `trial_end` de quem convida volta 1 mês para trás (o mês ainda não tinha começado).
4. Contestação (opcional): um amigo novo pago com `4000 0000 0000 0259` → o mês é anulado da mesma forma ("contestado"). Ganhar a contestação depois **não** devolve o mês (decisão do Pedro).

## 4. Abusos (devem dar "Não contou")
- Amigo que paga com o cartão de quem convida (`4242…`) ou com o cartão de outro amigo que já pagou → "Mesmo meio de pagamento…".
- Conta criada com `nome+x@gmail.com` ou `n.o.m.e@googlemail.com` de quem convida (ou de um amigo que já pagou) → "Parece ser a mesma pessoa…".
- 4.º amigo pago no mesmo mês → "Vai contar num mês com vaga"; conta no mês seguinte (job diário `app-game`, ou `?task=invites`).

## 5. Fim
- Desligar `app_invites` em `/admin/app`: o menu, o cartão do Hoje e a página (404) desaparecem; nada muda para ninguém.
- Apagar os clientes/subscrições de teste no Stripe se quiseres limpar.
